import { useEffect, useRef, useState } from "react";
import { finishRedirectSignIn, startSignIn, prepareAppleSignIn } from "./firebase.js";
import { clearPendingAction, readPendingAction, signInErrorMessage, createSubmitOnce } from "./oauthFlow.js";

const submitOnce = createSubmitOnce();

// Sign in with Apple or Google, then run `submit(action, user)` exactly once,
// including after a mobile redirect brings the browser back to this page.
// `groupKey` separates beta and production joins of the same group.
export function useGroupSignIn(groupKey, submit) {
  const [appleStatus, setAppleStatus] = useState("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [popupBlocked, setPopupBlocked] = useState(false);
  const [completed, setCompleted] = useState(null);
  const submitRef = useRef(submit);
  submitRef.current = submit;
  const lastAction = useRef(null);
  const inFlight = useRef(false);

  useEffect(() => {
    let mounted = true;
    prepareAppleSignIn().then(() => {
      if (mounted) setAppleStatus("ready");
    }).catch(() => {
      if (mounted) setAppleStatus("failed");
    });
    return () => { mounted = false; };
  }, []);

  async function retryApple() {
    setAppleStatus("loading");
    try {
      await prepareAppleSignIn();
      setAppleStatus("ready");
    } catch {
      setAppleStatus("failed");
    }
  }

  useEffect(() => {
    let mounted = true;
    setCompleted(null);
    setError(null);
    const action = readPendingAction(sessionStorage);
    if (action?.groupId !== groupKey) return;
    lastAction.current = action;
    inFlight.current = true;
    setBusy(true);
    finishRedirectSignIn().then(async (user) => {
      if (!user) {
        clearPendingAction(sessionStorage);
        throw new Error("Sign-in did not complete");
      }
      // Prevent a recovered old session from completing a different provider's action.
      if (!user.providerData.some((p) => p.providerId === `${action.provider}.com`)) {
        clearPendingAction(sessionStorage);
        throw new Error("Provider mismatch");
      }
      const result = await submitOnce(action, user, (a, u) => submitRef.current(a, u));
      clearPendingAction(sessionStorage);
      if (mounted) setCompleted({ user, result });
    }).catch((err) => {
      if (mounted) setError(signInErrorMessage(err));
    }).finally(() => {
      if (mounted) {
        setBusy(false);
        inFlight.current = false;
      }
    });
    return () => { mounted = false; };
  }, [groupKey]);

  async function signIn(provider, fields = {}, forceRedirect = false) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    setPopupBlocked(false);
    const action = { ...fields, kind: "group", groupId: groupKey, provider };
    lastAction.current = action;
    try {
      const user = await startSignIn(action, forceRedirect);
      if (!user) return;
      const pending = readPendingAction(sessionStorage);
      if (!pending) throw new Error("Sign-in expired. Please try again.");
      const result = await submitOnce(pending, user, (a, u) => submitRef.current(a, u));
      clearPendingAction(sessionStorage);
      setCompleted({ user, result });
    } catch (err) {
      if (!["auth/popup-closed-by-user", "auth/cancelled-popup-request"].includes(err?.code)) {
        setError(signInErrorMessage(err));
      }
      setPopupBlocked(err?.code === "auth/popup-blocked");
    } finally {
      inFlight.current = false;
      setBusy(false);
      if (provider === "apple") await retryApple();
    }
  }

  const continueInTab = () => {
    const action = lastAction.current;
    return signIn(action.provider, action, true);
  };
  return { busy, error, completed, signIn, popupBlocked, continueInTab, appleStatus, retryApple };
}
