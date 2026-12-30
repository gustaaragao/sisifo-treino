import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ASSETS = path.join(ROOT, 'assets');

function findChromeBinary() {
  for (const bin of ['google-chrome', 'chromium', 'chromium-browser']) {
    try {
      const found = execSync(`which ${bin}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
      if (found) return found;
    } catch {}
  }
  return null;
}

function buildMaskableSvg(rawSvg) {
  // Remove o retângulo com borda arredondada externa e centraliza a arte dentro da safe-zone de 80%
  const inner = rawSvg
    .replace(/^[\s\S]*?<svg[^>]*>/i, '')
    .replace(/<\/svg>\s*$/i, '')
    .replace(/<rect width="512" height="512"[^>]*\/>/, '')
    .replace(/<rect x="20" y="20"[^>]*\/>/, '');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#09090b"/>
  <g transform="translate(51.2 51.2) scale(0.8)">
    <rect x="16" y="16" width="480" height="480" rx="88" fill="#141416"/>
    ${inner}
  </g>
</svg>`;
}

async function renderSvgToPngs(jobs) {
  const chromeBin = findChromeBinary();
  if (!chromeBin) {
    throw new Error('Google Chrome/Chromium não encontrado para rasterizar ícones PNG.');
  }

  const userDataDir = `/tmp/sisifo-icons-${Date.now()}`;
  const chrome = spawn(
    chromeBin,
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--remote-debugging-port=0',
      `--user-data-dir=${userDataDir}`,
      'about:blank'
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
    await new Promise((r) => setTimeout(r, 500));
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
    ws.onmessage = (ev) => {
      const data = JSON.parse(ev.data);
      if (data.id && pending.has(data.id)) {
        const { resolve, reject } = pending.get(data.id);
        pending.delete(data.id);
        if (data.error) reject(new Error(data.error.message));
        else resolve(data.result);
      }
    };

    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const id = msgId++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });

    await send('Runtime.enable');

    for (const job of jobs) {
      const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(job.svg)}`;
      const res = await send('Runtime.evaluate', {
        awaitPromise: true,
        returnByValue: true,
        expression: `new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => {
            const c = document.createElement('canvas');
            c.width = ${job.size};
            c.height = ${job.size};
            const ctx = c.getContext('2d');
            ctx.drawImage(img, 0, 0, ${job.size}, ${job.size});
            resolve(c.toDataURL('image/png'));
          };
          img.onerror = () => reject(new Error('Falha ao carregar SVG'));
          img.src = ${JSON.stringify(dataUrl)};
        })`
      });
      if (res.exceptionDetails) {
        throw new Error(`Erro ao rasterizar ${job.out}: ${JSON.stringify(res.exceptionDetails)}`);
      }
      const b64 = res.result.value.replace(/^data:image\/png;base64,/, '');
      fs.writeFileSync(job.out, Buffer.from(b64, 'base64'));
      const kb = (fs.statSync(job.out).size / 1024).toFixed(1);
      console.log(`Ícone gerado: ${path.relative(ROOT, job.out)} (${job.size}x${job.size}, ${kb} KB)`);
    }

    ws.close();
  } finally {
    chrome.kill('SIGKILL');
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
}

const rawSvg = fs.readFileSync(path.join(ASSETS, 'icon.svg'), 'utf8');
const maskableSvg = buildMaskableSvg(rawSvg);

await renderSvgToPngs([
  { size: 192, svg: rawSvg, out: path.join(ASSETS, 'icon-192.png') },
  { size: 512, svg: rawSvg, out: path.join(ASSETS, 'icon-512.png') },
  { size: 512, svg: maskableSvg, out: path.join(ASSETS, 'icon-maskable-512.png') }
]);
