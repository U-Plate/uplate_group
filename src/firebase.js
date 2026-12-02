import { initializeApp } from "firebase/app";
import {
  GoogleAuthProvider, OAuthProvider, getAuth, getRedirectResult,
  signInWithPopup, signInWithRedirect, signInWithCredential,
} from "firebase/auth";
import { createAppleSignIn } from "./appleSignIn.js";
import { resolveSiteAuth } from "./siteConfig.js";
import { loadAppleSdk } from "./appleSdk.js";
import { clearPendingAction, prefersRedirect, savePendingAction } from "./oauthFlow.js";

// Auth domain and Apple return URL for the host serving this page
// (src/siteConfig.js).
const siteAuth = resolveSiteAuth({
  dev: import.meta.env.DEV,
  location: window.location,
  env: import.meta.env,
});

// Public Firebase web configuration, shared with the phone app. Production
// requires Firebase Hosting (or a transparent auth proxy) on the auth domain.
const app = initializeApp({
  apiKey: "AIzaSyBORO-XZs8U2pdgto89y5nUoCy0vY3R9-U",
  appId: "1:29513962283:web:b9184d26d086511bea2b6e",
  messagingSenderId: "29513962283",
  projectId: "boilerfuel-hello-world",
  authDomain: siteAuth.authDomain,
  storageBucket: "boilerfuel-hello-world.firebasestorage.app",
});
export const auth = getAuth(app);

const appleSignIn = createAppleSignIn({
  clientId: import.meta.env.VITE_APPLE_SERVICES_ID || "com.nrj.uplate.signin",
  redirectURI: siteAuth.appleRedirectURI,
  crypto: window.crypto,
  loadSdk: loadAppleSdk,
  exchange: async ({ idToken, rawNonce }) => {
    const credential = new OAuthProvider("apple.com").credential({ idToken, rawNonce });
    const result = await signInWithCredential(auth, credential);
    return result.user;
  },
});
export const prepareAppleSignIn = () => appleSignIn.prepare();

let redirectResult;
export function finishRedirectSignIn() {
  // React StrictMode must not consume the redirect response twice.
  return redirectResult ??= getRedirectResult(auth).then((result) => result?.user ?? null);
}

export async function startSignIn(action, forceRedirect = false) {
  if (!["google", "apple"].includes(action.provider)) throw new Error("Unsupported sign-in provider");
  savePendingAction(sessionStorage, action);
  try {
    // Apple always uses its own JS popup/native sheet. Never navigate to
    // Firebase's handler, including when a browser requests a fallback.
    if (action.provider === "apple") return await appleSignIn.signIn();
    const provider = new GoogleAuthProvider();
    if (forceRedirect || prefersRedirect()) {
      await signInWithRedirect(auth, provider);
      return null; // The operation resumes after the browser returns.
    }
    // Start the popup directly from the click, before awaiting anything else.
    const result = await signInWithPopup(auth, provider);
    return result.user;
  } catch (error) {
    clearPendingAction(sessionStorage);
    throw error;
  }
}
