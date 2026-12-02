import { resolveApiBase } from "./apiEnvironment.js";

// Set VITE_API_BASE_URL (for example http://localhost:8787) to use a local
// backend. Links with ?env=beta always use beta.
export const API_BASE_URL = resolveApiBase(window.location, import.meta.env.VITE_API_BASE_URL);
