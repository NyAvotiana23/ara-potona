import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'mg.arapotona.app',
  appName: 'Ara-Potona',
  webDir: 'dist',
  plugins: {
    CapacitorSQLite: {
      androidIsEncryption: true, // SQLCipher, key in Keystore-backed storage (capacitorDb.ts)
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_icon_config_sample',
      iconColor: '#FF7A59',
    },
  },
};

export default config;
