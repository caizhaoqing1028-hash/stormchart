// How many changes are still out there: one big number that reads from across the room, the
// charted and lost tallies under it, and a row of slots, one per change, filled with its kind once
// charted, a red cross once lost and a question mark while it waits.

import { INK, text, panel } from '../core/drawKit.js';
import { drawKindBadge } from '../kinds/stormChangeKinds.js';
import { countState } from '../hunt/huntRules.js';

export function drawRemainingCounter(ctx, hunt, box, now) {
  panel(ctx, box.x, box.y, box.w, box.h, { stroke: INK.brass });
  const left = countState(hunt, 'open');
  const found = countState(hunt, 'found');
  const lost = countState(hunt, 'lost');
  const pulse = left > 0 && left <= 2 ? 1 + Math.sin(now * 6) * 0.04 : 1;
  ctx.save();
  ctx.translate(box.x + box.w / 2, box.y + 78);
  ctx.scale(pulse, pulse);
  text(ctx, String(left), 0, 0, { size: 80, align: 'center', color: left ? INK.brass : INK.safe, weight: '800', font: 'Georgia, serif', shadow: true });
  ctx.restore();
  text(ctx, left === 1 ? 'CHANGE LEFT' : 'CHANGES LEFT', box.x + box.w / 2, box.y + 104, { size: 19, align: 'center', color: INK.foam, weight: '800' });
  text(ctx, `${found} of ${hunt.chart.changes.length} charted`, box.x + box.w / 2, box.y + 127, { size: 15, align: 'center', color: INK.safe, weight: '700' });
  text(ctx, lost ? `${lost} lost to the ships` : 'none lost yet', box.x + box.w / 2, box.y + 147, { size: 15, align: 'center', color: lost ? INK.wreck : INK.mist, weight: '700' });
}

export function drawChangeSlots(ctx, hunt, x, y, size = 30, gap = 4) {
  const order = new Map(hunt.order.map((e, i) => [e.change.id, i]));
  // charted and lost first in the order they happened, then the waiting ones
  const changes = [...hunt.chart.changes].sort((a, b) => (order.has(a.id) ? order.get(a.id) : 99) - (order.has(b.id) ? order.get(b.id) : 99));
  changes.forEach((c, i) => {
    const cx = x + i * (size + gap) + size / 2;
    const cy = y + size / 2;
    const st = hunt.state.get(c.id);
    if (st === 'found') {
      drawKindBadge(ctx, c.kind, cx, cy, size / 2 - 1);
    } else if (st === 'lost') {
      ctx.fillStyle = 'rgba(232,64,42,0.25)';
      ctx.beginPath();
      ctx.arc(cx, cy, size / 2 - 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK.wreck;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 7, cy - 7); ctx.lineTo(cx + 7, cy + 7); ctx.moveTo(cx + 7, cy - 7); ctx.lineTo(cx - 7, cy + 7);
      ctx.stroke();
    } else {
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = INK.brassDim;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, size / 2 - 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, '?', cx, cy + 1, { size: 16, align: 'center', base: 'middle', color: INK.brassDim, weight: '800' });
    }
  });
}
