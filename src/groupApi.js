// Calls to the backend's /groups/* endpoints. A 409 means enrollment is
// closed or the group has ended; the caller turns it into a message.
import { getAuth } from "firebase/auth";
import "./firebase.js";
import { API_BASE_URL } from "./config.js";

export class GroupApiError extends Error {
  constructor(status, body) {
    super(body?.error || `Request failed (${status})`);
    this.status = status;
    this.body = body ?? {};
  }
}

async function call(path, { method = "GET", body, auth = false } = {}) {
  const headers = { "Content-Type": "application/json" };
  const send = async (refresh) => {
    if (auth) {
      const user = getAuth().currentUser;
      if (!user) throw new GroupApiError(401, { error: "Please sign in first." });
      headers.Authorization = `Bearer ${await user.getIdToken(refresh)}`;
    }
    const res = await fetch(`${API_BASE_URL}/groups/${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new GroupApiError(res.status, data);
    return data;
  };
  try {
    return await send(false);
  } catch (error) {
    // A token that expired between sign-in and submit gets one forced refresh.
    if (auth && error instanceof GroupApiError && error.status === 401) return send(true);
    throw error;
  }
}

const q = (groupId) => `?groupID=${encodeURIComponent(groupId)}`;

export const groupApi = {
  publicGet: (groupId) => call(`publicGet${q(groupId)}`),
  myMembership: (groupId) => call(`myMembership${q(groupId)}`, { auth: true }),
  join: (groupId, { weeklyOptIn, source, deviceCategory }) =>
    call(`join${q(groupId)}`, {
      method: "POST",
      auth: true,
      body: { weeklyOptIn, source: source || undefined, deviceCategory },
    }),
  feedbackGet: (token) => call("feedbackGet", { method: "POST", body: { token } }),
  feedbackSubmit: (token, answers) => call("feedbackSubmit", { method: "POST", body: { token, answers } }),
  preferencesGet: (token) => call("emailPreferencesGet", { method: "POST", body: { token } }),
  unsubscribe: (token) => call("unsubscribe", { method: "POST", body: { token } }),
  resubscribe: (token) => call("resubscribe", { method: "POST", body: { token } }),
};
