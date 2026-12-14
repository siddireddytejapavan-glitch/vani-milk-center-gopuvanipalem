import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.vanimilkcenter.admin',
  appName: 'Vani Milk Center Admin',
  webDir: 'capacitor-web',
  server: {
    url:
      (process.env.CAPACITOR_SERVER_URL ||
        'https://vani-milk-center-gopuvanipalem.vercel.app') + '/admin',
    cleartext: false,
  },
  android: {
    path: 'android-admin',
    allowMixedContent: false,
  },
  plugins: {
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0F172A',
    },
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
  },
};

export default config;
