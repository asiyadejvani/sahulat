import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv } from 'vite';

/**
 * Dev proxy: the browser calls /api and /socket.io on the SAME origin (5173),
 * and Vite forwards them to the Express server. Benefits: no CORS issues,
 * and the backend port is configured in ONE place (VITE_API_URL in client/.env).
 */
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // e.g. "http://localhost:5001/api" -> "http://localhost:5001"
  const backend = env.VITE_API_URL ? new URL(env.VITE_API_URL).origin : 'http://localhost:5000';

  const proxy = {
    '/api': { target: backend, changeOrigin: true },
    '/uploads': { target: backend, changeOrigin: true },
    '/socket.io': { target: backend, ws: true, changeOrigin: true },
  };

  return {
    plugins: [react(), tailwindcss()],
    server: { port: 5173, proxy },
    // `npm run build` + `npm run preview` serves the optimised production build
    // (one small bundle, no StrictMode double calls) with the same proxy - fastest for the demo
    preview: { port: 4173, proxy },
  };
});
