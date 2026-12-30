import { esc } from '../utils/format.js';

/**
 * Web Component <app-modal>
 * Bottom sheet no mobile e modal centralizado no desktop, com fechamento por backdrop e Escape.
 */
export class ModalDialogElement extends HTMLElement {
  constructor() {
    super();
    this.onConfirmCallback = null;
    this.handleKeyDown = this.handleKeyDown.bind(this);
  }

  connectedCallback() {
    this.innerHTML = `
      <div class="modal-backdrop" role="dialog" aria-modal="true" aria-hidden="true">
        <div class="modal-sheet"></div>
      </div>
    `;

    this.backdrop = this.querySelector('.modal-backdrop');
    this.sheet = this.querySelector('.modal-sheet');

    this.backdrop.addEventListener('click', (e) => {
      if (e.target === this.backdrop) this.close();
      const btn = e.target.closest('[data-modal-action]');
      if (!btn) return;
      if (btn.dataset.modalAction === 'close') this.close();
      else if (btn.dataset.modalAction === 'confirm') {
        const fn = this.onConfirmCallback;
        this.close();
        if (typeof fn === 'function') fn();
      }
    });
  }

  handleKeyDown(e) {
    if (e.key === 'Escape') this.close();
  }

  open(html, { onMount } = {}) {
    this.onConfirmCallback = null;
    // Recria o elemento .modal-sheet a cada abertura para evitar vazamento de listeners anexados ao sheet
    const freshSheet = document.createElement('div');
    freshSheet.className = 'modal-sheet';
    freshSheet.innerHTML = html;
    if (this.sheet && this.sheet.parentNode === this.backdrop) {
      this.backdrop.replaceChild(freshSheet, this.sheet);
    } else {
      this.backdrop.appendChild(freshSheet);
    }
    this.sheet = freshSheet;
    this.backdrop.classList.add('open');
    this.backdrop.setAttribute('aria-hidden', 'false');
    document.addEventListener('keydown', this.handleKeyDown);
    if (typeof onMount === 'function') onMount(this.sheet);
  }

  close() {
    this.backdrop.classList.remove('open');
    this.backdrop.setAttribute('aria-hidden', 'true');
    this.onConfirmCallback = null;
    document.removeEventListener('keydown', this.handleKeyDown);
  }

  confirm({ title, message, isHtml = false, confirmText = 'Confirmar', danger = false, onConfirm }) {
    this.open(`
      <div class="modal-header">
        <h2 class="modal-title">${esc(title)}</h2>
        <button type="button" class="btn-icon" data-modal-action="close" aria-label="Fechar">✕</button>
      </div>
      <div class="mb-3">${isHtml ? message : `<p class="text-muted" style="margin:0;">${esc(message)}</p>`}</div>
      <div class="btn-row">
        <button type="button" class="btn btn-secondary" data-modal-action="close">Cancelar</button>
        <button type="button" class="btn ${danger ? 'btn-danger-solid' : 'btn-primary'}" data-modal-action="confirm">${esc(confirmText)}</button>
      </div>
    `);
    this.onConfirmCallback = onConfirm;
  }
}

customElements.define('app-modal', ModalDialogElement);

export function getModal() {
  return document.querySelector('app-modal');
}
