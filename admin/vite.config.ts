import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Must match ADMIN_DEV_ORIGIN in backend/lib/hiru-calendar-stack.ts (API and upload CORS).
    port: 5174,
    strictPort: true,
  },
  build: {
    chunkSizeWarningLimit: 1500,
  },
});
