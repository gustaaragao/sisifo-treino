import { esc, formatNumber } from '../utils/format.js';

/**
 * Web Component <app-line-chart>
 * Gráfico de linha em SVG puro (zero bibliotecas externas) com tooltip interativo,
 * destaque de ponto selecionado, linha guia vertical e variação percentual no período.
 */
export class LineChartElement extends HTMLElement {
  constructor() {
    super();
    this._boundClick = (e) => {
      const pt = e.target.closest('.chart-point');
      if (!pt) return;
      const tipEl = this.querySelector('.chart-tooltip');
      if (tipEl) tipEl.textContent = pt.dataset.tip;
      this.querySelectorAll('.chart-point').forEach((el) => {
        el.classList.toggle('is-active', el === pt);
      });
      const guide = this.querySelector('.chart-guide-line');
      if (guide && pt.dataset.cx) {
        guide.setAttribute('x1', pt.dataset.cx);
        guide.setAttribute('x2', pt.dataset.cx);
        guide.setAttribute('opacity', '0.6');
      }
    };
  }

  connectedCallback() {
    this.addEventListener('click', this._boundClick);
  }

  disconnectedCallback() {
    this.removeEventListener('click', this._boundClick);
  }

  set config({ title = '', points = [], color = '#d4d4d8', unit = 'kg', chartId = 'chart' }) {
    let deltaBadge = '';
    if (points.length >= 2) {
      const first = Number(points[0].value) || 0;
      const last = Number(points[points.length - 1].value) || 0;
      if (first > 0) {
        const pct = Math.round(((last - first) / first) * 1000) / 10;
        const sign = pct > 0 ? '+' : '';
        deltaBadge = `<span class="badge ${pct > 0 ? 'badge-primary' : ''} tabular" style="padding:2px 8px;font-size:0.72rem;">${sign}${formatNumber(pct, 1)}%</span>`;
      }
    }

    this.innerHTML = `
      <section class="chart-card">
        <div class="chart-header">
          <div class="chart-header-title-group">
            <h2 class="chart-title">${esc(title)}</h2>
            ${deltaBadge}
          </div>
          <div class="chart-tooltip tabular">Toque nos pontos</div>
        </div>
        ${this.buildSVG(points, { color, unit, id: chartId })}
      </section>
    `;
  }

  buildSVG(points, { color, unit, id }) {
    const W = 460;
    const H = 205;
    const padL = 52;
    const padR = 24;
    const padT = 18;
    const padB = 36;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;

    if (!points.length) {
      return '<div class="text-muted text-sm" style="padding:18px 0;text-align:center;">Sem dados suficientes ainda.</div>';
    }

    const safeColor = esc(color || '#d4d4d8');
    const values = points.map((p) => Number(p.value) || 0);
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
      const val = Number(p.value) || 0;
      const x = points.length === 1
        ? padL + innerW / 2
        : padL + (idx / (points.length - 1)) * innerW;
      const y = padT + innerH - ((val - minV) / (maxV - minV)) * innerH;
      return { ...p, value: val, x, y };
    });

    const gridLines = [0, 0.5, 1].map((ratio) => {
      const y = padT + innerH - ratio * innerH;
      const val = minV + ratio * (maxV - minV);
      const label = val >= 1000
        ? `${(val / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}k`
        : formatNumber(val, val < 10 ? 1 : 0);
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#2c2c31" stroke-dasharray="4 4" stroke-width="1" />
        <text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#a1a1aa" font-size="13">${esc(label)}</text>
      `;
    }).join('');

    let pathHtml = '';
    if (coords.length > 1) {
      const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
      const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`;
      pathHtml = `
        <path d="${areaPath}" fill="url(#grad-${esc(id)})" />
        <path d="${linePath}" fill="none" stroke="${safeColor}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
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
      let anchor = 'middle';
      if (coords.length > 1 && idx === 0) anchor = 'start';
      else if (coords.length > 1 && idx === coords.length - 1) anchor = 'end';
      return `<text x="${c.x.toFixed(1)}" y="${H - 10}" text-anchor="${anchor}" fill="#a1a1aa" font-size="13">${esc(c.label)}</text>`;
    }).join('');

    const circles = coords.map((c) => `
      <g class="chart-point ${c.isPR ? 'is-pr' : ''}" data-cx="${c.x.toFixed(1)}" data-tip="${esc(`${c.fullDate}: ${formatNumber(c.value, 1)} ${unit}${c.isPR ? ' (PR)' : ''}`)}" style="cursor:pointer;">
        <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="16" fill="transparent" />
        <circle class="chart-dot-halo" cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="9" fill="none" stroke="${safeColor}" stroke-width="1.5" opacity="0" />
        <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${c.isPR ? '6' : '5'}" fill="${c.isPR ? safeColor : '#0a0a0b'}" stroke="${safeColor}" stroke-width="3" />
      </g>
    `).join('');

    return `
      <svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de evolução">
        <defs>
          <linearGradient id="grad-${esc(id)}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${safeColor}" stop-opacity="0.32" />
            <stop offset="100%" stop-color="${safeColor}" stop-opacity="0.01" />
          </linearGradient>
        </defs>
        ${gridLines}
        <line class="chart-guide-line" x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + innerH}" stroke="#71717a" stroke-dasharray="3 3" stroke-width="1.2" opacity="0" />
        ${pathHtml}
        ${xLabels}
        ${circles}
      </svg>
    `;
  }
}

customElements.define('app-line-chart', LineChartElement);
