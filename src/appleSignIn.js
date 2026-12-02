export function appleError(code) {
  return Object.assign(new Error(code), { code });
}

export function normalizeAppleError(error) {
  if (/^(auth|apple)\//.test(error?.code || "")) return error;
  const code = typeof error === "string" ? error : error?.error || error?.code;
  if (["user_cancelled_authorize", "popup_closed_by_user"].includes(code)) {
    return appleError("auth/popup-closed-by-user");
  }
  if (code === "popup_blocked_by_browser") return appleError("apple/popup-blocked");
  if (["invalid_client", "invalid_request", "invalid_redirect_uri"].includes(code)) {
    return appleError("apple/configuration-error");
  }
  return appleError("apple/sign-in-failed");
}

function randomValue(crypto) {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)),
    (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function createAppleAttempt(crypto) {
  if (!crypto?.subtle || !crypto?.getRandomValues) {
    throw appleError("apple/secure-context-required");
  }
  const rawNonce = randomValue(crypto);
  const state = randomValue(crypto);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(rawNonce));
  const nonce = Array.from(new Uint8Array(digest),
    (byte) => byte.toString(16).padStart(2, "0")).join("");
  return { rawNonce, nonce, state };
}

/**
 * Prepares the SDK and nonce before a click. signIn() opens Apple's popup
 * synchronously in the click's user activation; no network or hashing first.
 * Firebase verifies Apple's signed token and its nonce during exchange.
 */
export function createAppleSignIn({ clientId, redirectURI, crypto, loadSdk, exchange }) {
  let preparation;
  let prepared;
  let inFlight = false;

  function prepare() {
    if (!preparation) {
      preparation = Promise.all([loadSdk(), createAppleAttempt(crypto)])
        .then(([sdk, attempt]) => { prepared = { sdk, ...attempt }; })
        .catch((error) => {
          preparation = undefined;
          prepared = undefined;
          throw error;
        });
    }
    return preparation;
  }

  function signIn() {
    if (inFlight) return Promise.reject(appleError("auth/cancelled-popup-request"));
    if (!prepared) return Promise.reject(appleError("apple/not-ready"));
    const attempt = prepared;
    prepared = undefined;
    preparation = undefined;
    inFlight = true;
    let response;
    try {
      attempt.sdk.auth.init({
        clientId, redirectURI, scope: "name email",
        state: attempt.state, nonce: attempt.nonce, usePopup: true,
      });
      // Must run before the first await to avoid browser popup blocking.
      response = attempt.sdk.auth.signIn();
    } catch (error) {
      inFlight = false;
      return Promise.reject(normalizeAppleError(error));
    }
    return Promise.resolve(response).then((result) => {
      if (result?.authorization?.state !== attempt.state) {
        throw appleError("apple/invalid-response");
      }
      const idToken = result.authorization.id_token;
      if (typeof idToken !== "string" || !idToken) {
        throw appleError("apple/invalid-response");
      }
      // Never log or persist the token or raw nonce. Only Firebase validates
      // the signed claims; parsing an unverified JWT here is not validation.
      return exchange({ idToken, rawNonce: attempt.rawNonce });
    }).catch((error) => {
      throw normalizeAppleError(error);
    }).finally(() => { inFlight = false; });
  }

  return { prepare, signIn };
}
