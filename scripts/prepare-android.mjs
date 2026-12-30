import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const ANDROID_MAIN = path.join(ROOT, 'android', 'app', 'src', 'main');
const WWW_DIR = path.join(ANDROID_MAIN, 'assets', 'www');

function copyRecursive(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function prepareAndroidAssets() {
  if (!fs.existsSync(DIST)) {
    throw new Error('Pasta dist/ não encontrada. Execute `npm run build` antes de preparar os assets Android.');
  }

  // 1) Copia o bundle web compilado (exceto a cópia HTML única redundante) para android/app/src/main/assets/www/
  fs.rmSync(WWW_DIR, { recursive: true, force: true });
  fs.mkdirSync(WWW_DIR, { recursive: true });

  const skipEntries = new Set(['sisifo-treino-offline.html', 'sw.js']);
  for (const entry of fs.readdirSync(DIST)) {
    if (skipEntries.has(entry)) continue;
    copyRecursive(path.join(DIST, entry), path.join(WWW_DIR, entry));
  }

  // 2) Sincroniza ícones PNG do launcher Android a partir de assets/
  const mipmapDir = path.join(ANDROID_MAIN, 'res', 'mipmap-xxxhdpi');
  const drawableDir = path.join(ANDROID_MAIN, 'res', 'drawable-nodpi');
  fs.mkdirSync(mipmapDir, { recursive: true });
  fs.mkdirSync(drawableDir, { recursive: true });

  fs.copyFileSync(path.join(ROOT, 'assets', 'icon-192.png'), path.join(mipmapDir, 'ic_launcher.png'));
  fs.copyFileSync(path.join(ROOT, 'assets', 'icon-192.png'), path.join(mipmapDir, 'ic_launcher_round.png'));
  fs.copyFileSync(path.join(ROOT, 'assets', 'icon-maskable-512.png'), path.join(drawableDir, 'ic_launcher_foreground.png'));

  console.log('Assets Android preparados em android/app/src/main/assets/www/ e res/!');
}

prepareAndroidAssets();
