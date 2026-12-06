import { DAY_NAMES_SHORT, WEEK_ORDER } from '../core/constants.js';

/**
 * Web Component <app-week-strip>
 * Renderiza a faixa de 7 dias da semana (Seg -> Dom) com status feito / planejado / hoje.
 */
export class WeekStripElement extends HTMLElement {
  set data({ plannedDays = new Set(), doneDays = new Set(), highlightToday = false }) {
    const todayDay = new Date().getDay();
    this.innerHTML = `
      <div class="week-strip">
        ${WEEK_ORDER.map((dayIdx) => {
          const isDone = doneDays.has(dayIdx);
          const isPlanned = plannedDays.has(dayIdx);
          const isToday = highlightToday && dayIdx === todayDay;
          return `
            <div class="week-day-box ${isDone ? 'done' : ''} ${isPlanned ? 'planned' : ''} ${isToday ? 'today' : ''}">
              <span>${DAY_NAMES_SHORT[dayIdx]}</span>
              <span class="week-day-dot" aria-hidden="true"></span>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }
}

customElements.define('app-week-strip', WeekStripElement);
