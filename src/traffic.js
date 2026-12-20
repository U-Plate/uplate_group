import {API_BASE_URL} from "./config.js";
// Page totals only. Never include a URL, invite ID, user ID or referrer.
const source = "group";
const base = API_BASE_URL;
const seen = new Set();
export function count(stage) {
  if (seen.has(stage) || navigator.globalPrivacyControl || navigator.doNotTrack === "1") return;
  if (import.meta.env.DEV && !base.includes("localhost")) return;
  seen.add(stage);
  fetch(base + "/product/web?source=" + source + "&stage=" + stage, {
    method: "POST", credentials: "omit", referrerPolicy: "no-referrer", keepalive: true,
  }).catch(() => {});
}
export function observeLanding() {
  if (document.visibilityState !== "visible") {
    document.addEventListener("visibilitychange", observeLanding, {once:true});
    return;
  }
  count("landing");
  document.addEventListener("click", storeClick, true);
}
function storeClick(event) {
  const url = event.target.closest?.("a[href]")?.href;
  if (url && /^https:\/\/(apps\.apple\.com|play\.google\.com)\//.test(url)) count("store");
}
