// Keyboard and mouse. Held direction is polled each frame so gliding
// turns corners the moment a cell centre is reached; a click asks the
// keeper to walk the shortest road to that cell.

const KEY_DIR = {
  ArrowUp: 0, KeyW: 0,
  ArrowRight: 1, KeyD: 1,
  ArrowDown: 2, KeyS: 2,
  ArrowLeft: 3, KeyA: 3,
};

export function createInput(canvas, handlers) {
  const held = [];
  window.addEventListener('keydown', (e) => {
    if (e.code in KEY_DIR) {
      e.preventDefault();
      const d = KEY_DIR[e.code];
      if (!held.includes(d)) held.push(d);
      handlers.onAnyKey?.();
      return;
    }
    if (['Space', 'Enter'].includes(e.code)) e.preventDefault();
    handlers.onKey?.(e.code);
  });
  window.addEventListener('keyup', (e) => {
    if (e.code in KEY_DIR) {
      const d = KEY_DIR[e.code];
      const i = held.indexOf(d);
      if (i >= 0) held.splice(i, 1);
    }
  });
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    handlers.onClick?.(x, y);
  });
  return {
    // The most recently pressed direction wins, so a quick tap turns you.
    heldDir: () => (held.length ? held[held.length - 1] : -1),
  };
}
