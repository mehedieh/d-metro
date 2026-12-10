// Dynamic Expo config. CI injects version information through environment variables so a
// tagged release (v1.2.3) produces versionName 1.2.3 and a monotonically increasing code.
const pkg = require('./package.json');

const versionName = process.env.DMETRO_VERSION_NAME || pkg.version;
const versionCode = Number.parseInt(process.env.DMETRO_VERSION_CODE || '1', 10);
const applicationId = process.env.DMETRO_APPLICATION_ID || 'com.mehedieh.dmetro';

module.exports = {
  expo: {
    name: 'D-Metro',
    slug: 'd-metro',
    scheme: 'dmetro',
    version: versionName,
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'automatic',
    newArchEnabled: true,
    backgroundColor: '#F4F6F5',
    android: {
      package: applicationId,
      versionCode,
      adaptiveIcon: {
        foregroundImage: './assets/adaptive-icon.png',
        backgroundColor: '#00704A',
      },
      edgeToEdgeEnabled: true,
      predictiveBackGestureEnabled: false,
      permissions: [
        'android.permission.NFC',
        'android.permission.ACCESS_COARSE_LOCATION',
        'android.permission.ACCESS_FINE_LOCATION',
        'android.permission.VIBRATE',
        'android.permission.POST_NOTIFICATIONS',
      ],
      // D-Metro never tracks location in the background and never records audio.
      blockedPermissions: [
        'android.permission.ACCESS_BACKGROUND_LOCATION',
        'android.permission.RECORD_AUDIO',
        'android.permission.SYSTEM_ALERT_WINDOW',
      ],
    },
    ios: {
      supportsTablet: false,
      bundleIdentifier: applicationId,
    },
    plugins: [
      'expo-router',
      'expo-localization',
      'expo-font',
      'expo-web-browser',
      [
        'expo-splash-screen',
        {
          image: './assets/splash-icon.png',
          imageWidth: 160,
          resizeMode: 'contain',
          backgroundColor: '#F4F6F5',
          dark: { image: './assets/splash-icon.png', backgroundColor: '#0B1311' },
        },
      ],
      [
        'expo-location',
        {
          locationWhenInUsePermission: 'D-Metro uses your location to find the nearest metro station and to follow your own journey while the app is open.',
          isAndroidBackgroundLocationEnabled: false,
          isAndroidForegroundServiceEnabled: false,
        },
      ],
      ['expo-notifications', { icon: './assets/notification-icon.png', color: '#00704A' }],
      './plugins/withNfc.js',
    ],
    experiments: { typedRoutes: false },
    extra: {
      buildChannel: process.env.DMETRO_BUILD_CHANNEL || 'development',
      gitSha: process.env.GITHUB_SHA || null,
    },
  },
};
