import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  // Year-free ID for both stores. Never change it after the first store upload.
  appId: 'lk.hirutv.calendar',
  appName: 'Hiru Calendar',
  webDir: 'dist',
  plugins: {
    SplashScreen: {
      launchShowDuration: 800,
      backgroundColor: '#ffffff',
      showSpinner: false,
    },
    // Live web updates, self-hosted: we read app/latest.json from our own CDN
    // (src/updates/liveUpdate.ts). Nothing is sent to Capgo's servers.
    CapacitorUpdater: {
      autoUpdate: false,
      statsUrl: '',
      appReadyTimeout: 15000,
      autoDeleteFailed: true,
      autoDeletePrevious: true,
      // A new store build drops any older downloaded bundle.
      resetWhenUpdate: true,
    },
  },
};

export default config;
