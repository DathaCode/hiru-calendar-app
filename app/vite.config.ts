import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import pkg from './package.json' with { type: 'json' };

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Relative paths so the build works inside the Capacitor app.
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  build: {
    // Ionic is one large chunk; it loads from the phone, not the network.
    chunkSizeWarningLimit: 1600,
  },
});
