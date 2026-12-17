// API and uploads always use same-origin relative URLs: in development Vite
// proxies /api and /uploads to the backend, and in production Nginx does.
export const API_BASE = "";
