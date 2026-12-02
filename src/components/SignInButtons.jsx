import { useState } from "react";
import { AppleIcon, GoogleIcon } from "./Icons.jsx";
import { isEmbeddedBrowser } from "../oauthFlow.js";

export default function SignInButtons({ busy, onSignIn, popupBlocked, onContinueInTab, appleStatus, onRetryApple, disabled = false }) {
  const [copied, setCopied] = useState(false);
  const embedded = isEmbeddedBrowser();
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  return (
    <>
      {embedded && (
        <div className="contest-warning" role="note">
          <p>For reliable sign-in, open this link in Safari or Chrome using this app's browser menu.</p>
          <button className="contest-button" type="button" onClick={copyLink}>
            {copied ? "Link copied" : "Copy link to open in your browser"}
          </button>
        </div>
      )}
      <div className="oauth-buttons" aria-label="Choose a sign-in method" aria-busy={busy}>
        <button type="button" className="oauth-button oauth-button--google" disabled={busy || disabled || embedded} onClick={() => onSignIn("google")}>
          <GoogleIcon /> Sign in with Google
        </button>
        <button type="button" className="oauth-button oauth-button--apple" disabled={busy || disabled || embedded || appleStatus !== "ready"} onClick={() => onSignIn("apple")}>
          <AppleIcon /> Sign in with Apple
        </button>
      </div>
      {!embedded && appleStatus === "loading" && !busy && <p className="contest-warning" role="status">Loading Apple sign-in…</p>}
      {!embedded && appleStatus === "failed" && (
        <div className="contest-warning" role="status">
          <p>Apple sign-in couldn't load. Check your connection and try again.</p>
          <button type="button" className="contest-button" disabled={busy} onClick={onRetryApple}>Retry Apple sign-in</button>
        </div>
      )}
      {busy && <p className="contest-warning" role="status">Signing in and saving…</p>}
      {popupBlocked && (
        <button type="button" className="contest-button" disabled={busy} onClick={onContinueInTab}>Continue sign-in in this tab</button>
      )}
    </>
  );
}
