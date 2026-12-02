import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import BrandHeader from "./BrandHeader.jsx";
import CardFooter from "./CardFooter.jsx";
import SignInButtons from "./SignInButtons.jsx";
import ActionButton from "./ActionButton.jsx";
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
    <article className="competition-page group-page" aria-label="Group invitation">
      <BrandHeader />
      {beta && (
        <p className="contest-warning" role="status">
          Beta test · Use the beta UPlate build and the same sign-in account. Your membership is saved to beta.
        </p>
      )}
      <section className="competition-content" aria-live="polite">
        {loadError ? (
          <p className="contest-error" role="alert">{loadError}</p>
        ) : !group ? (
          <div className="spinner-wrap"><div className="spinner" /><p className="loading-label">Loading group…</p></div>
        ) : joined ? (
          <JoinedView group={joined.result.group ?? group} membership={joined.result.membership} user={joined.user} platform={platform} />
        ) : (
          <>
            <div className="competition-hero">
              <div className="competition-heading">
                <p className="competition-status">UPlate group</p>
                <div className="competition-title-row"><h1>{group.name}</h1></div>
                {group.description && <p className="competition-subtitle">{group.description}</p>}
              </div>
            </div>
            {group.state !== "open" ? (
              <p className="competition-closed">{STATE_MESSAGES[group.state] ?? STATE_MESSAGES.ended}</p>
            ) : (
              <section className="competition-signin" aria-labelledby="group-signin-title">
                <h2 id="group-signin-title">Join the group</h2>
                <p className="competition-signin-copy">
                  After you join, we’ll email you a welcome message with a short feedback form.
                </p>
                {group.weeklyEnabled && (
                  <label className="group-optin">
                    <input
                      type="checkbox"
                      checked={weeklyOptIn}
                      onChange={(event) => setWeeklyOptIn(event.target.checked)}
                      disabled={signIn.busy}
                    />
                    <span>
                      Also send me a weekly feedback email through {formatLocalDay(group.emailEndDate)}. Optional;
                      unsubscribe anytime.
                    </span>
                  </label>
                )}
                <p className="competition-account-note">
                  Sign in with the Apple or Google account you’ll use in UPlate.
                </p>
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
          </>
        )}
      </section>
      <CardFooter />
    </article>
  );
}

function JoinedView({ group, membership, user, platform }) {
  const account = user?.email;
  return (
    <div className="competition-ready">
      <div className="competition-hero">
        <div className="competition-heading">
          <h1 className="competition-ready-title">You’ve joined {group.name}</h1>
          <p className="competition-subtitle">
            Check your inbox for a welcome email with a short feedback form.
            {membership?.weeklyOptIn && ` We’ll also check in weekly through ${formatLocalDay(group.emailEndDate)}.`}
          </p>
        </div>
      </div>
      <section className="competition-ready-next" aria-labelledby="group-next-title">
        <h2 id="group-next-title">Get UPlate</h2>
        <p className="competition-signin-copy">
          Download UPlate and sign in with the same account{account ? ` (${account})` : ""}. Signing in with a
          different Apple or Google account creates a separate UPlate account.
        </p>
        <div className="actions">
          {storeLinksFor(platform).map((link, i) => (
            <ActionButton key={link.store} href={link.href} label={link.label} variant={i === 0 ? "primary" : "secondary"} external />
          ))}
        </div>
      </section>
    </div>
  );
}
