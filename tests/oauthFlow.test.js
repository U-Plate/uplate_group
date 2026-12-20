import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createSubmitOnce, isEmbeddedBrowser, prefersRedirect, readPendingAction, savePendingAction, signInErrorMessage,
} from "../src/oauthFlow.js";

function storage() {
  const values = new Map();
  return { getItem: (k) => values.get(k) ?? null, setItem: (k, v) => values.set(k, v), removeItem: (k) => values.delete(k) };
}

test("Google prefers redirect on mobile and popup on ordinary desktop", () => {
  assert.equal(prefersRedirect("Mozilla iPhone Safari"), true);
  assert.equal(prefersRedirect("Mozilla Android Chrome"), true);
  assert.equal(prefersRedirect("Mozilla Macintosh Chrome", 0), false);
  assert.equal(prefersRedirect("Mozilla Macintosh Safari", 5), true);
});

test("social-app browsers are offered a browser handoff", () => {
  for (const ua of ["Instagram", "FBAN/FBIOS", "Android; wv)", "BytedanceWebview"]) assert.equal(isEmbeddedBrowser(ua), true);
  assert.equal(isEmbeddedBrowser("Mozilla iPhone Safari"), false);
});

test("a redirect preserves the group, the weekly-email choice, and the source", () => {
  const saved = storage();
  const action = { kind: "group", provider: "google", groupId: "beta:abcdefghijklmnopqrstuv", weeklyOptIn: true, source: "flyer" };
  savePendingAction(saved, action, 100);
  assert.deepEqual(readPendingAction(saved, 200), { ...action, startedAt: 100 });
});

test("a group action without an explicit weekly choice never resumes", () => {
  const saved = storage();
  savePendingAction(saved, { kind: "group", provider: "apple", groupId: "abcdefghijklmnopqrstuv" }, 100);
  assert.equal(readPendingAction(saved, 200), null);
});

test("expired, damaged, or foreign actions never silently join a group", () => {
  const saved = storage();
  savePendingAction(saved, { kind: "group", provider: "google", groupId: "g1", weeklyOptIn: false }, 100);
  assert.equal(readPendingAction(saved, 100 + 31 * 60 * 1000), null);
  saved.setItem("uplate-group:pending-sign-in", "not-json");
  assert.equal(readPendingAction(saved), null);
  savePendingAction(saved, { kind: "competition", provider: "google", groupId: "g1", weeklyOptIn: false }, 100);
  assert.equal(readPendingAction(saved, 200), null);
  savePendingAction(saved, { kind: "group", provider: "github", groupId: "g1", weeklyOptIn: false }, 100);
  assert.equal(readPendingAction(saved, 200), null);
});

test("sign-in and group refusals get specific messages", () => {
  assert.match(signInErrorMessage({ code: "auth/popup-blocked" }), /this tab/);
  assert.match(signInErrorMessage({ code: "auth/account-exists-with-different-credential" }), /originally/);
  assert.match(signInErrorMessage({ code: "group/closed" }), /not accepting|isn’t accepting/);
  assert.match(signInErrorMessage({ code: "group/ended" }), /expired/);
  assert.match(signInErrorMessage({ code: "group/no-verified-email" }), /verified email/);
  assert.match(signInErrorMessage({ code: "group/unavailable" }), /shortly/);
});

test("simultaneous redirect resumes make one write, and a failed write can retry", async () => {
  const submitOnce = createSubmitOnce();
  const action = { kind: "group", groupId: "g1", startedAt: 100 };
  const user = { uid: "account" };
  let calls = 0;
  const submit = async () => { calls++; return "saved"; };
  assert.deepEqual(await Promise.all([submitOnce(action, user, submit), submitOnce(action, user, submit)]), ["saved", "saved"]);
  assert.equal(calls, 1);
  const failedAction = { ...action, startedAt: 200 };
  await assert.rejects(submitOnce(failedAction, user, async () => { throw new Error("offline"); }));
  assert.equal(await submitOnce(failedAction, user, submit), "saved");
  assert.equal(calls, 2);
});
