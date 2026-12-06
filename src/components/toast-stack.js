import { esc } from '../utils/format.js';

/**
 * Web Component <app-toast-stack>
 * Exibe notificações discretas de feedback visual ao salvar/excluir/alertar.
 */
export class ToastStackElement extends HTMLElement {
  connectedCallback() {
    this.className = 'toast-container';
    this.setAttribute('aria-live', 'polite');
  }

  push(message, isError = false) {
    const el = document.createElement('div');
    el.className = `toast ${isError ? 'error' : ''}`;
    el.innerHTML = `<span>${isError ? '⚠️' : '✓'}</span><span>${esc(message)}</span>`;
    this.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 2600);
  }
}

customElements.define('app-toast-stack', ToastStackElement);

export function showToast(message, isError = false) {
  const stack = document.querySelector('app-toast-stack');
  if (stack) stack.push(message, isError);
}
