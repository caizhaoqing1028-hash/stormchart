// The twelve kinds of change the storm makes to a harbour. Every change in every chart is one of
// these; the log, the slots under the panels and the Almanac all name them the same way.

import { INK } from '../core/drawKit.js';

export const KINDS = {
  missing: { n: 1, title: 'GONE', lore: 'swept away in the night', hue: '#ff7a59' },
  extra: { n: 2, title: 'EXTRA', lore: 'washed in from somewhere else', hue: '#ffd166' },
  moved: { n: 3, title: 'MOVED', lore: 'dragged or drifted off its mark', hue: '#7bdff2' },
  turned: { n: 4, title: 'TURNED', lore: 'swung round on its mooring', hue: '#b8f2a6' },
  colour: { n: 5, title: 'COLOUR', lore: 'repainted, swapped or stained', hue: '#f4a3ff' },
  light: { n: 6, title: 'LIGHT', lore: 'a lamp blown out, or lit', hue: '#ffe9a6' },
  shut: { n: 7, title: 'SHUTTERED', lore: 'a window boarded against the wind', hue: '#9ec5ff' },
  count: { n: 8, title: 'COUNT', lore: 'one fewer than the chart shows', hue: '#ffb3c1' },
  size: { n: 9, title: 'SIZE', lore: 'grown or shrunk past its mark', hue: '#c3f584' },
  tilted: { n: 10, title: 'LEANING', lore: 'knocked off true by the gale', hue: '#ffc078' },
  toppled: { n: 11, title: 'TOPPLED', lore: 'blown flat on its side', hue: '#ff9f80' },
  swapped: { n: 12, title: 'SWAPPED', lore: 'one thing left in place of another', hue: '#a0e7e5' },
};

export const KIND_ORDER = Object.keys(KINDS).sort((a, b) => KINDS[a].n - KINDS[b].n);

/** A small glyph for a kind, drawn centred at (x, y) inside a circle of radius r. */
export function drawKindGlyph(ctx, kind, x, y, r, color = INK.night) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.5, r * 0.16);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const s = r * 0.55;
  ctx.beginPath();
  switch (kind) {
    case 'missing':
      ctx.setLineDash([s * 0.35, s * 0.3]);
      ctx.rect(-s * 0.7, -s * 0.7, s * 1.4, s * 1.4);
      ctx.stroke();
      ctx.setLineDash([]);
      break;
    case 'extra':
      ctx.moveTo(-s, 0); ctx.lineTo(s, 0); ctx.moveTo(0, -s); ctx.lineTo(0, s);
      ctx.stroke();
      break;
    case 'moved':
      ctx.moveTo(-s, 0); ctx.lineTo(s, 0); ctx.moveTo(s * 0.4, -s * 0.55); ctx.lineTo(s, 0); ctx.lineTo(s * 0.4, s * 0.55);
      ctx.stroke();
      break;
    case 'turned':
      ctx.arc(0, 0, s * 0.8, -Math.PI * 0.2, Math.PI * 1.3);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(s * 0.65, -s * 0.9); ctx.lineTo(s * 0.68, -s * 0.38); ctx.lineTo(s * 0.18, -s * 0.48);
      ctx.stroke();
      break;
    case 'colour':
      ctx.arc(-s * 0.35, -s * 0.2, s * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(s * 0.35, s * 0.25, s * 0.5, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'light':
      ctx.arc(0, -s * 0.15, s * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-s * 0.3, s * 0.65); ctx.lineTo(s * 0.3, s * 0.65);
      ctx.stroke();
      break;
    case 'shut':
      ctx.rect(-s * 0.75, -s * 0.8, s * 0.7, s * 1.6);
      ctx.rect(s * 0.05, -s * 0.8, s * 0.7, s * 1.6);
      ctx.stroke();
      break;
    case 'count':
      for (const [dx, dy] of [[-0.5, -0.4], [0.5, -0.4], [-0.5, 0.5]]) {
        ctx.beginPath();
        ctx.arc(dx * s, dy * s, s * 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(0.5 * s, 0.5 * s, s * 0.25, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'size':
      ctx.rect(-s * 0.9, -s * 0.1, s, s);
      ctx.rect(-s * 0.2, -s * 0.9, s * 1.1, s * 1.1);
      ctx.stroke();
      break;
    case 'tilted':
      ctx.moveTo(-s * 0.8, s * 0.8); ctx.lineTo(s * 0.8, s * 0.8);
      ctx.moveTo(-s * 0.3, s * 0.8); ctx.lineTo(s * 0.4, -s * 0.8);
      ctx.stroke();
      break;
    case 'toppled':
      ctx.moveTo(-s * 0.9, s * 0.8); ctx.lineTo(s * 0.9, s * 0.8);
      ctx.stroke();
      ctx.beginPath();
      ctx.rect(-s * 0.7, s * 0.2, s * 1.4, s * 0.5);
      ctx.fill();
      break;
    case 'swapped':
      ctx.moveTo(-s, -s * 0.35); ctx.lineTo(s * 0.8, -s * 0.35); ctx.lineTo(s * 0.4, -s * 0.75);
      ctx.moveTo(s, s * 0.35); ctx.lineTo(-s * 0.8, s * 0.35); ctx.lineTo(-s * 0.4, s * 0.75);
      ctx.stroke();
      break;
    default:
      ctx.arc(0, 0, s * 0.4, 0, Math.PI * 2);
      ctx.fill();
  }
  ctx.restore();
}

/** Kind badge: a coloured disc with its glyph, the token used in logs and slots. */
export function drawKindBadge(ctx, kind, x, y, r) {
  const k = KINDS[kind];
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = k ? k.hue : '#888';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.stroke();
  drawKindGlyph(ctx, kind, x, y, r);
}
