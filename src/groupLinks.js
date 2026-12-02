// Pure helpers for the group pages (no browser globals at import time).

/** Token from the URL fragment; it never reaches a server log. */
export function tokenFromHash(hash) {
  const token = decodeURIComponent(hash.replace(/^#/, "").trim());
  return /^[fu]\.[A-Za-z0-9_-]{8,64}\.[A-Za-z0-9_-]{20,}$/.test(token) ? token : null;
}

/** Optional campaign tag from ?src=..., limited to the backend's charset. */
export function sourceFromSearch(search) {
  const value = new URLSearchParams(search).get("src") || "";
  return /^[A-Za-z0-9_.-]{1,64}$/.test(value) ? value : null;
}

export function formatLocalDay(value) {
  const [y, m, d] = String(value).split("-").map(Number);
  if (!y || !m || !d) return value;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(undefined, {
    timeZone: "UTC",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}
