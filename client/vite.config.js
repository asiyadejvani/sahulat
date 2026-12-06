import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

// Vite config: React plugin + Tailwind CSS v4 plugin (no tailwind.config.js needed)
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173 },
});
