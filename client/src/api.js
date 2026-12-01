// ============================================================
// API Helper — one place that knows the server's address and
// attaches the login token to every request
// ============================================================

// In production this is the Railway server. For local dev, set
// VITE_API_URL=http://localhost:3001 in client/.env.local
export const API_URL =
  import.meta.env.VITE_API_URL || "https://brain-vomit-production.up.railway.app";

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
