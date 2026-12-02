import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import BrandHeader from "./BrandHeader.jsx";
import CardFooter from "./CardFooter.jsx";
import SignInButtons from "./SignInButtons.jsx";
import ActionButton from "./ActionButton.jsx";
import { CheckIcon } from "./Icons.jsx";
import { useGroupSignIn } from "../useSignIn.js";
import { auth } from "../firebase.js";
import { GroupApiError, groupApi } from "../groupApi.js";
import { formatLocalDay, sourceFromSearch } from "../groupLinks.js";
import { getPlatform, storeLinksFor } from "../appLinks.js";
import { isBeta } from "../apiEnvironment.js";

const STATE_MESSAGES = {
  closed: "Enrollment for this group is closed.",
  ended: "This group has ended.",
  archived: "This group is no longer active.",
};

// Turn backend refusals into codes signInErrorMessage understands.
function joinError(error) {
  if (!(error instanceof GroupApiError)) return error;
  const code =
    error.status === 409 ? (error.body.state === "closed" ? "group/closed" : "group/ended")
      : error.status === 403 ? "group/no-verified-email"
        : error.status === 503 || error.status === 429 ? "group/unavailable"
          : null;
  return code ? Object.assign(new Error(error.message), { code }) : error;
}

export default function GroupInviteCard() {
  const { groupId = "" } = useParams();
  const beta = isBeta(window.location);
  const platform = getPlatform();
  const [group, setGroup] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [weeklyOptIn, setWeeklyOptIn] = useState(false);
  const [existing, setExisting] = useState(null);

  const signIn = useGroupSignIn(`${beta ? "beta:" : ""}${groupId}`, async (action) => {
    try {
      return await groupApi.join(groupId, {
        weeklyOptIn: action.weeklyOptIn,
        source: action.source,
        deviceCategory: platform,
      });
    } catch (error) {
      throw joinError(error);
    }
  });

  useEffect(() => {
    let active = true;
    setGroup(null);
    setLoadError("");
    if (!groupId) {
      setLoadError("Open the group link you were sent.");
      return;
    }
    groupApi
      .publicGet(groupId)
      .then((result) => active && setGroup(result.group))
      .catch((error) => {
        if (!active) return;
        setLoadError(
          error instanceof GroupApiError && (error.status === 404 || error.status === 400)
            ? "This group link is invalid. Check the link and try again."
            : "We couldn't load this group. Check your connection and try again.",
        );
      });
    return () => {
      active = false;
    };
  }, [groupId]);

  // Someone who already joined (even after enrollment closed) sees their
  // confirmation and download links again when they return signed in.
  useEffect(() => {
    if (!groupId) return undefined;
    return onAuthStateChanged(auth, (user) => {
      if (!user || user.isAnonymous) return;
      groupApi
        .myMembership(groupId)
        .then((result) => result.membership && setExisting({ user, result }))
        .catch(() => {});
    });
  }, [groupId]);

  const joined = signIn.completed ?? existing;

  return (
    <article className="group-page" aria-label="Group invitation">
      <BrandHeader />
      {beta && (
        <p className="group-beta" role="status">
          <span className="group-beta__tag">Beta</span>
          Saved to beta. Use the beta UPlate app with the same account.
        </p>
      )}
      <section className="group-body" aria-live="polite">
        {loadError ? (
          <div className="group-panel group-panel--notice">
            <p className="contest-error" role="alert">{loadError}</p>
          </div>
        ) : !group ? (
          <div className="spinner-wrap"><div className="spinner" /><p className="loading-label">Loading group…</p></div>
        ) : joined ? (
          <JoinedView group={joined.result.group ?? group} membership={joined.result.membership} user={joined.user} platform={platform} />
        ) : (
          <div className="group-reveal">
            <header className="group-intro">
              <p className="group-eyebrow">UPlate group</p>
              <h1 className="group-title">{group.name}</h1>
              {group.description && <p className="group-description">{group.description}</p>}
            </header>
            {group.state !== "open" ? (
              <div className="group-panel group-panel--notice">
                <p className="group-notice">{STATE_MESSAGES[group.state] ?? STATE_MESSAGES.ended}</p>
              </div>
            ) : (
              <section className="group-panel" aria-labelledby="group-join-title">
                <h2 id="group-join-title" className="group-panel__title">Join with your UPlate account</h2>
                <p className="group-panel__copy">
                  Sign in with the Apple or Google account you use in UPlate. We’ll email you a short feedback form to start.
                </p>
                {group.weeklyEnabled && (
                  <label className={`group-optin${weeklyOptIn ? " is-on" : ""}`}>
                    <input
                      type="checkbox"
                      className="group-optin__input"
                      checked={weeklyOptIn}
                      onChange={(event) => setWeeklyOptIn(event.target.checked)}
                      disabled={signIn.busy}
                    />
                    <span className="group-optin__box" aria-hidden="true"><CheckIcon /></span>
                    <span className="group-optin__text">
                      <span className="group-optin__label">Weekly check-ins</span>
                      <span className="group-optin__hint">
                        A short feedback email each week through {formatLocalDay(group.emailEndDate)}. Optional, and you can stop anytime.
                      </span>
                    </span>
                  </label>
                )}
                {signIn.error && <p className="contest-error" role="alert">{signIn.error}</p>}
                <SignInButtons
                  {...signIn}
                  onSignIn={(provider) =>
                    signIn.signIn(provider, {
                      weeklyOptIn: group.weeklyEnabled ? weeklyOptIn : false,
                      source: sourceFromSearch(window.location.search) ?? undefined,
                    })
                  }
                  onContinueInTab={signIn.continueInTab}
                  onRetryApple={signIn.retryApple}
                />
              </section>
            )}
          </div>
        )}
      </section>
      <CardFooter />
    </article>
  );
}

function JoinedView({ group, membership, user, platform }) {
  const account = user?.email;
  return (
    <div className="group-reveal">
      <header className="group-intro">
        <span className="group-done" aria-hidden="true"><CheckIcon /></span>
        <p className="group-eyebrow">{group.name}</p>
        <h1 className="group-title">You’re in</h1>
        <p className="group-description">
          Check your inbox for a welcome email with a short feedback form.
          {membership?.weeklyOptIn && ` We’ll also check in weekly through ${formatLocalDay(group.emailEndDate)}.`}
        </p>
      </header>
      <section className="group-panel" aria-labelledby="group-next-title">
        <h2 id="group-next-title" className="group-panel__title">Get UPlate</h2>
        <p className="group-panel__copy">
          Download the app and sign in with the same account{account ? <> (<strong className="group-account">{account}</strong>)</> : ""}.
          A different Apple or Google account creates a separate UPlate account.
        </p>
        <div className="actions group-stores">
          {storeLinksFor(platform).map((link, i) => (
            <ActionButton key={link.store} href={link.href} label={link.label} variant={i === 0 ? "primary" : "secondary"} external />
          ))}
        </div>
      </section>
    </div>
  );
}
