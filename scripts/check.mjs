import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function walk(dir, filterFn) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['.git', 'dist', 'node_modules', '.bubblewrap', 'android-build'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walk(full, filterFn));
    else if (filterFn(full)) results.push(full);
  }
  return results;
}

const errors = [];

// 1) Valida JSONs de configuração
for (const rel of ['package.json', 'manifest.webmanifest', 'version.json']) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) {
    errors.push(`Arquivo obrigatório ausente: ${rel}`);
    continue;
  }
  try {
    JSON.parse(fs.readFileSync(full, 'utf8'));
  } catch (err) {
    errors.push(`JSON inválido em ${rel}: ${err.message}`);
  }
}

for (const optRel of ['vercel.json', 'twa-manifest.json', '.well-known/assetlinks.json']) {
  const optPath = path.join(ROOT, optRel);
  if (!fs.existsSync(optPath)) continue;
  try {
    const parsed = JSON.parse(fs.readFileSync(optPath, 'utf8'));
    if (optRel === '.well-known/assetlinks.json' && !Array.isArray(parsed)) {
      errors.push(`${optRel} deve ser um array JSON (Digital Asset Links).`);
    }
  } catch (err) {
    errors.push(`JSON inválido em ${optRel}: ${err.message}`);
  }
}

// 2) Valida sintaxe de todos os .js e .mjs via `node --check`
const jsFiles = walk(ROOT, (f) => /\.(js|mjs)$/.test(f));
for (const file of jsFiles) {
  try {
    execSync(`node --check ${JSON.stringify(file)}`, { stdio: 'pipe' });
  } catch (err) {
    errors.push(`Erro de sintaxe em ${path.relative(ROOT, file)}: ${err.stderr?.toString() || err.message}`);
  }
}

// 3) Garante ausência de URLs externas de rede (CDNs, fontes, APIs) nos arquivos de texto do app
const TEXT_ASSET_RE = /\.(html|js|mjs|css|svg|json|webmanifest|txt)$/i;
const appFiles = walk(ROOT, (f) => {
  const rel = path.relative(ROOT, f);
  if (!TEXT_ASSET_RE.test(rel)) return false;
  return (
    rel === 'index.html' ||
    rel === 'sw.js' ||
    rel.startsWith('src/') ||
    rel.startsWith('styles/') ||
    rel.startsWith('assets/')
  );
});

for (const file of appFiles) {
  const content = fs.readFileSync(file, 'utf8');
  const urls = (content.match(/https?:\/\/[^\s"'<>)]+/g) || [])
    .filter((u) => !u.includes('www.w3.org/2000/svg'));
  if (urls.length) {
    errors.push(`URL externa encontrada em ${path.relative(ROOT, file)}: ${urls.join(', ')}`);
  }
}

// 4) Valida sincronismo entre PRECACHE_ASSETS de sw.js e todos os arquivos em src/ e styles/
const swCode = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const match = swCode.match(/const PRECACHE_ASSETS = \[([\s\S]*?)\];/);
if (!match) {
  errors.push('PRECACHE_ASSETS não encontrado em sw.js');
} else {
  const listed = Array.from(match[1].matchAll(/['"]([^'"]+)['"]/g)).map((m) => m[1]);
  for (const item of listed) {
    if (item === './') continue;
    const target = path.join(ROOT, item.replace(/^\.\//, ''));
    if (!fs.existsSync(target)) {
      errors.push(`Asset listado em sw.js não existe: ${item}`);
    }
  }

  const mustPrecache = walk(ROOT, (f) => {
    const rel = path.relative(ROOT, f);
    return rel.startsWith('src/') || rel.startsWith('styles/') || rel.startsWith('assets/');
  }).map((f) => `./${path.relative(ROOT, f).split(path.sep).join('/')}`);

  for (const reqAsset of mustPrecache) {
    if (!listed.includes(reqAsset)) {
      errors.push(`Arquivo do app fora do PRECACHE_ASSETS de sw.js: ${reqAsset}`);
    }
  }
}

if (errors.length) {
  console.error('Falhas na verificação:');
  for (const e of errors) console.error('  ✗', e);
  process.exit(1);
}

console.log(`Verificação concluída: ${jsFiles.length} arquivos JS/MJS válidos, SW sincronizado e zero URLs externas.`);
