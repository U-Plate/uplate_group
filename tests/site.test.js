import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveSiteAuth } from "../src/siteConfig.js";
import { BETA_API, PRODUCTION_API, resolveApiBase } from "../src/apiEnvironment.js";
import { APP_STORE_ANDROID, APP_STORE_IOS, getPlatform, storeLinksFor } from "../src/appLinks.js";
import { formatLocalDay, sourceFromSearch, tokenFromHash } from "../src/groupLinks.js";

const at = (url) => {
  const u = new URL(url);
  return { hostname: u.hostname, origin: u.origin, search: u.search };
};

test("sign-in goes through the group host serving the page", () => {
  assert.deepEqual(resolveSiteAuth({ dev: false, location: at("https://group.u-plate.com/abc") }), {
    authDomain: "group.u-plate.com",
    appleRedirectURI: "https://group.u-plate.com/",
  });
  assert.deepEqual(resolveSiteAuth({ dev: false, location: at("https://uplate-group.web.app/abc") }), {
    authDomain: "uplate-group.web.app",
    appleRedirectURI: "https://uplate-group.web.app/",
  });
});

test("an unexpected host never becomes the auth domain", () => {
  assert.deepEqual(resolveSiteAuth({ dev: false, location: at("https://evil.example/") }), {
    authDomain: "group.u-plate.com",
    appleRedirectURI: "https://group.u-plate.com/",
  });
});

test("dev uses Firebase's own handler, and explicit env overrides win", () => {
  assert.equal(
    resolveSiteAuth({ dev: true, location: at("http://localhost:5177/") }).authDomain,
    "boilerfuel-hello-world.firebaseapp.com",
  );
  assert.deepEqual(
    resolveSiteAuth({
      dev: false,
      location: at("https://group.u-plate.com/"),
      env: { VITE_FIREBASE_AUTH_DOMAIN: "a.example", VITE_APPLE_REDIRECT_URI: "https://b.example/" },
    }),
    { authDomain: "a.example", appleRedirectURI: "https://b.example/" },
  );
});

test("only ?env=beta switches the API, and never to an arbitrary host", () => {
  assert.equal(resolveApiBase(at("https://group.u-plate.com/abc?env=beta")), BETA_API);
  assert.equal(resolveApiBase(at("https://group.u-plate.com/abc")), PRODUCTION_API);
  assert.equal(resolveApiBase(at("https://group.u-plate.com/abc?env=https://x.example")), PRODUCTION_API);
  assert.equal(resolveApiBase(at("http://localhost:5177/abc"), "http://localhost:8787"), "http://localhost:8787");
});

test("downloads match the device, with both stores on desktop", () => {
  assert.equal(getPlatform("Mozilla (iPhone; CPU iPhone OS 18_0)", 5), "ios");
  assert.equal(getPlatform("Mozilla (iPad; CPU OS 18_0)", 5), "ios");
  assert.equal(getPlatform("Mozilla (Macintosh; Intel Mac OS X) Safari", 5), "ios"); // iPadOS desktop mode
  assert.equal(getPlatform("Mozilla (Macintosh; Intel Mac OS X) Chrome", 0), "desktop");
  assert.equal(getPlatform("Mozilla (Linux; Android 15)", 5), "android");
  assert.deepEqual(storeLinksFor("ios").map((l) => l.href), [APP_STORE_IOS]);
  assert.deepEqual(storeLinksFor("android").map((l) => l.href), [APP_STORE_ANDROID]);
  assert.deepEqual(storeLinksFor("desktop").map((l) => l.href), [APP_STORE_IOS, APP_STORE_ANDROID]);
});

test("link helpers accept only well-formed tokens and sources", () => {
  const token = `f.${"a".repeat(22)}.${"b".repeat(43)}`;
  assert.equal(tokenFromHash(`#${token}`), token);
  assert.equal(tokenFromHash("#x.abc.def"), null);
  assert.equal(tokenFromHash(""), null);
  assert.equal(sourceFromSearch("?src=flyer_1"), "flyer_1");
  assert.equal(sourceFromSearch("?src=<script>"), null);
  assert.match(formatLocalDay("2030-03-01"), /March 1, 2030|1 March 2030/);
});
