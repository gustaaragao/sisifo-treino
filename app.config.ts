import type { ExpoConfig } from 'expo/config';
import * as fs from 'fs';
import * as path from 'path';

function parseSemver(ver: string): { major: number; minor: number; patch: number } {
  const cleaned = String(ver || '').trim().replace(/^v/i, '').split(/[+-]/)[0];
  const m = cleaned.match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!m) return { major: 2, minor: 0, patch: 0 };
  return { major: Number(m[1]), minor: Number(m[2]), patch: Number(m[3]) };
}

function computeAndroidVersionCode(version: string): number {
  const { major, minor, patch } = parseSemver(version);
  return Math.max(1, major * 10000 + minor * 100 + patch);
}

const pkgPath = path.resolve(__dirname, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as { version?: string };
const version = (process.env.RELEASE_VERSION || pkg.version || '1.7.0').replace(/^v/i, '').trim();
const envVersionCode = Number(process.env.ANDROID_VERSION_CODE);
const versionCode = Number.isFinite(envVersionCode) && envVersionCode > 0
  ? Math.floor(envVersionCode)
  : computeAndroidVersionCode(version);

const config: ExpoConfig = {
  name: 'Sísifo Treino',
  slug: 'sisifo-treino',
  scheme: 'sisifotreino',
  version,
  orientation: 'portrait',
  userInterfaceStyle: 'dark',
  backgroundColor: '#0a0a0b',
  icon: './assets/icon-512.png',
  newArchEnabled: false,
  splash: {
    image: './assets/icon-512.png',
    resizeMode: 'contain',
    backgroundColor: '#0a0a0b'
  },
  assetBundlePatterns: ['**/*'],
  android: {
    package: 'com.sisifo.treino',
    versionCode,
    backgroundColor: '#0a0a0b',
    adaptiveIcon: {
      foregroundImage: './assets/icon-maskable-512.png',
      backgroundColor: '#0a0a0b'
    },
    permissions: [
      'INTERNET',
      'VIBRATE',
      'POST_NOTIFICATIONS',
      'REQUEST_INSTALL_PACKAGES'
    ]
  },
  ios: {
    bundleIdentifier: 'com.sisifo.treino',
    buildNumber: String(versionCode),
    supportsTablet: false,
    userInterfaceStyle: 'dark',
    infoPlist: {
      UIUserInterfaceStyle: 'Dark',
      ITSAppUsesNonExemptEncryption: false
    }
  },
  plugins: [
    [
      'expo-notifications',
      {
        icon: './assets/icon-192.png',
        color: '#d4d4d8'
      }
    ],
    './plugins/withSisifoAndroid'
  ],
  extra: {
    version,
    versionCode,
    githubRepo: 'gustaaragao/sisifo-treino'
  }
};

export default config;
