import { esc, formatNumber } from '../utils/format.js';

/**
 * Web Component <app-line-chart>
 * Gráfico de linha em SVG puro (zero bibliotecas externas) com tooltip interativo por ponto.
 */
export class LineChartElement extends HTMLElement {
  connectedCallback() {
    this.addEventListener('click', (e) => {
      const pt = e.target.closest('.chart-point');
      if (!pt) return;
      const tipEl = this.querySelector('.chart-tooltip');
      if (tipEl) tipEl.textContent = pt.dataset.tip;
    });
  }

  set config({ title = '', points = [], color = '#d4d4d8', unit = 'kg', chartId = 'chart' }) {
    this.innerHTML = `
      <section class="chart-card">
        <div class="chart-header">
          <h2 class="chart-title">${esc(title)}</h2>
          <div class="chart-tooltip tabular">Toque nos pontos</div>
        </div>
        ${this.buildSVG(points, { color, unit, id: chartId })}
      </section>
    `;
  }

  buildSVG(points, { color, unit, id }) {
    const W = 540;
    const H = 200;
    const padL = 48;
    const padR = 18;
    const padT = 18;
    const padB = 34;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;

    if (!points.length) {
      return '<div class="text-muted text-sm" style="padding:18px 0;text-align:center;">Sem dados suficientes ainda.</div>';
    }

    const values = points.map((p) => p.value);
    let minV = Math.min(...values);
    let maxV = Math.max(...values);

    if (minV === maxV) {
      minV = Math.max(0, minV - (minV === 0 ? 1 : Math.max(2, minV * 0.15)));
      maxV = maxV + (maxV === 0 ? 10 : Math.max(2, maxV * 0.15));
    } else {
      const span = maxV - minV;
      minV = Math.max(0, minV - span * 0.12);
      maxV = maxV + span * 0.12;
    }

    const coords = points.map((p, idx) => {
      const x = points.length === 1
        ? padL + innerW / 2
        : padL + (idx / (points.length - 1)) * innerW;
      const y = padT + innerH - ((p.value - minV) / (maxV - minV)) * innerH;
      return { ...p, x, y };
    });

    const gridLines = [0, 0.5, 1].map((ratio) => {
      const y = padT + innerH - ratio * innerH;
      const val = minV + ratio * (maxV - minV);
      const label = val >= 1000
        ? `${(val / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}k`
        : formatNumber(val, val < 10 ? 1 : 0);
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#2c2c31" stroke-dasharray="4 4" stroke-width="1" />
        <text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#a1a1aa" font-size="11">${esc(label)}</text>
      `;
    }).join('');

    let pathHtml = '';
    if (coords.length > 1) {
      const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
      const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`;
      pathHtml = `
        <path d="${areaPath}" fill="url(#grad-${esc(id)})" />
        <path d="${linePath}" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
      `;
    }

    const xLabelIndices = new Set([0, coords.length - 1]);
    if (coords.length > 2) xLabelIndices.add(Math.floor((coords.length - 1) / 2));
    if (coords.length > 4) {
      xLabelIndices.add(Math.floor((coords.length - 1) * 0.25));
      xLabelIndices.add(Math.floor((coords.length - 1) * 0.75));
    }

    const xLabels = coords.map((c, idx) => {
      if (!xLabelIndices.has(idx)) return '';
      return `<text x="${c.x.toFixed(1)}" y="${H - 8}" text-anchor="middle" fill="#a1a1aa" font-size="11">${esc(c.label)}</text>`;
    }).join('');

    const circles = coords.map((c) => `
      <g class="chart-point" data-tip="${esc(`${c.fullDate}: ${formatNumber(c.value, 1)} ${unit}`)}" style="cursor:pointer;">
        <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="16" fill="transparent" />
        <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="5" fill="#0a0a0b" stroke="${color}" stroke-width="3" />
      </g>
    `).join('');

    return `
      <svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de evolução">
        <defs>
          <linearGradient id="grad-${esc(id)}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${color}" stop-opacity="0.32" />
            <stop offset="100%" stop-color="${color}" stop-opacity="0.01" />
          </linearGradient>
        </defs>
        ${gridLines}
        ${pathHtml}
        ${xLabels}
        ${circles}
      </svg>
    `;
  }
}

customElements.define('app-line-chart', LineChartElement);
