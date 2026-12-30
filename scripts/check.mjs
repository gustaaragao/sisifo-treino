import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const EMOJI_RE = /\p{Extended_Pictographic}/u;
const EXTERNAL_URL_RE = /https?:\/\/[^\s"'<>)]+/g;

const REQUIRED_NATIVE_FILES = [
  'plugins/withSisifoAndroid.js',
  'plugins/android-native/ApkUpdater.java',
  'plugins/android-native/SisifoUpdaterModule.kt',
  'plugins/android-native/LegacyWebViewMigratorModule.kt',
  'plugins/android-native/SisifoNativePackage.kt',
  'plugins/android-native/legacy-migrator.html',
  'plugins/android-native/sisifo_file_paths.xml'
];

const NO_EMOJI_DIRS = [
  'src/components',
  'src/screens',
  'src/navigation'
];

const NO_EMOJI_FILES = [
  'src/core/changelog-data.ts',
  'src/utils/changelog.ts',
  'src/services/onboarding-tour.ts'
];

function walk(dir, filterFn) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['.git', 'dist', 'node_modules', 'android', 'ios', '.expo', 'coverage'].includes(entry.name)) {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walk(full, filterFn));
    } else if (filterFn(full)) {
      results.push(full);
    }
  }
  return results;
}

const errors = [];

// 1) Valida package.json
const pkgPath = path.join(ROOT, 'package.json');
if (!fs.existsSync(pkgPath)) {
  errors.push('Arquivo obrigatório ausente: package.json');
} else {
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    if (!pkg.name || !pkg.version || !pkg.scripts) {
      errors.push('package.json inválido: campos name, version e scripts são obrigatórios.');
    }
  } catch (err) {
    errors.push(`JSON inválido em package.json: ${err.message}`);
  }
}

// 2) Valida sintaxe JS/MJS em scripts/*.mjs e plugins/*.js via node --check
const scriptFiles = [
  ...walk(path.join(ROOT, 'scripts'), (f) => f.endsWith('.mjs')),
  ...walk(path.join(ROOT, 'plugins'), (f) => f.endsWith('.js'))
];

for (const file of scriptFiles) {
  try {
    execSync(`node --check ${JSON.stringify(file)}`, { stdio: 'pipe' });
  } catch (err) {
    errors.push(`Erro de sintaxe em ${path.relative(ROOT, file)}: ${err.stderr?.toString() || err.message}`);
  }
}

// 3) Valida ausência de emojis na UI, changelog e tour
const emojiTargets = [
  ...NO_EMOJI_DIRS.flatMap((rel) => walk(path.join(ROOT, rel), (f) => /\.(ts|tsx|js|jsx)$/.test(f))),
  ...NO_EMOJI_FILES.map((rel) => path.join(ROOT, rel)).filter((full) => fs.existsSync(full))
];

for (const file of emojiTargets) {
  const content = fs.readFileSync(file, 'utf8');
  if (EMOJI_RE.test(content)) {
    errors.push(`Emoji encontrado em ${path.relative(ROOT, file)}`);
  }
}

// 4) Valida que o catálogo de exercícios e o código de runtime em src/ não possuem URLs externas
const urlTargets = [
  path.join(ROOT, 'src', 'core', 'exercise-catalog.ts'),
  ...walk(path.join(ROOT, 'src'), (f) => /\.(ts|tsx|js|jsx)$/.test(f))
];
const seenUrlTargets = new Set();

for (const file of urlTargets) {
  if (!fs.existsSync(file) || seenUrlTargets.has(file)) continue;
  seenUrlTargets.add(file);
  const rel = path.relative(ROOT, file).split(path.sep).join('/');
  if (
    rel === 'plugins/android-native/ApkUpdater.java' ||
    rel === 'plugins/android-native/legacy-migrator.html' ||
    rel.startsWith('docs/')
  ) {
    continue;
  }
  const content = fs.readFileSync(file, 'utf8');
  const urls = (content.match(EXTERNAL_URL_RE) || []).filter(
    (u) => !u.includes('www.w3.org/2000/svg')
  );
  if (urls.length > 0) {
    errors.push(`URL externa encontrada em ${rel}: ${urls.join(', ')}`);
  }
}

// 5) Valida presença dos arquivos nativos Android em plugins/
for (const rel of REQUIRED_NATIVE_FILES) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) {
    errors.push(`Arquivo nativo obrigatório ausente: ${rel}`);
  }
}

if (errors.length > 0) {
  console.error('Falhas na verificação:');
  for (const e of errors) {
    console.error('  x', e);
  }
  process.exit(1);
}

console.log(
  `Verificação concluída: ${scriptFiles.length} scripts/plugins válidos, ${emojiTargets.length} arquivos sem emojis, ${REQUIRED_NATIVE_FILES.length} arquivos nativos presentes e zero URLs externas em runtime.`
);
