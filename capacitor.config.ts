import type { CapacitorConfig } from '@capacitor/cli';

// The iPhone app: the same game, built with `npm run app` and carried inside the app. See "iPhone app" in the README.
const config: CapacitorConfig = {
  appId: 'io.github.jingynotyes.ringleader',
  appName: 'Ringleader',
  webDir: 'dist-app',
  backgroundColor: '#1a1230',
  ios: { contentInset: 'never', scrollEnabled: false },
};
export default config;
