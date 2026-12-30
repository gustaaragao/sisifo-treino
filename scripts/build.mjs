import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildOfflineHtml } from './build-offline.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

function resolveBuildVersion() {
  if (process.env.RELEASE_VERSION) {
    return String(process.env.RELEASE_VERSION).replace(/^v/i, '').trim();
  }

  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const base = pkg.version || '1.0.0';

  const envSha = process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || '';
  if (envSha) return `${base}+${envSha.slice(0, 7)}`;

  try {
    const gitSha = execSync('git rev-parse --short HEAD', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
    if (gitSha) return `${base}+${gitSha}`;
  } catch {}

  return `${base}+${Date.now().toString(36)}`;
}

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

function runBuild() {
  const version = resolveBuildVersion();
  const builtAt = new Date().toISOString();

  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });

  // 1) Copia arquivos estáticos do PWA modular para dist/
  const entriesToCopy = ['manifest.webmanifest', 'assets', 'styles', 'src'];
  if (fs.existsSync(path.join(ROOT, '.well-known'))) {
    entriesToCopy.push('.well-known');
  }
  for (const item of entriesToCopy) {
    copyRecursive(path.join(ROOT, item), path.join(DIST, item));
  }

  // 1.1) Injeta versão/builtAt no dist/index.html para separar versão instalada vs remota
  const indexSource = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const versionScript = `  <script>\n    window.__SISIFO_TREINO_VERSION__ = ${JSON.stringify(version)};\n    window.__SISIFO_TREINO_BUILT_AT__ = ${JSON.stringify(builtAt)};\n  </script>\n  <script type="module" src="./src/main.js"></script>`;
  const indexVersioned = indexSource.replace(
    /\s*<script type="module" src="\.\/src\/main\.js"><\/script>/,
    `\n${versionScript}`
  );
  if (indexVersioned === indexSource) {
    throw new Error('Não foi possível injetar versão em dist/index.html');
  }
  fs.writeFileSync(path.join(DIST, 'index.html'), indexVersioned, 'utf8');

  // 2) Gera dist/version.json com versão única do deploy
  fs.writeFileSync(
    path.join(DIST, 'version.json'),
    JSON.stringify({ version, builtAt }, null, 2) + '\n',
    'utf8'
  );

  // 3) Versiona dist/sw.js para disparar atualização automática no celular a cada deploy
  const swSource = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const swVersioned = swSource.replace(
    /const APP_VERSION = ['"][^'"]+['"];/,
    `const APP_VERSION = '${version}';`
  );
  if (swVersioned === swSource) {
    throw new Error('Não foi possível injetar APP_VERSION em sw.js');
  }
  fs.writeFileSync(path.join(DIST, 'sw.js'), swVersioned, 'utf8');

  // 4) Gera a cópia extraível 100% offline em arquivo único dentro de dist/
  const offline = buildOfflineHtml({
    version,
    builtAt,
    outPath: path.join(DIST, 'sisifo-treino-offline.html')
  });

  console.log(`Build Sísifo Treino concluído com sucesso!`);
  console.log(`- Versão: ${version}`);
  console.log(`- Saída Vercel: dist/ (https://sisifo-treino.vercel.app)`);
  console.log(`- Cópia offline única: dist/sisifo-treino-offline.html (${(offline.bytes / 1024).toFixed(1)} KB)`);
}

runBuild();
