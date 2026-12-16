// The hint: burn a measure of lamp oil and the lighthouse swings its beam onto the water or quay
// around the change a ship will strike soonest. The pool of light narrows as it settles but never
// shrinks to the exact spot, and it goes out after a few seconds or once that change is charted.

import { INK, text } from '../core/drawKit.js';
import { seededRandom } from '../core/seededRandom.js';

const BEAM_SECONDS = 6;
const WIDE = 120;
const NARROW = 62;

export function aimBeam(urgent, now, seed) {
  const rand = seededRandom(seed + Math.round(now * 10));
  const ang = rand() * Math.PI * 2;
  const off = 14 + rand() * 18; // never centred on the change itself
  return {
    change: urgent.change,
    ship: urgent.ship,
    eta: urgent.eta,
    lit: now,
    x: urgent.change.cx + Math.cos(ang) * off,
    y: urgent.change.cy + Math.sin(ang) * off,
  };
}

export function beamAlive(beam, now, isOpenFn) {
  return beam && now - beam.lit < BEAM_SECONDS && isOpenFn(beam.change);
}

/** Draw the beam onto a panel. `from` is the lighthouse lamp in screen pixels. */
export function drawBeam(ctx, beam, now, map, scale, from, clip) {
  const age = now - beam.lit;
  const swing = Math.min(1, age / 0.7);
  const settle = Math.min(1, age / 2.2);
  const radius = (WIDE - (WIDE - NARROW) * settle) * scale;
  const fade = age > BEAM_SECONDS - 1 ? BEAM_SECONDS - age : 1;
  const target = map(beam.x, beam.y);
  // the beam sweeps in from the lighthouse side
  const tx = from.x + (target.x - from.x) * swing;
  const ty = from.y + (target.y - from.y) * swing;
  ctx.save();
  ctx.beginPath();
  ctx.rect(clip.x, clip.y, clip.w, clip.h);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  const nx = -(ty - from.y);
  const ny = tx - from.x;
  const nl = Math.hypot(nx, ny) || 1;
  const g = ctx.createLinearGradient(from.x, from.y, tx, ty);
  g.addColorStop(0, `rgba(255,233,166,${0.05 * fade})`);
  g.addColorStop(1, `rgba(255,233,166,${0.28 * fade})`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(tx + (nx / nl) * radius, ty + (ny / nl) * radius);
  ctx.lineTo(tx - (nx / nl) * radius, ty - (ny / nl) * radius);
  ctx.closePath();
  ctx.fill();
  const pool = ctx.createRadialGradient(tx, ty, radius * 0.2, tx, ty, radius);
  pool.addColorStop(0, `rgba(255,240,190,${0.42 * fade})`);
  pool.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.arc(tx, ty, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.setLineDash([8, 6]);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = `rgba(255,233,166,${0.95 * fade})`;
  ctx.beginPath();
  ctx.arc(tx, ty, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  return { x: tx, y: ty, r: radius, fade };
}

export function drawBeamLabel(ctx, beam, pool, now) {
  const left = Math.max(0, beam.eta - (now - beam.lit));
  text(ctx, `LAMP LIT · ${beam.ship.name} reaches it in ${Math.ceil(left)}s`, pool.x, pool.y - pool.r - 8,
    { size: 15, align: 'center', color: INK.beam, weight: '700', shadow: true });
}
