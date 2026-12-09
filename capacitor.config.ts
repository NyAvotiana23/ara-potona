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
      smallIcon: 'ic_stat_ara', // android/app/src/main/res/drawable/ic_stat_ara.xml
      iconColor: '#2f47ad',
    },
  },
};

export default config;
