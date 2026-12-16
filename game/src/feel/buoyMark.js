// The mark on each find: a marker buoy drops onto the spot in both panels, rings spread on the
// water, spray flies and the ring settles with its number. A lost change gets a red wreck cross; a
// false sighting gets a red ripple where the click fell.

import { INK, text } from '../core/drawKit.js';
import { KINDS } from '../kinds/stormChangeKinds.js';

export function createMarks() {
  return { found: [], lost: [], misses: [], spray: [] };
}

export function markFound(marks, change, now, number, gainText = '') {
  marks.found.push({ change, at: now, number, gainText });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + Math.random() * 0.3;
    const v = 60 + Math.random() * 90;
    marks.spray.push({ x: change.cx, y: change.cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50, at: now, life: 0.7 + Math.random() * 0.4 });
  }
}

export function markLost(marks, change, now, ship) {
  marks.lost.push({ change, at: now, ship });
}

export function markMiss(marks, x, y, now) {
  marks.misses.push({ x, y, at: now });
}

function ringRadius(change) {
  return Math.max(16, Math.min(46, Math.max(change.w, change.h) * 0.62 + 6));
}

/** Draw all marks on one panel. `map` turns view pixels into screen pixels. */
export function drawMarks(ctx, marks, now, map, scale, box = null, { popups = true } = {}) {
  for (const m of marks.found) {
    const age = now - m.at;
    const p = map(m.change.cx, m.change.cy);
    const r = ringRadius(m.change) * scale + 4;
    const hue = (KINDS[m.change.kind] || {}).hue || INK.brass;
    // spreading rings on the water for the first second
    if (age < 1.2) {
      for (let k = 0; k < 3; k++) {
        const t = Math.min(1, Math.max(0, (age - k * 0.15) / 1.0));
        if (t <= 0 || t >= 1) continue;
        ctx.strokeStyle = `rgba(255,255,255,${0.8 * (1 - t)})`;
        ctx.lineWidth = 3 * (1 - t) + 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * (0.6 + t * 1.6), 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    // the ring overshoots then settles
    const pop = age < 0.35 ? 1.35 - (age / 0.35) * 0.35 : 1;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.arc(p.x, p.y + 1, r * pop, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK.brass;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * pop, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = hue;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * pop - 4, 0, Math.PI * 2);
    ctx.stroke();
    // the little marker buoy that dropped in, riding on the ring
    const drop = Math.min(1, age / 0.3);
    const bx = p.x + r * 0.72;
    const by = p.y - r * 0.72 - (1 - drop) * 40;
    ctx.fillStyle = INK.brass;
    ctx.beginPath();
    ctx.arc(bx, by, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK.night;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, String(m.number), bx, by + 1, { size: 12, align: 'center', base: 'middle', color: INK.night, weight: '800' });
    // the score and the seconds to spare rise off the find
    if (popups && m.gainText && age < 3) {
      ctx.save();
      ctx.globalAlpha = age > 2.4 ? (3 - age) / 0.6 : 1;
      const tx = box ? Math.max(box.x + 90, Math.min(box.x + box.w - 90, p.x)) : p.x;
      text(ctx, m.gainText, tx, Math.max(box ? box.y + 22 : 0, p.y - r - 10 - age * 22), { size: 17, align: 'center', color: INK.brass, weight: '900', shadow: true });
      ctx.restore();
    }
  }
  for (const m of marks.lost) {
    const age = now - m.at;
    const p = map(m.change.cx, m.change.cy);
    const r = ringRadius(m.change) * scale + 4;
    const shake = age < 0.5 ? Math.sin(age * 60) * 4 * (1 - age / 0.5) : 0;
    ctx.save();
    ctx.translate(p.x + shake, p.y);
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK.wreck;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-r * 0.55, -r * 0.55); ctx.lineTo(r * 0.55, r * 0.55);
    ctx.moveTo(r * 0.55, -r * 0.55); ctx.lineTo(-r * 0.55, r * 0.55);
    ctx.stroke();
    ctx.restore();
    text(ctx, 'WRECK', p.x, p.y + r + 15, { size: 13, align: 'center', color: INK.wreck, weight: '800', shadow: true });
  }
  for (const m of marks.misses) {
    const age = now - m.at;
    if (age > 0.8) continue;
    const p = map(m.x, m.y);
    const t = age / 0.8;
    ctx.strokeStyle = `rgba(255,90,60,${1 - t})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 10 + t * 28, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const s of marks.spray) {
    const age = now - s.at;
    if (age > s.life) continue;
    const x = s.x + s.vx * age;
    const y = s.y + s.vy * age + 160 * age * age;
    const p = map(x, y);
    ctx.fillStyle = `rgba(230,246,255,${1 - age / s.life})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Forget spray and misses that have finished, so long hunts stay light. */
export function pruneMarks(marks, now) {
  marks.spray = marks.spray.filter((s) => now - s.at <= s.life);
  marks.misses = marks.misses.filter((m) => now - m.at <= 0.8);
}
