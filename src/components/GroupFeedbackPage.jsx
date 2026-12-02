import { useEffect, useState } from "react";
import BrandHeader from "./BrandHeader.jsx";
import CardFooter from "./CardFooter.jsx";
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

  const title = form
    ? form.kind === "initial" ? `${form.groupName}: first impressions` : `${form.groupName}: week ${form.period}`
    : "Feedback";

  return (
    <article className="competition-page group-page" aria-label="Feedback form">
      <BrandHeader />
      <section className="competition-content" aria-live="polite">
        {status === "loading" && (
          <div className="spinner-wrap"><div className="spinner" /><p className="loading-label">Loading questions…</p></div>
        )}
        {status === "invalid" && <p className="contest-error" role="alert">{INVALID}</p>}
        {status === "error" && (
          <p className="contest-error" role="alert">We couldn't load this form. Check your connection and try again.</p>
        )}
        {(status === "done" || status === "already") && (
          <div className="competition-hero">
            <div className="competition-heading">
              <h1 className="competition-ready-title">Thank you!</h1>
              <p className="competition-subtitle">
                {status === "already" ? "We already have your answers for this check-in." : "Your answers were sent to the UPlate team."}
              </p>
            </div>
          </div>
        )}
        {form && (status === "ready" || status === "submitting") && (
          <form className="group-feedback" onSubmit={submit} noValidate>
            <div className="competition-hero">
              <div className="competition-heading">
                <p className="competition-status">Feedback</p>
                <div className="competition-title-row"><h1>{title}</h1></div>
                {form.introduction && <p className="competition-subtitle group-pre">{form.introduction}</p>}
              </div>
            </div>
            {form.questions.map((q) => (
              <label key={q.id} className="group-question">
                <span>{q.prompt}</span>
                <textarea
                  className="contest-input"
                  rows={3}
                  maxLength={2000}
                  value={answers[q.id] ?? ""}
                  disabled={status === "submitting"}
                  onChange={(e) => setAnswers((current) => ({ ...current, [q.id]: e.target.value }))}
                />
              </label>
            ))}
            {error && <p className="contest-error" role="alert">{error}</p>}
            <button className="contest-button" type="submit" disabled={status === "submitting"}>
              {status === "submitting" ? "Sending…" : "Send feedback"}
            </button>
          </form>
        )}
      </section>
      <CardFooter />
    </article>
  );
}
