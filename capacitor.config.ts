import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.costadearamar.mancosefuriosos',
  appName: 'Mancos e Furiosos',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#090b0f',
    allowMixedContent: false,
  },
};

export default config;
