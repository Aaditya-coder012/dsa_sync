import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In dev, /api is proxied to Express so OAuth redirects and the session cookie stay same-origin.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': { target: 'http://localhost:5000', changeOrigin: false } } },
  test: { environment: 'jsdom', globals: true, setupFiles: './src/test/setup.js' },
});
