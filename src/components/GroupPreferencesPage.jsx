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
    <article className="group-page" aria-label="Email preferences">
      <BrandHeader />
      <section className="group-body" aria-live="polite">
        {status === "loading" && (
          <div className="spinner-wrap"><div className="spinner" /><p className="loading-label">Loading…</p></div>
        )}
        {status === "invalid" && (
          <div className="group-panel group-panel--notice"><p className="contest-error" role="alert">{INVALID}</p></div>
        )}
        {status === "error" && (
          <div className="group-panel group-panel--notice">
            <p className="contest-error" role="alert">We couldn't load your preferences. Try again.</p>
          </div>
        )}
        {prefs && (status === "ready" || status === "saving") && (
          <div className="group-reveal">
            <header className="group-intro">
              <p className="group-eyebrow">Invited by {prefs.groupName}</p>
              <h1 className="group-title">Email preferences</h1>
            </header>
            <section className="group-panel" aria-labelledby="group-weekly-title">
              <div className="group-status">
                <span className={`group-status__dot${prefs.weeklyOptIn ? " is-on" : ""}`} aria-hidden="true" />
                <h2 id="group-weekly-title" className="group-panel__title">
                  Weekly check-ins are {prefs.weeklyOptIn ? "on" : "off"}
                </h2>
              </div>
              <p className="group-panel__copy">
                {prefs.weeklyOptIn
                  ? `You get a short feedback email each week through ${formatLocalDay(prefs.emailEndDate)}.`
                  : changed
                    ? "You won’t get weekly emails. Your UPlate account isn’t affected."
                    : "You aren’t getting weekly feedback emails."}
              </p>
              {error && <p className="contest-error" role="alert">{error}</p>}
              {prefs.weeklyOptIn ? (
                <button className="group-button group-button--quiet" type="button" disabled={status === "saving"} onClick={() => update("unsubscribe")}>
                  {status === "saving" ? "Saving…" : "Stop weekly emails"}
                </button>
              ) : prefs.canResubscribe ? (
                <button className="group-button" type="button" disabled={status === "saving"} onClick={() => update("resubscribe")}>
                  {status === "saving" ? "Saving…" : "Turn weekly emails back on"}
                </button>
              ) : null}
            </section>
          </div>
        )}
      </section>
      <CardFooter />
    </article>
  );
}
