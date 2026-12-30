import { esc, formatNumber } from '../utils/format.js';
import { getMuscleLabel } from '../utils/catalog-query.js';

const FULL_BODY_REGIONS = ['chest', 'shoulders', 'lats', 'quadriceps', 'glutes', 'abdominals'];
const CARDIO_REGIONS = ['quadriceps', 'hamstrings', 'glutes', 'calves'];

/**
 * Web Component <app-muscle-map>
 * Renderiza mapa anatômico frontal e posterior em SVG inline em dois modos:
 * 1) `muscles` (primário/secundário) para detalhes de exercício
 * 2) `heatmap` (intensidade por volume de séries, interativo ao clique)
 */
export class MuscleMapElement extends HTMLElement {
  constructor() {
    super();
    this._primary = '';
    this._secondary = [];
    this._heatmap = null;
    this._selectedMuscle = '';
    this._onSelect = null;
    this._unitLabel = 'séries';
    this._boundClick = (e) => {
      if (!this._heatmap || typeof this._onSelect !== 'function') return;
      const target = e.target.closest('[data-muscle]');
      if (!target) return;
      const muscleId = target.dataset.muscle;
      if (muscleId) this._onSelect(muscleId);
    };
  }

  connectedCallback() {
    if (!this._heatmap && !this._primary && this.getAttribute('primary')) {
      this._primary = this.getAttribute('primary') || '';
    }
    if (!this._heatmap && !this._secondary.length && this.getAttribute('secondary')) {
      this._secondary = (this.getAttribute('secondary') || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }
    this.addEventListener('click', this._boundClick);
    this.render();
  }

  disconnectedCallback() {
    this.removeEventListener('click', this._boundClick);
  }

  set muscles({ primary = '', secondary = [] } = {}) {
    this._heatmap = null;
    this._onSelect = null;
    this._selectedMuscle = '';
    this._primary = primary || '';
    this._secondary = Array.isArray(secondary) ? secondary.filter(Boolean) : [];
    this.render();
  }

  set heatmap({ scores = {}, selectedMuscle = '', onSelect = null, unitLabel = 'séries' } = {}) {
    this._primary = '';
    this._secondary = [];
    this._heatmap = scores || {};
    this._selectedMuscle = selectedMuscle || '';
    this._onSelect = typeof onSelect === 'function' ? onSelect : null;
    this._unitLabel = unitLabel || 'séries';
    this.render();
  }

  getRegionClass(muscleId) {
    if (this._heatmap) {
      const score = Number(this._heatmap[muscleId]) || 0;
      const maxVal = Math.max(1, ...Object.values(this._heatmap).map((v) => Number(v) || 0));
      let tier = 0;
      if (score > 0) {
        const ratio = score / maxVal;
        if (ratio >= 0.78) tier = 4;
        else if (ratio >= 0.5) tier = 3;
        else if (ratio >= 0.25) tier = 2;
        else tier = 1;
      }
      const interactive = this._onSelect ? ' mm-clickable' : '';
      const selected = this._selectedMuscle === muscleId ? ' mm-selected' : '';
      return `mm-region mm-heat-${tier}${interactive}${selected}`;
    }

    if (!this._primary && !this._secondary.length) return 'mm-region';
    if (this._primary === muscleId) return 'mm-region mm-primary';
    if (this._primary === 'full_body' && FULL_BODY_REGIONS.includes(muscleId)) {
      return 'mm-region mm-primary';
    }
    if (this._primary === 'cardio' && CARDIO_REGIONS.includes(muscleId)) {
      return 'mm-region mm-secondary';
    }
    if (this._secondary.includes(muscleId)) return 'mm-region mm-secondary';
    return 'mm-region';
  }

  render() {
    const isHeatmap = Boolean(this._heatmap);
    const primary = this._primary;
    const secondary = this._secondary.filter((m) => m !== primary);
    const rc = (id) => this.getRegionClass(id);
    const isCardio = !isHeatmap && (primary === 'cardio' || secondary.includes('cardio'));

    const primaryLabel = getMuscleLabel(primary);
    const secondaryLabels = secondary.map(getMuscleLabel).filter(Boolean);
    const ariaSummary = isHeatmap
      ? 'Mapa de calor muscular por volume de treino'
      : ([
          primaryLabel ? `Músculo primário: ${primaryLabel}` : '',
          secondaryLabels.length ? `Secundários: ${secondaryLabels.join(', ')}` : ''
        ].filter(Boolean).join('. ') || 'Mapa muscular');

    const legendHtml = isHeatmap
      ? `
        <div class="muscle-map-legend">
          <span class="mm-legend-item"><span class="mm-dot mm-dot-heat-0"></span>0</span>
          <span class="mm-legend-item"><span class="mm-dot mm-dot-heat-1"></span>Baixo</span>
          <span class="mm-legend-item"><span class="mm-dot mm-dot-heat-2"></span>Médio</span>
          <span class="mm-legend-item"><span class="mm-dot mm-dot-heat-3"></span>Alto</span>
          <span class="mm-legend-item"><span class="mm-dot mm-dot-heat-4"></span>Pico</span>
          ${this._selectedMuscle ? `<span class="mm-legend-item"><strong>${esc(getMuscleLabel(this._selectedMuscle))}:</strong> ${formatNumber(this._heatmap[this._selectedMuscle] || 0, 1)} ${esc(this._unitLabel)}</span>` : ''}
        </div>
      `
      : `
        <div class="muscle-map-legend">
          ${primaryLabel ? `<span class="mm-legend-item"><span class="mm-dot mm-dot-primary"></span><strong>Primário:</strong> ${esc(primaryLabel)}</span>` : ''}
          ${secondaryLabels.length ? `<span class="mm-legend-item"><span class="mm-dot mm-dot-secondary"></span><strong>Secundários:</strong> ${esc(secondaryLabels.join(', '))}</span>` : ''}
        </div>
      `;

    this.innerHTML = `
      <div class="muscle-map-wrap" role="img" aria-label="${esc(ariaSummary)}">
        <svg class="muscle-map-svg" viewBox="0 0 280 232" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <!-- ===== VISTA FRONTAL ===== -->
          <g transform="translate(0, 6)">
            <text x="68" y="10" text-anchor="middle" class="mm-view-label">FRENTE</text>
            <ellipse cx="68" cy="30" rx="10" ry="12" class="mm-body-base" />
            <rect x="63" y="40" width="10" height="8" rx="3" class="mm-body-base" />
            <path d="M46 52 L90 52 L85 110 L51 110 Z" class="mm-body-base" />
            <path d="M56 46 L63 45 L63 53 L47 54 Z M80 46 L73 45 L73 53 L89 54 Z" class="${rc('traps')}" data-muscle="traps" />
            <ellipse cx="44" cy="60" rx="8" ry="10" class="${rc('shoulders')}" data-muscle="shoulders" />
            <ellipse cx="92" cy="60" rx="8" ry="10" class="${rc('shoulders')}" data-muscle="shoulders" />
            <path d="M50 55 Q58 53 67 56 L67 74 Q57 76 49 69 Z" class="${rc('chest')}" data-muscle="chest" />
            <path d="M86 55 Q78 53 69 56 L69 74 Q79 76 87 69 Z" class="${rc('chest')}" data-muscle="chest" />
            ${isCardio ? '<path d="M72 60 c-2-3-6-1-6 2 0 3 6 7 6 7s6-4 6-7c0-3-4-5-6-2z" class="mm-heart" />' : ''}
            <ellipse cx="40" cy="80" rx="5.5" ry="13" transform="rotate(8 40 80)" class="${rc('biceps')}" data-muscle="biceps" />
            <ellipse cx="96" cy="80" rx="5.5" ry="13" transform="rotate(-8 96 80)" class="${rc('biceps')}" data-muscle="biceps" />
            <ellipse cx="35" cy="105" rx="4.5" ry="14" transform="rotate(8 35 105)" class="${rc('forearms')}" data-muscle="forearms" />
            <ellipse cx="101" cy="105" rx="4.5" ry="14" transform="rotate(-8 101 105)" class="${rc('forearms')}" data-muscle="forearms" />
            <circle cx="32" cy="122" r="4" class="mm-body-base" />
            <circle cx="104" cy="122" r="4" class="mm-body-base" />
            <rect x="59" y="76" width="18" height="33" rx="5" class="${rc('abdominals')}" data-muscle="abdominals" />
            <path d="M51 74 L58 76 L58 107 L52 104 Z M85 74 L78 76 L78 107 L84 104 Z" class="${rc('abdominals')}" data-muscle="abdominals" />
            <path d="M49 109 L55 111 L53 128 L47 124 Z M87 109 L81 111 L83 128 L89 124 Z" class="${rc('abductors')}" data-muscle="abductors" />
            <path d="M62 114 L67 114 L65 148 L59 144 Z M74 114 L69 114 L71 148 L77 144 Z" class="${rc('adductors')}" data-muscle="adductors" />
            <path d="M51 114 L61 114 L60 162 L49 160 Z" class="${rc('quadriceps')}" data-muscle="quadriceps" />
            <path d="M85 114 L75 114 L76 162 L87 160 Z" class="${rc('quadriceps')}" data-muscle="quadriceps" />
            <ellipse cx="55" cy="166" rx="5.5" ry="5" class="mm-body-base" />
            <ellipse cx="81" cy="166" rx="5.5" ry="5" class="mm-body-base" />
            <path d="M50 172 L60 172 L58 206 L51 206 Z" class="${rc('calves')}" data-muscle="calves" />
            <path d="M86 172 L76 172 L78 206 L85 206 Z" class="${rc('calves')}" data-muscle="calves" />
            <ellipse cx="53" cy="213" rx="7" ry="4" class="mm-body-base" />
            <ellipse cx="83" cy="213" rx="7" ry="4" class="mm-body-base" />
          </g>

          <line x1="140" y1="18" x2="140" y2="218" class="mm-divider" />

          <!-- ===== VISTA POSTERIOR ===== -->
          <g transform="translate(144, 6)">
            <text x="68" y="10" text-anchor="middle" class="mm-view-label">COSTAS</text>
            <ellipse cx="68" cy="30" rx="10" ry="12" class="mm-body-base" />
            <rect x="63" y="40" width="10" height="8" rx="3" class="mm-body-base" />
            <path d="M46 52 L90 52 L85 110 L51 110 Z" class="mm-body-base" />
            <path d="M62 45 L74 45 L83 56 L68 72 L53 56 Z" class="${rc('traps')}" data-muscle="traps" />
            <ellipse cx="44" cy="60" rx="8" ry="10" class="${rc('shoulders')}" data-muscle="shoulders" />
            <ellipse cx="92" cy="60" rx="8" ry="10" class="${rc('shoulders')}" data-muscle="shoulders" />
            <path d="M55 60 L68 72 L81 60 L78 78 L58 78 Z" class="${rc('upper_back')}" data-muscle="upper_back" />
            <path d="M49 66 L58 72 L59 95 L52 93 Z" class="${rc('lats')}" data-muscle="lats" />
            <path d="M87 66 L78 72 L77 95 L84 93 Z" class="${rc('lats')}" data-muscle="lats" />
            <path d="M60 80 L76 80 L79 104 L57 104 Z" class="${rc('lower_back')}" data-muscle="lower_back" />
            <ellipse cx="40" cy="80" rx="5.5" ry="13" transform="rotate(8 40 80)" class="${rc('triceps')}" data-muscle="triceps" />
            <ellipse cx="96" cy="80" rx="5.5" ry="13" transform="rotate(-8 96 80)" class="${rc('triceps')}" data-muscle="triceps" />
            <ellipse cx="35" cy="105" rx="4.5" ry="14" transform="rotate(8 35 105)" class="${rc('forearms')}" data-muscle="forearms" />
            <ellipse cx="101" cy="105" rx="4.5" ry="14" transform="rotate(-8 101 105)" class="${rc('forearms')}" data-muscle="forearms" />
            <circle cx="32" cy="122" r="4" class="mm-body-base" />
            <circle cx="104" cy="122" r="4" class="mm-body-base" />
            <path d="M49 106 L55 107 L52 121 L47 118 Z M87 106 L81 107 L84 121 L89 118 Z" class="${rc('abductors')}" data-muscle="abductors" />
            <path d="M53 106 Q60 104 67 108 L67 128 Q57 132 51 122 Z" class="${rc('glutes')}" data-muscle="glutes" />
            <path d="M83 106 Q76 104 69 108 L69 128 Q79 132 85 122 Z" class="${rc('glutes')}" data-muscle="glutes" />
            <path d="M51 127 L64 130 L61 163 L50 161 Z" class="${rc('hamstrings')}" data-muscle="hamstrings" />
            <path d="M85 127 L72 130 L75 163 L86 161 Z" class="${rc('hamstrings')}" data-muscle="hamstrings" />
            <ellipse cx="55" cy="166" rx="5.5" ry="4" class="mm-body-base" />
            <ellipse cx="81" cy="166" rx="5.5" ry="4" class="mm-body-base" />
            <path d="M49 171 Q55 169 61 171 Q62 186 58 206 L51 206 Q48 186 49 171 Z" class="${rc('calves')}" data-muscle="calves" />
            <path d="M87 171 Q81 169 75 171 Q74 186 78 206 L85 206 Q88 186 87 171 Z" class="${rc('calves')}" data-muscle="calves" />
            <ellipse cx="53" cy="213" rx="7" ry="4" class="mm-body-base" />
            <ellipse cx="83" cy="213" rx="7" ry="4" class="mm-body-base" />
          </g>
        </svg>

        ${legendHtml}
      </div>
    `;
  }
}

customElements.define('app-muscle-map', MuscleMapElement);
