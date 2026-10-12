import type { CapacitorConfig } from '@capacitor/cli';
const config: CapacitorConfig = {
  appId: 'com.kuyumcu.okuyucu',
  appName: 'Kuyumcu Okuyucu',
  webDir: 'dist-mobil',
  server: { androidScheme: 'https' },
  plugins: { CapacitorHttp: { enabled: false }, CapacitorCookies: { enabled: false } },
};
export default config;
