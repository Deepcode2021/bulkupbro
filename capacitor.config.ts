import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.bulklog.app',
  appName: 'BulkLog',
  webDir: 'out',
  android: {
    allowMixedContent: false,
    backgroundColor: '#101110',
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
