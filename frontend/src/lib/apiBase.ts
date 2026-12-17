// In production Nginx serves the app and proxies /api and /uploads on the same
// origin, so an empty base produces relative URLs. Development sets VITE_API_URL.
export const API_BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");
