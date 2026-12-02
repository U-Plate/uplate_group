export const PRODUCTION_API = "https://boilerbites.com";
export const BETA_API = "https://beta.boilerbites.com";

// ?env=beta is the only way to reach beta from a link. Never accept an
// arbitrary API host from the URL: signed-in requests carry Firebase tokens.
export function isBeta(location) {
  return new URLSearchParams(location.search).get("env") === "beta";
}

export function resolveApiBase(location, configuredBase) {
  if (isBeta(location)) return BETA_API;
  return configuredBase || PRODUCTION_API;
}
