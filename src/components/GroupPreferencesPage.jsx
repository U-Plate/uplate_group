import { useEffect, useState } from "react";
import BrandHeader from "./BrandHeader.jsx";
import CardFooter from "./CardFooter.jsx";
import { GroupApiError, groupApi } from "../groupApi.js";
import { formatLocalDay, tokenFromHash } from "../groupLinks.js";

const INVALID = "This link is invalid or has expired.";

// Opening the page only reads preferences. Changes need a button press (POST),
// so mail scanners that prefetch links can't unsubscribe anyone.
export default function GroupPreferencesPage() {
  const [token] = useState(() => tokenFromHash(window.location.hash));
  const [prefs, setPrefs] = useState(null);
  const [status, setStatus] = useState(token ? "loading" : "invalid");
  const [error, setError] = useState("");
  const [changed, setChanged] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;
    groupApi
      .preferencesGet(token)
      .then(({ preferences }) => {
        if (!active) return;
        setPrefs(preferences);
        setStatus("ready");
      })
      .catch((e) => active && setStatus(e instanceof GroupApiError && e.status === 404 ? "invalid" : "error"));
    return () => {
      active = false;
    };
  }, [token]);

  async function update(action) {
    setStatus("saving");
    setError("");
    try {
      const { preferences } = await (action === "unsubscribe" ? groupApi.unsubscribe(token) : groupApi.resubscribe(token));
      setPrefs(preferences);
      setChanged(true);
    } catch (e) {
      setError(e instanceof GroupApiError ? e.message : "We couldn't save that. Try again.");
    } finally {
      setStatus("ready");
    }
  }

  return (
    <article className="competition-page group-page" aria-label="Email preferences">
      <BrandHeader />
      <section className="competition-content" aria-live="polite">
        {status === "loading" && (
          <div className="spinner-wrap"><div className="spinner" /><p className="loading-label">Loading…</p></div>
        )}
        {status === "invalid" && <p className="contest-error" role="alert">{INVALID}</p>}
        {status === "error" && <p className="contest-error" role="alert">We couldn't load your preferences. Try again.</p>}
        {prefs && (status === "ready" || status === "saving") && (
          <div className="competition-hero">
            <div className="competition-heading">
              <p className="competition-status">Email preferences</p>
              <div className="competition-title-row"><h1>{prefs.groupName}</h1></div>
              <p className="competition-subtitle">
                {prefs.weeklyOptIn
                  ? `You get a weekly feedback email through ${formatLocalDay(prefs.emailEndDate)}.`
                  : changed
                    ? "Weekly emails are off. You're still a member of the group."
                    : "Weekly feedback emails are off for this group."}
              </p>
              {error && <p className="contest-error" role="alert">{error}</p>}
              {prefs.weeklyOptIn ? (
                <button className="contest-button" type="button" disabled={status === "saving"} onClick={() => update("unsubscribe")}>
                  Stop weekly emails
                </button>
              ) : prefs.canResubscribe ? (
                <button className="contest-button" type="button" disabled={status === "saving"} onClick={() => update("resubscribe")}>
                  Turn weekly emails back on
                </button>
              ) : null}
            </div>
          </div>
        )}
      </section>
      <CardFooter />
    </article>
  );
}
