/**
 * Inicialização PWA:
 * - Gera PNG via canvas para apple-touch-icon (iOS prefere PNG a SVG)
 * - Registra Service Worker real (`./sw.js`) para cache 100% offline
 */
export function initPWA() {
  generateAppleTouchIcon();

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        // Falha silenciosa em ambientes onde SW não é permitido
      });
    });
  }
}

function generateAppleTouchIcon() {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 180;
    canvas.height = 180;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, 180, 180);
    ctx.fillStyle = '#131822';
    ctx.fillRect(10, 10, 160, 160);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, 160, 160);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(32, 62, 16, 56);
    ctx.fillRect(52, 48, 18, 84);
    ctx.fillRect(70, 82, 40, 16);
    ctx.fillRect(110, 48, 18, 84);
    ctx.fillRect(132, 62, 16, 56);

    const appleLink = document.getElementById('apple-touch-icon-link');
    if (appleLink) appleLink.href = canvas.toDataURL('image/png');
  } catch {}
}
