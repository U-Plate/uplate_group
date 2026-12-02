// Firebase auth domain and Apple return URL for the group site.
//
// Each host below is a Firebase Hosting domain of the `uplate-group` site, so
// it serves Firebase's /__/auth handler. Each also needs an Apple Return URL
// under the Services ID. Any other host signs in through group.u-plate.com
// rather than borrowing another site's registration.

const FIREBASE_DEFAULT_AUTH_DOMAIN = "boilerfuel-hello-world.firebaseapp.com";
export const GROUP_ORIGIN = "https://group.u-plate.com";

export const GROUP_HOSTS = new Set([
  "group.u-plate.com",
  "uplate-group.web.app",
  "uplate-group.firebaseapp.com",
]);

/**
 * @param {{ dev: boolean, location: { hostname: string, origin: string },
 *           env?: Record<string, string | undefined> }} options
 */
export function resolveSiteAuth({ dev, location, env = {} }) {
  const ownHost = GROUP_HOSTS.has(location.hostname);
  const authDomain = ownHost ? location.hostname : new URL(GROUP_ORIGIN).hostname;
  const origin = ownHost ? location.origin : GROUP_ORIGIN;
  return {
    // Dev servers on localhost use Firebase's own handler domain.
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || (dev ? FIREBASE_DEFAULT_AUTH_DOMAIN : authDomain),
    appleRedirectURI: env.VITE_APPLE_REDIRECT_URI || `${origin}/`,
  };
}
