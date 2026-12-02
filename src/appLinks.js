export const APP_STORE_IOS = "https://apps.apple.com/us/app/uplate/id6752828206";
export const APP_STORE_ANDROID =
  "https://play.google.com/store/apps/details?id=com.njr.boilerFuel";

/** "ios" (iPhone, iPod, iPad incl. iPadOS desktop mode), "android", or "desktop". */
export function getPlatform(
  userAgent = navigator.userAgent || "",
  maxTouchPoints = typeof navigator === "undefined" ? 0 : navigator.maxTouchPoints || 0,
) {
  if (/android/i.test(userAgent)) return "android";
  if (/iPhone|iPad|iPod/i.test(userAgent)) return "ios";
  // iPadOS Safari reports itself as a Mac; touch support gives it away.
  if (/Macintosh/i.test(userAgent) && maxTouchPoints > 1) return "ios";
  return "desktop";
}

/** Store links for a platform: one store on phones, both elsewhere. */
export function storeLinksFor(platform) {
  const ios = { store: "ios", label: "Download on the App Store", href: APP_STORE_IOS };
  const android = { store: "android", label: "Get it on Google Play", href: APP_STORE_ANDROID };
  if (platform === "ios") return [ios];
  if (platform === "android") return [android];
  return [ios, android];
}
