import { defineConfig } from 'vite';

// Dev: open http://localhost:5173 — /api and /auth go to the NestJS backend on :3000.
export default defineConfig({
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3000',
      '/auth': 'http://localhost:3000',
    },
  },
});
