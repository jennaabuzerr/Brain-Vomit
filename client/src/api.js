// ============================================================
// API Helper — one place that knows the server's address and
// attaches the login token to every request
// ============================================================

// Set VITE_API_URL to your deployed server's address (e.g. your Render URL)
// in Vercel's environment variables. Locally it falls back to localhost.
export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3001";

// getToken comes from Clerk's useAuth() hook. It returns a fresh
// token proving who the logged-in user is.
export async function apiFetch(getToken, path, options = {}) {
  const token = await getToken();
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }
  return response;
}
