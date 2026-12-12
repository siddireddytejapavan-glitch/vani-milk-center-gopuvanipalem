import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.vanimilkcenter.delivery',
  appName: 'Vani Delivery Partner',
  webDir: 'capacitor-web',
  server: {
    url:
      (process.env.CAPACITOR_SERVER_URL ||
        'https://vani-milk-center-gopuvanipalem.vercel.app') + '/delivery',
    cleartext: false,
  },
  android: {
    path: 'android-delivery',
    allowMixedContent: false,
  },
  plugins: {
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#1E5FA8',
    },
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
  },
};

export default config;
