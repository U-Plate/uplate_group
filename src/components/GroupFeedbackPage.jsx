import { useEffect, useState } from "react";
import BrandHeader from "./BrandHeader.jsx";
import CardFooter from "./CardFooter.jsx";
import { CheckIcon } from "./Icons.jsx";
import { GroupApiError, groupApi } from "../groupApi.js";
import { tokenFromHash } from "../groupLinks.js";

const INVALID = "This feedback link is invalid or has expired.";

export default function GroupFeedbackPage() {
  const [token] = useState(() => tokenFromHash(window.location.hash));
  const [form, setForm] = useState(null);
  const [answers, setAnswers] = useState({});
  const [status, setStatus] = useState(token ? "loading" : "invalid");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    let active = true;
    groupApi
      .feedbackGet(token)
      .then(({ form }) => {
        if (!active) return;
        setForm(form);
        setStatus(form.submittedAt ? "already" : "ready");
      })
      .catch((e) => {
        if (!active) return;
        setStatus(e instanceof GroupApiError && e.status === 404 ? "invalid" : "error");
      });
    return () => {
      active = false;
    };
  }, [token]);

  async function submit(event) {
    event.preventDefault();
    const filled = Object.fromEntries(
      Object.entries(answers).filter(([, value]) => value.trim()),
    );
    if (Object.keys(filled).length === 0) {
      setError("Answer at least one question.");
      return;
    }
    setStatus("submitting");
    setError("");
    try {
      const result = await groupApi.feedbackSubmit(token, filled);
      setStatus(result.alreadySubmitted ? "already" : "done");
    } catch (e) {
      setStatus("ready");
      setError(
        e instanceof GroupApiError && e.status === 404
          ? INVALID
          : e instanceof GroupApiError && e.status === 400
            ? e.message
            : "We couldn't save your answers. Check your connection and try again.",
      );
    }
  }


  return (
    <article className="group-page" aria-label="Feedback form">
      <BrandHeader />
      <section className="group-body" aria-live="polite">
        {status === "loading" && (
          <div className="spinner-wrap"><div className="spinner" /><p className="loading-label">Loading questions…</p></div>
        )}
        {status === "invalid" && (
          <div className="group-panel group-panel--notice"><p className="contest-error" role="alert">{INVALID}</p></div>
        )}
        {status === "error" && (
          <div className="group-panel group-panel--notice">
            <p className="contest-error" role="alert">We couldn't load this form. Check your connection and try again.</p>
          </div>
        )}
        {(status === "done" || status === "already") && (
          <header className="group-intro group-reveal">
            <span className="group-done" aria-hidden="true"><CheckIcon /></span>
            {form && <p className="group-eyebrow">{form.groupName}</p>}
            <h1 className="group-title">Thank you</h1>
            <p className="group-description">
              {status === "already" ? "We already have your answers for this check-in." : "Your answers were sent to the UPlate team."}
            </p>
          </header>
        )}
        {form && (status === "ready" || status === "submitting") && (
          <form className="group-reveal" onSubmit={submit} noValidate>
            <header className="group-intro">
              <p className="group-eyebrow">{form.groupName}</p>
              <h1 className="group-title">{form.kind === "initial" ? "First impressions" : `Week ${form.period} check-in`}</h1>
              {form.introduction && <p className="group-description group-pre">{form.introduction}</p>}
            </header>
            <div className="group-panel group-feedback">
              {form.questions.map((q, index) => (
                <label key={q.id} className="group-question">
                  <span className="group-question__prompt">
                    <span className="group-question__number">{index + 1}</span>
                    {q.prompt}
                  </span>
                  <textarea
                    className="group-textarea"
                    rows={3}
                    maxLength={2000}
                    value={answers[q.id] ?? ""}
                    disabled={status === "submitting"}
                    onChange={(e) => setAnswers((current) => ({ ...current, [q.id]: e.target.value }))}
                  />
                </label>
              ))}
              {error && <p className="contest-error" role="alert">{error}</p>}
              <button className="group-button" type="submit" disabled={status === "submitting"}>
                {status === "submitting" ? "Sending…" : "Send feedback"}
              </button>
            </div>
          </form>
        )}
      </section>
      <CardFooter />
    </article>
  );
}
