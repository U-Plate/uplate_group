import { appleError } from "./appleSignIn.js";

const SDK_URL = "https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js";
let sdkPromise;

export function loadAppleSdk() {
  if (window.AppleID?.auth?.signIn) return Promise.resolve(window.AppleID);
  if (!sdkPromise) {
    sdkPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = SDK_URL;
      script.async = true;
      const timeout = window.setTimeout(fail, 15000);
      function fail() {
        window.clearTimeout(timeout);
        script.remove();
        reject(appleError("apple/sdk-unavailable"));
      }
      script.onerror = fail;
      script.onload = () => {
        window.clearTimeout(timeout);
        if (window.AppleID?.auth?.signIn) resolve(window.AppleID);
        else fail();
      };
      document.head.appendChild(script);
    }).catch((error) => {
      sdkPromise = undefined; // A retry can load again after a network failure.
      throw error;
    });
  }
  return sdkPromise;
}
