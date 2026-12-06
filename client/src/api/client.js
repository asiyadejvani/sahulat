/**
 * One Axios instance for the whole app.
 * - baseURL from .env (VITE_API_URL)
 * - adds "Authorization: Bearer <token>" to every request automatically
 * - turns server errors into a simple message: err.message
 */
import axios from 'axios';

// In development the Vite proxy (vite.config.js) forwards /api and /socket.io
// to the Express server, so the app talks to its own origin.
// For a deployed build set VITE_API_BASE / VITE_SOCKET_BASE to the server URL.
export const API_URL = import.meta.env.VITE_API_BASE || '/api';
export const SOCKET_URL = import.meta.env.VITE_SOCKET_BASE || window.location.origin;
export const TOKEN_KEY = 'sahulat_token';

const api = axios.create({ baseURL: API_URL });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const status = error.response?.status;
    const message = error.response?.data?.message || error.message || 'Something went wrong';
    // Token expired / invalid -> clear it so the app shows the login page
    if (status === 401 && localStorage.getItem(TOKEN_KEY)) {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event('sahulat:logout'));
    }
    return Promise.reject(Object.assign(new Error(message), { status }));
  }
);

export default api;
