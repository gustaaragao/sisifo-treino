import { esc, toDateInputValue } from '../utils/format.js';

const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

const WEEKDAY_HEADERS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

/**
 * Web Component <app-month-calendar>
 * Calendário mensal interativo (estilo Hevy/FitNotes) destacando dias treinados
 * e permitindo filtrar sessões ao tocar em qualquer dia.
 */
export class MonthCalendarElement extends HTMLElement {
  constructor() {
    super();
    this._config = null;
    this._boundClick = (e) => {
      if (!this._config) return;
      const shiftBtn = e.target.closest('[data-cal-shift]');
      if (shiftBtn && typeof this._config.onShiftMonth === 'function') {
        this._config.onShiftMonth(Number(shiftBtn.dataset.calShift));
        return;
      }
      const dayBtn = e.target.closest('[data-cal-date]');
      if (dayBtn && typeof this._config.onSelectDate === 'function') {
        this._config.onSelectDate(dayBtn.dataset.calDate);
      }
    };
  }

  connectedCallback() {
    this.addEventListener('click', this._boundClick);
  }

  disconnectedCallback() {
    this.removeEventListener('click', this._boundClick);
  }

  set config(cfg) {
    this._config = cfg || {};
    this.render();
  }

  render() {
    const {
      sessions = [],
      monthOffset = 0,
      selectedDate = ''
    } = this._config || {};

    const now = new Date();
    const viewDate = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const todayKey = toDateInputValue(now.toISOString());

    const countsByDate = new Map();
    for (const s of sessions) {
      const dt = s.finishedAt || s.startedAt;
      if (!dt) continue;
      const key = toDateInputValue(dt);
      countsByDate.set(key, (countsByDate.get(key) || 0) + 1);
    }

    const firstDayOfWeek = viewDate.getDay(); // 0=Dom..6=Sab
    const leadingBlanks = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1;
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells = [];
    for (let i = 0; i < leadingBlanks; i++) {
      cells.push('<div class="cal-cell cal-blank" aria-hidden="true"></div>');
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const count = countsByDate.get(dateKey) || 0;
      const isToday = dateKey === todayKey;
      const isSelected = dateKey === selectedDate;
      const classes = [
        'cal-cell',
        'cal-day',
        count > 0 ? 'has-session' : '',
        isToday ? 'is-today' : '',
        isSelected ? 'is-selected' : ''
      ].filter(Boolean).join(' ');

      cells.push(`
        <button type="button"
                class="${classes}"
                data-cal-date="${esc(dateKey)}"
                aria-label="${day} de ${esc(MONTH_NAMES[month])}${count > 0 ? `, ${count} treino(s)` : ''}"
                aria-pressed="${isSelected ? 'true' : 'false'}">
          <span class="tabular">${day}</span>
          ${count > 0 ? `<span class="cal-dot" aria-hidden="true"></span>` : ''}
        </button>
      `);
    }

    this.innerHTML = `
      <div class="month-calendar">
        <div class="month-calendar-head">
          <button type="button" class="btn-icon" data-cal-shift="-1" aria-label="Mês anterior">←</button>
          <div class="month-calendar-title">${esc(MONTH_NAMES[month])} ${year}</div>
          <button type="button" class="btn-icon" data-cal-shift="1" ${monthOffset >= 0 ? 'disabled' : ''} aria-label="Próximo mês">→</button>
        </div>
        <div class="month-calendar-weekdays">
          ${WEEKDAY_HEADERS.map((d) => `<span>${d}</span>`).join('')}
        </div>
        <div class="month-calendar-grid">
          ${cells.join('')}
        </div>
      </div>
    `;
  }
}

customElements.define('app-month-calendar', MonthCalendarElement);
