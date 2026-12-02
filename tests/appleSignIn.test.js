import { test } from "node:test";
import assert from "node:assert/strict";
import { webcrypto, createHash } from "node:crypto";
import { createAppleAttempt, createAppleSignIn, normalizeAppleError } from "../src/appleSignIn.js";

function fixture({ response, exchange, loadSdk } = {}) {
  let config;
  let opens = 0;
  const received = [];
  const sdk = { auth: {
    init: (value) => { config = value; },
    signIn: () => {
      opens++;
      return response ? response(config) : Promise.resolve({ authorization: { state: config.state, id_token: "signed-token" } });
    },
  } };
  const client = createAppleSignIn({
    clientId: "com.nrj.uplate.signin", redirectURI: "https://group.u-plate.com/",
    crypto: webcrypto,
    loadSdk: loadSdk || (async () => sdk),
    exchange: exchange || (async (credentials) => { received.push(credentials); return { uid: "existing-firebase-uid" }; }),
  });
  return { client, received, get config() { return config; }, get opens() { return opens; } };
}

test("each attempt has independent state and a SHA-256 nonce", async () => {
  const first = await createAppleAttempt(webcrypto);
  const second = await createAppleAttempt(webcrypto);
  assert.match(first.rawNonce, /^[a-f0-9]{64}$/);
  assert.equal(first.nonce, createHash("sha256").update(first.rawNonce).digest("hex"));
  assert.notEqual(first.nonce, first.rawNonce);
  assert.notEqual(first.state, first.rawNonce);
  assert.notEqual(first.state, second.state);
  assert.notEqual(first.rawNonce, second.rawNonce);
});

test("Apple opens synchronously and forwards the token with the original nonce", async () => {
  const f = fixture();
  await f.client.prepare();
  const completion = f.client.signIn();
  assert.equal(f.opens, 1); // Before any await after the click.
  assert.equal(f.config.usePopup, true);
  assert.equal(f.config.clientId, "com.nrj.uplate.signin");
  assert.equal(f.config.redirectURI, "https://group.u-plate.com/");
  assert.deepEqual(await completion, { uid: "existing-firebase-uid" });
  assert.equal(f.received[0].idToken, "signed-token");
  assert.equal(createHash("sha256").update(f.received[0].rawNonce).digest("hex"), f.config.nonce);
});

test("a missing or different state never reaches Firebase", async () => {
  for (const state of [undefined, "different-request"]) {
    const f = fixture({ response: () => ({ authorization: { state, id_token: "signed-token" } }) });
    await f.client.prepare();
    await assert.rejects(f.client.signIn(), { code: "apple/invalid-response" });
    assert.equal(f.received.length, 0);
  }
});

test("a missing token never reaches Firebase", async () => {
  const f = fixture({ response: (config) => ({ authorization: { state: config.state } }) });
  await f.client.prepare();
  await assert.rejects(f.client.signIn(), { code: "apple/invalid-response" });
  assert.equal(f.received.length, 0);
});

test("concurrent clicks do not open a second popup; subsequent attempts get a new nonce", async () => {
  let resolve;
  const f = fixture({ response: (config) => new Promise((done) => { resolve = () => done({ authorization: { state: config.state, id_token: "signed-token" } }); }) });
  await f.client.prepare();
  const first = f.client.signIn();
  const firstNonce = f.config.nonce;
  await assert.rejects(f.client.signIn(), { code: "auth/cancelled-popup-request" });
  assert.equal(f.opens, 1);
  resolve();
  await first;
  await f.client.prepare();
  const next = f.client.signIn();
  assert.notEqual(f.config.nonce, firstNonce);
  resolve();
  await next;
});

test("a cancelled attempt stays cancelled and can retry with a new challenge", async () => {
  const f = fixture({ response: () => Promise.reject({ error: "user_cancelled_authorize" }) });
  await f.client.prepare();
  await assert.rejects(f.client.signIn(), { code: "auth/popup-closed-by-user" });
  const oldNonce = f.config.nonce;
  assert.equal(f.received.length, 0);
  await f.client.prepare();
  await assert.rejects(f.client.signIn(), { code: "auth/popup-closed-by-user" });
  assert.notEqual(f.config.nonce, oldNonce);
});

test("SDK load failures can be retried rather than caching a rejected promise", async () => {
  let loads = 0;
  const sdk = { auth: { init() {}, signIn() {} } };
  const f = fixture({ loadSdk: async () => { if (++loads === 1) throw new Error("offline"); return sdk; } });
  await assert.rejects(f.client.prepare(), /offline/);
  await f.client.prepare();
  assert.equal(loads, 2);
});

test("Firebase exchange failures preserve the verification error", async () => {
  const f = fixture({ exchange: async () => { throw { code: "auth/missing-or-invalid-nonce" }; } });
  await f.client.prepare();
  await assert.rejects(f.client.signIn(), { code: "auth/missing-or-invalid-nonce" });
});

test("an unprepared or insecure attempt never opens Apple", async () => {
  const f = fixture();
  await assert.rejects(f.client.signIn(), { code: "apple/not-ready" });
  assert.equal(f.opens, 0);
  await assert.rejects(createAppleAttempt({}), { code: "apple/secure-context-required" });
});

test("popup blocking and invalid configuration have actionable errors", () => {
  assert.equal(normalizeAppleError({ error: "popup_blocked_by_browser" }).code, "apple/popup-blocked");
  assert.equal(normalizeAppleError({ error: "invalid_client" }).code, "apple/configuration-error");
});
