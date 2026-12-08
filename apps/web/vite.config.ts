import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// dev: Vite (5173) proxy /api และ WebSocket /parties ไปที่ wrangler dev (8787)
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:8787',
      '/parties': { target: 'http://localhost:8787', ws: true },
    },
  },
  build: { target: 'es2022' },
});
