import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
};

function findChromeBinary() {
  for (const bin of ['google-chrome', 'chromium', 'chromium-browser']) {
    try {
      const found = execSync(`which ${bin}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
      if (found) return found;
    } catch {}
  }
  return null;
}

async function runChromeSession(targetUrl, runAssertions) {
  const chromeBin = findChromeBinary();
  if (!chromeBin) {
    throw new Error('Google Chrome ou Chromium não encontrado no ambiente para executar testes E2E.');
  }

  const userDataDir = `/tmp/sisifo-treino-e2e-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const chrome = spawn(
    chromeBin,
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--remote-debugging-port=0',
      `--user-data-dir=${userDataDir}`,
      targetUrl
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  let stderr = '';
  const browserWsUrl = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout ao iniciar Chrome: ${stderr}`)), 15000);
    chrome.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
      const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    });
  });

  try {
    const baseHttp = browserWsUrl.replace('ws://', 'http://').split('/devtools/')[0];
    await new Promise((r) => setTimeout(r, 800));
    const pages = await (await fetch(`${baseHttp}/json/list`)).json();
    const page = pages.find((p) => p.type === 'page');
    if (!page) throw new Error('Nenhum alvo de página encontrado no Chrome.');

    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => {
      ws.onopen = res;
      ws.onerror = rej;
    });

    let msgId = 1;
    const pending = new Map();
    const errors = [];

    ws.onmessage = (ev) => {
      const data = JSON.parse(ev.data);
      if (data.id && pending.has(data.id)) {
        const { resolve, reject } = pending.get(data.id);
        pending.delete(data.id);
        if (data.error) reject(new Error(data.error.message));
        else resolve(data.result);
      } else if (data.method === 'Runtime.exceptionThrown') {
        errors.push(`EXCEPTION: ${JSON.stringify(data.params.exceptionDetails)}`);
      } else if (data.method === 'Runtime.consoleAPICalled' && data.params.type === 'error') {
        errors.push(`CONSOLE ERROR: ${JSON.stringify(data.params.args)}`);
      }
    };

    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const id = msgId++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });

    await send('Runtime.enable');
    await send('Page.enable');
    await new Promise((r) => setTimeout(r, 700));

    const evalJS = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(`Eval error: ${JSON.stringify(r.exceptionDetails)}`);
      return r.result.value;
    };

    await runAssertions(evalJS);

    ws.close();
    if (errors.length) {
      throw new Error(`Erros no navegador:\n${errors.join('\n')}`);
    }
  } finally {
    chrome.kill('SIGKILL');
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
}

async function testDistPWA() {
  const notFound = [];
  const server = http.createServer((req, res) => {
    const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
    const filePath = path.join(DIST, reqPath === '/' ? 'index.html' : reqPath);
    if (!filePath.startsWith(DIST) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      notFound.push(reqPath);
      res.writeHead(404);
      res.end('Not Found');
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    await runChromeSession(`http://127.0.0.1:${port}/`, async (evalJS) => {
      const res = await evalJS(`(async () => {
        const expected = [
          "app-bottom-nav", "app-rest-timer", "app-toast-stack",
          "app-modal", "app-update-banner", "app-week-strip", "app-line-chart",
          "app-muscle-map", "app-exercise-demo"
        ];
        const definedAll = expected.every(n => Boolean(customElements.get(n)));

        // Fluxo de treino + guia visual + conclusão + PR + gráfico
        document.querySelector("[data-home-action=start][data-id=w_upper_a]").click();
        document.querySelector("[data-action=exercise-info][data-ex='0']").click();
        const hasDemoSvg = Boolean(document.querySelector("app-modal app-exercise-demo svg"));
        const hasMuscleMapSvg = Boolean(document.querySelector("app-modal app-muscle-map svg"));
        document.querySelector("app-modal [data-modal-action=close]").click();

        const wInp = document.querySelector("input[data-set-field=weight][data-ex='0'][data-set='0']");
        wInp.value = "50"; wInp.dispatchEvent(new Event("input", { bubbles: true }));
        document.querySelector("[data-action=toggle-set][data-ex='0'][data-set='0']").click();
        document.querySelector("[data-action=finish-workout]").click();
        document.querySelector("app-modal [data-modal-action=confirm]").click();

        // Verifica catálogo filtrável na aba Fichas
        document.querySelector("app-bottom-nav .nav-btn[data-tab=plans]").click();
        document.querySelector("[data-plans-action=open-catalog]").click();
        const catalogItemsCount = document.querySelectorAll("app-modal .picker-item").length;
        document.querySelector("app-modal [data-modal-action=close]").click();

        // Vai para Ajustes e verifica versão injetada + link offline + SW + backup + auto-snapshot
        document.querySelector("app-bottom-nav .nav-btn[data-tab=settings]").click();
        await new Promise(r => setTimeout(r, 500));
        const swReg = await navigator.serviceWorker.getRegistration();
        const offlineHref = document.querySelector("a[download='sisifo-treino-offline.html']")?.getAttribute("href");
        const versionBadge = document.querySelector("#settings-pwa-card .badge")?.textContent;
        const injectedVersion = window.__SISIFO_TREINO_VERSION__ || null;
        const snapshotItems = document.querySelectorAll("#snapshots-list-wrap .snapshot-item").length;
        const hasShareBackupBtn = Boolean(document.querySelector("[data-set-action=share-backup]"));
        const hasUpdateBtn = Boolean(document.querySelector("[data-set-action=check-update]"));

        return {
          definedAll, hasDemoSvg, hasMuscleMapSvg, catalogItemsCount,
          swRegistered: Boolean(swReg), offlineHref, versionBadge,
          injectedVersion, snapshotItems, hasShareBackupBtn, hasUpdateBtn
        };
      })()`);

      console.log('E2E [dist/ PWA]:', JSON.stringify(res));
      if (
        !res.definedAll ||
        !res.hasDemoSvg ||
        !res.hasMuscleMapSvg ||
        res.catalogItemsCount < 80 ||
        !res.swRegistered ||
        !res.injectedVersion ||
        res.snapshotItems < 1 ||
        !res.hasShareBackupBtn ||
        !res.hasUpdateBtn ||
        res.offlineHref !== './sisifo-treino-offline.html'
      ) {
        throw new Error(`Falha no E2E dist/ PWA: ${JSON.stringify(res)}`);
      }
    });

    if (notFound.length) {
      throw new Error(`404 detectados em dist/: ${JSON.stringify(notFound)}`);
    }
  } finally {
    server.close();
  }
}

async function testOfflineStandaloneFile() {
  const offlinePath = path.join(DIST, 'sisifo-treino-offline.html');
  if (!fs.existsSync(offlinePath)) {
    throw new Error('dist/sisifo-treino-offline.html não existe. Rode `npm run build` primeiro.');
  }

  const fileUrl = pathToFileURL(offlinePath).href;
  await runChromeSession(fileUrl, async (evalJS) => {
    const res = await evalJS(`(() => {
      const isStandalone = Boolean(window.__SISIFO_TREINO_OFFLINE_BUNDLE__);
      const title = document.querySelector(".page-title")?.textContent;
      document.querySelector("[data-home-action=start][data-id=w_upper_a]").click();
      const wInp = document.querySelector("input[data-set-field=weight][data-ex='0'][data-set='0']");
      wInp.value = "60"; wInp.dispatchEvent(new Event("input", { bubbles: true }));
      document.querySelector("[data-action=toggle-set][data-ex='0'][data-set='0']").click();
      document.querySelector("[data-action=finish-workout]").click();
      document.querySelector("app-modal [data-modal-action=confirm]").click();
      document.querySelector("[data-hist-action=subtab][data-sub=progress]").click();
      const chartCount = document.querySelectorAll("app-line-chart svg.chart-svg").length;
      return { isStandalone, title, chartCount };
    })()`);

    console.log('E2E [sisifo-treino-offline.html via file://]:', JSON.stringify(res));
    if (!res.isStandalone || res.title !== 'Sísifo Treino' || res.chartCount !== 2) {
      throw new Error(`Falha no E2E offline file://: ${JSON.stringify(res)}`);
    }
  });
}

async function main() {
  if (!fs.existsSync(DIST)) {
    throw new Error('Pasta dist/ não encontrada. Execute `npm run build` antes de `npm run test:e2e`.');
  }
  await testDistPWA();
  await testOfflineStandaloneFile();
  console.log('Todos os testes E2E (PWA dist/ + arquivo único offline via file://) passaram!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
