// The harbour log: every change charted or lost is written down by name and kind, newest first,
// so the frame always says what was found. Lost changes are struck through in red with the ship
// that hit them.

import { INK, text, panel, textWidth } from '../core/drawKit.js';
import { KINDS, drawKindBadge } from '../kinds/stormChangeKinds.js';

export function drawHarbourLog(ctx, hunt, box, { lines = 5 } = {}) {
  panel(ctx, box.x, box.y, box.w, box.h);
  text(ctx, 'HARBOUR LOG', box.x + 16, box.y + 26, { size: 15, color: INK.brass, weight: '800' });
  text(ctx, 'what the storm changed, in the order you found it', box.x + 132, box.y + 26, { size: 13, color: INK.mist, weight: '500' });
  const recent = [...hunt.order].reverse().slice(0, lines);
  if (recent.length === 0) {
    text(ctx, 'Nothing charted yet. Start where the first ship is heading.', box.x + 16, box.y + 64, { size: 15, color: INK.mist });
  }
  const numberOf = new Map();
  hunt.order.forEach((e, i) => numberOf.set(e.change.id, i + 1));
  recent.forEach((entry, i) => {
    const y = box.y + 56 + i * 30;
    const k = KINDS[entry.change.kind];
    drawKindBadge(ctx, entry.change.kind, box.x + 28, y - 5, 11);
    const tag = entry.result === 'found' ? k.title : 'LOST';
    text(ctx, tag, box.x + 46, y, { size: 14, color: entry.result === 'found' ? k.hue : INK.wreck, weight: '800' });
    const tx = box.x + 52 + textWidth(ctx, tag, 14, '800');
    const words = entry.result === 'found' ? entry.change.what : `${entry.change.what} — ${entry.ship.name} holed`;
    text(ctx, words, tx, y, { size: 15, color: entry.result === 'found' ? INK.foam : '#f3a597', weight: '600', maxWidth: box.x + box.w - tx - 12 });
    if (entry.result === 'lost') {
      const w = Math.min(textWidth(ctx, words, 15), box.x + box.w - tx - 12);
      ctx.fillStyle = INK.wreck;
      ctx.fillRect(tx, y - 5, w, 2);
    }
    text(ctx, `#${numberOf.get(entry.change.id)}`, box.x + box.w - 10, y, { size: 12, align: 'right', color: INK.mist });
  });
}
