// Input translation: raw mouse and keyboard events become game intents.
// main.js supplies the handlers; this module only knows geometry and keys.

import { COLS, LAYOUT, ROWS, clamp } from './config.js';

// Convert a mouse event on the canvas to stage coordinates, accounting
// for CSS scaling when the window is smaller than 1280x720.
export function stagePoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (LAYOUT.width / rect.width),
    y: (event.clientY - rect.top) * (LAYOUT.height / rect.height),
  };
}

export function tileAtPoint(point) {
  const x = Math.floor((point.x - LAYOUT.boardX) / LAYOUT.tile);
  const y = Math.floor((point.y - LAYOUT.boardY) / LAYOUT.tile);
  if (x < 0 || x >= COLS || y < 0 || y >= ROWS) return null;
  return { x, y };
}

export function buttonAt(buttons, point) {
  return buttons.find((b) =>
    point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h) || null;
}

const CURSOR_KEYS = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
  a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1],
};

export function attachInput(canvas, handlers) {
  canvas.addEventListener('mousemove', (event) => {
    handlers.onHover(stagePoint(canvas, event));
  });
  canvas.addEventListener('click', (event) => {
    handlers.onClick(stagePoint(canvas, event));
  });
  window.addEventListener('keydown', (event) => {
    const key = event.key;
    if (CURSOR_KEYS[key]) {
      event.preventDefault();
      const [dx, dy] = CURSOR_KEYS[key];
      handlers.onCursor(dx, dy);
      return;
    }
    switch (key) {
      case 'Enter':
        event.preventDefault();
        handlers.onConfirm();
        break;
      case ' ':
        event.preventDefault();
        handlers.onEndTurn();
        break;
      case 'Tab':
        event.preventDefault();
        handlers.onCycle();
        break;
      case 'Escape':
        handlers.onCancel();
        break;
      case '1': handlers.onAction('attack'); break;
      case '2': handlers.onAction('ability'); break;
      case '3': handlers.onAction('wait'); break;
      case 'h': case 'H': handlers.onAction('help'); break;
      case 'u': case 'U': handlers.onAction('undo'); break;
      default: break;
    }
  });
}

export function moveCursor(cursor, dx, dy) {
  cursor.x = clamp(cursor.x + dx, 0, COLS - 1);
  cursor.y = clamp(cursor.y + dy, 0, ROWS - 1);
  return cursor;
}
