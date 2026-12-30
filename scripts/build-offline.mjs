import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function normalizeModuleId(absPath) {
  return path.relative(ROOT, absPath).split(path.sep).join('/');
}

/**
 * Empacotador zero-dependências de ES Modules -> IIFE isolado por módulo.
 * Suporta imports side-effect, named imports (inclusive multi-linha e alias `as`)
 * e exports de function/async function/class/const/let/var.
 */
function transformModule(code, absFilePath, collectDep) {
  const dir = path.dirname(absFilePath);
  const exportedNames = new Set();

  const resolveRel = (spec) => {
    const resolved = path.resolve(dir, spec);
    const id = normalizeModuleId(resolved);
    collectDep(resolved);
    return id;
  };

  let out = code;

  // 1) import { a, b as c } from './mod.js';
  out = out.replace(
    /^import\s*\{([\s\S]*?)\}\s*from\s*['"]([^'"]+)['"]\s*;?/gm,
    (_, specifiers, relPath) => {
      const id = resolveRel(relPath);
      const destruct = specifiers
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => {
          const alias = s.match(/^(\w+)\s+as\s+(\w+)$/);
          return alias ? `${alias[1]}: ${alias[2]}` : s;
        })
        .join(', ');
      return `const { ${destruct} } = __req(${JSON.stringify(id)});`;
    }
  );

  // 2) import './mod.js'; (side-effect)
  out = out.replace(
    /^import\s+['"]([^'"]+)['"]\s*;?/gm,
    (_, relPath) => {
      const id = resolveRel(relPath);
      return `__req(${JSON.stringify(id)});`;
    }
  );

  // 3) export async function / export function / export class / export const|let|var
  out = out.replace(/^export\s+(async\s+function)\s+(\w+)/gm, (_, kw, name) => {
    exportedNames.add(name);
    return `${kw} ${name}`;
  });
  out = out.replace(/^export\s+(function|class)\s+(\w+)/gm, (_, kw, name) => {
    exportedNames.add(name);
    return `${kw} ${name}`;
  });
  out = out.replace(/^export\s+(const|let|var)\s+(\w+)/gm, (_, kw, name) => {
    exportedNames.add(name);
    return `${kw} ${name}`;
  });

  const exportAssignments = Array.from(exportedNames)
    .map((name) => `exports.${name} = ${name};`)
    .join('\n');

  return `${out}\n${exportAssignments}`;
}

function bundleModules(entryAbsPath) {
  const visited = new Map();

  function visit(absPath) {
    const id = normalizeModuleId(absPath);
    if (visited.has(id)) return;
    visited.set(id, null); // reserva para evitar ciclos infinitos

    const raw = fs.readFileSync(absPath, 'utf8');
    const deps = [];
    const transformed = transformModule(raw, absPath, (depAbs) => deps.push(depAbs));
    for (const dep of deps) visit(dep);
    visited.set(id, transformed);
  }

  visit(entryAbsPath);

  const entries = [];
  for (const [id, body] of visited.entries()) {
    entries.push(`${JSON.stringify(id)}: function(exports, __req) {\n${body}\n}`);
  }

  const entryId = normalizeModuleId(entryAbsPath);
  return `(() => {
  'use strict';
  const __modules = {
    ${entries.join(',\n')}
  };
  const __cache = {};
  function __req(id) {
    if (__cache[id]) return __cache[id].exports;
    if (!__modules[id]) throw new Error('Módulo não encontrado no bundle: ' + id);
    const mod = { exports: {} };
    __cache[id] = mod;
    __modules[id](mod.exports, __req);
    return mod.exports;
  }
  __req(${JSON.stringify(entryId)});
})();`;
}

export function buildOfflineHtml({
  version = '1.0.0-offline',
  builtAt = new Date().toISOString(),
  outPath = path.join(ROOT, 'dist', 'sisifo-treino-offline.html')
} = {}) {
  const cssFiles = ['styles/tokens.css', 'styles/base.css', 'styles/components.css'];
  const combinedCss = cssFiles
    .map((rel) => `/* === ${rel} === */\n${fs.readFileSync(path.join(ROOT, rel), 'utf8')}`)
    .join('\n\n');

  const iconSvg = fs.readFileSync(path.join(ROOT, 'assets', 'icon.svg'), 'utf8').replace(/\s+/g, ' ').trim();
  const iconDataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(iconSvg)}`;

  const jsBundle = bundleModules(path.join(ROOT, 'src', 'main.js'));

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="theme-color" content="#0a0a0b" />
  <meta name="description" content="Sísifo Treino — Diário de academia offline para registrar cargas, repetições, descanso e evolução." />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
  <meta name="apple-mobile-web-app-title" content="Sísifo Treino" />
  <title>Sísifo Treino — Cópia Offline (${version})</title>
  <link rel="icon" type="image/svg+xml" href="${iconDataUri}" />
  <link id="apple-touch-icon-link" rel="apple-touch-icon" href="${iconDataUri}" />
  <style>
${combinedCss}
  </style>
</head>
<body>
  <app-toast-stack></app-toast-stack>
  <app-update-banner></app-update-banner>

  <main id="app-container" role="main" aria-live="polite"></main>

  <app-rest-timer></app-rest-timer>
  <app-bottom-nav></app-bottom-nav>
  <app-onboarding-tour></app-onboarding-tour>
  <app-modal></app-modal>

  <script>
    window.__SISIFO_TREINO_OFFLINE_BUNDLE__ = true;
    window.__SISIFO_TREINO_VERSION__ = ${JSON.stringify(version)};
    window.__SISIFO_TREINO_BUILT_AT__ = ${JSON.stringify(builtAt)};
  </script>
  <script>
${jsBundle}
  </script>
</body>
</html>
`;

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html, 'utf8');
  return { outPath, bytes: Buffer.byteLength(html, 'utf8') };
}

// Permite execução direta via CLI (`node scripts/build-offline.mjs`)
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const res = buildOfflineHtml({ version: `${pkg.version}-offline` });
  console.log(`Offline HTML gerado: ${path.relative(ROOT, res.outPath)} (${(res.bytes / 1024).toFixed(1)} KB)`);
}
