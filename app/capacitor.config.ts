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
  },
};

export default config;
