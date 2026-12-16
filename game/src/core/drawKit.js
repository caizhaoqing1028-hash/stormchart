// Drawing helpers shared by every screen: the harbour palette, type, panels and buttons.

export const INK = {
  night: '#08121c',
  deep: '#0e2233',
  slate: '#173247',
  brass: '#e7b955',
  brassDim: '#9c7a35',
  foam: '#eef6f8',
  mist: '#9fb6c4',
  signal: '#ff5a3c',
  wreck: '#e8402a',
  safe: '#5fd39a',
  beam: '#ffe9a6',
  sea: '#2b8fa3',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const SERIF = 'Georgia, "Times New Roman", serif';

export function text(ctx, str, x, y, { size = 16, color = INK.foam, align = 'left', weight = '600', font = FONT, base = 'alphabetic', shadow = false, maxWidth } = {}) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = base;
  if (shadow) {
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillText(str, x + 2, y + 3, maxWidth);
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y, maxWidth);
}

export function textWidth(ctx, str, size, weight = '600', font = FONT) {
  ctx.font = `${weight} ${size}px ${font}`;
  return ctx.measureText(str).width;
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, { fill = 'rgba(8,18,28,0.86)', stroke = INK.brassDim, r = 10, line = 2 } = {}) {
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = line;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

/** A clickable pill; returns its rectangle so the screen can hit-test it. */
export function button(ctx, label, x, y, w, h, { hot = false, key = '', size = 18, disabled = false } = {}) {
  panel(ctx, x, y, w, h, {
    fill: disabled ? 'rgba(30,40,50,0.8)' : hot ? 'rgba(231,185,85,0.22)' : 'rgba(14,34,51,0.92)',
    stroke: disabled ? '#3a4752' : INK.brass, r: h / 2,
  });
  text(ctx, label, x + w / 2 - (key ? 12 : 0), y + h / 2 + 1, { size, align: 'center', base: 'middle', color: disabled ? '#6b7a86' : INK.foam });
  if (key) {
    text(ctx, key, x + w - 22, y + h / 2 + 1, { size: 13, align: 'center', base: 'middle', color: INK.brass, weight: '700' });
  }
  return { x, y, w, h };
}

export function inside(r, px, py) {
  return r && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Wrap a sentence into lines no wider than maxWidth. */
export function wrapLines(ctx, str, maxWidth, size, weight = '600') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}
