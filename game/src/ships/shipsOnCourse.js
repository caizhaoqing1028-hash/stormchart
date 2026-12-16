// The time pressure is in the picture: ships sail in from the open sea along courses drawn on the
// water. Every change the storm made lies on some ship's course; when that ship sails past it
// before it is charted, the ship strikes it, the change is lost for good and the harbour counts a
// wreck. So the next ship's course tells you where to look first.

import { INK, text, formatClock } from '../core/drawKit.js';
import { seededRandom, shuffleInPlace } from '../core/seededRandom.js';

const SHIP_NAMES = ['MARIGOLD', 'KESTREL', 'ODD FELLOW', 'LARK', 'SEA HOLLY', 'PERSEVERE', 'TERN', 'MERRY JANE', 'ALBA', 'GANNET'];
const SHIP_COLOURS = ['#ff8a5b', '#ffd166', '#7bdff2', '#c3f584', '#f4a3ff', '#ffb3c1'];
const LOOKAHEAD = 9; // seconds of course lit ahead of each ship

/** Arc-length table for a polyline so ships move at an even speed. */
function measure(path) {
  const cum = [0];
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1];
    const [bx, by] = path[i];
    cum.push(cum[i - 1] + Math.hypot(bx - ax, by - ay));
  }
  return { path, cum, length: cum[cum.length - 1] };
}

export function pointAt(course, s) {
  const d = Math.max(0, Math.min(1, s)) * course.length;
  let i = 1;
  while (i < course.cum.length - 1 && course.cum[i] < d) i++;
  const [ax, ay] = course.path[i - 1];
  const [bx, by] = course.path[i];
  const seg = course.cum[i] - course.cum[i - 1] || 1;
  const t = (d - course.cum[i - 1]) / seg;
  return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t, heading: Math.atan2(by - ay, bx - ax) };
}

/** Nearest point of a course to (x, y): its distance and where along the course (0..1) it lies. */
function nearestOnCourse(course, x, y) {
  let best = { dist: Infinity, s: 0 };
  for (let i = 1; i < course.path.length; i++) {
    const [ax, ay] = course.path[i - 1];
    const [bx, by] = course.path[i];
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2));
    const px = ax + dx * t;
    const py = ay + dy * t;
    const dist = Math.hypot(x - px, y - py);
    if (dist < best.dist) best = { dist, s: (course.cum[i - 1] + Math.sqrt(len2) * t) / course.length };
  }
  return best;
}

/** Start a course where it enters the picture, so a ship is in view from the moment she sails. */
function clipToPicture(path, h) {
  const edge = h - 12;
  let i = 0;
  while (i < path.length - 1 && path[i + 1][1] > edge) i++;
  const [ax, ay] = path[i];
  const [bx, by] = path[i + 1];
  if (ay <= edge) return path.slice(i);
  const t = (ay - edge) / (ay - by);
  return [[ax + (bx - ax) * t, edge], ...path.slice(i + 1)];
}

/** Plan the ships of a chart and put each change on the course that passes nearest to it. */
export function planShips(chart) {
  const rand = seededRandom(chart.seed ^ 0x5eed);
  const courses = chart.view.routes.map((r) => measure(clipToPicture(r.path, chart.view.h)));
  const order = shuffleInPlace(courses.map((_, i) => i), rand);
  const names = shuffleInPlace([...SHIP_NAMES], rand);
  const ships = order.map((ci, k) => ({
    name: names[k],
    colour: SHIP_COLOURS[k % SHIP_COLOURS.length],
    course: courses[ci],
    courseName: chart.view.routes[ci].name,
    depart: chart.set.first + k * chart.set.stagger,
    sail: chart.set.sail,
    progress: 0,
    strikes: 0,
    docked: false,
    hazards: [],
  }));
  const byCourse = new Map(order.map((ci, k) => [ci, ships[k]]));
  for (const change of chart.changes) {
    let best = null;
    courses.forEach((course, ci) => {
      const n = nearestOnCourse(course, change.cx, change.cy);
      if (!best || n.dist < best.dist) best = { ...n, ci };
    });
    const ship = byCourse.get(best.ci);
    // a ship reaches a change a moment before it is level with it
    ship.hazards.push({ change, at: Math.max(0.08, Math.min(0.98, best.s - 0.02)) });
  }
  ships.forEach((s) => s.hazards.sort((a, b) => a.at - b.at));
  return ships;
}

export function shipProgress(ship, now) {
  return Math.max(0, Math.min(1, (now - ship.depart) / ship.sail));
}

/** Seconds until the ship reaches course fraction s. */
export function secondsUntil(ship, now, s) {
  return ship.depart + s * ship.sail - now;
}

/**
 * Advance every ship to time `now`. `isOpen(change)` says whether a change is still uncharted;
 * returns the strikes that happened this step as [{ ship, change }].
 */
export function sailShips(ships, now, isOpen) {
  const struck = [];
  for (const ship of ships) {
    ship.progress = shipProgress(ship, now);
    for (const h of ship.hazards) {
      if (!h.done && ship.progress >= h.at) {
        h.done = true;
        if (isOpen(h.change)) {
          ship.strikes++;
          struck.push({ ship, change: h.change });
        }
      }
    }
    ship.docked = ship.progress >= 1;
  }
  return struck;
}

/** Every ship surges ahead after a false sighting: the pilot's mistake costs the fleet time. */
export function surgeShips(ships, now, seconds) {
  for (const ship of ships) if (!ship.docked && now >= ship.depart - 2) ship.depart -= seconds;
}

export function openHazardsAhead(ship, isOpen) {
  return ship.hazards.filter((h) => !h.done && isOpen(h.change)).length;
}

/** The uncharted change that will be struck soonest, across all ships: what the lighthouse lights. */
export function mostUrgent(ships, now, isOpen) {
  let best = null;
  for (const ship of ships) {
    for (const h of ship.hazards) {
      if (h.done || !isOpen(h.change)) continue;
      const eta = secondsUntil(ship, now, h.at);
      if (!best || eta < best.eta) best = { ship, change: h.change, eta };
    }
  }
  return best;
}

// ---------------------------------------------------------------- drawing

/** Seconds until this ship reaches her next uncharted change, or null if her water is clear. */
export function nextStrikeIn(ship, now, isOpen) {
  const h = ship.hazards.find((x) => !x.done && isOpen(x.change));
  return h ? secondsUntil(ship, now, h.at) : null;
}

export const DANGER_SECONDS = 5;

/** Draw the courses and the ships onto a panel; `map(x, y)` turns view pixels into screen pixels. */
export function drawCourses(ctx, ships, now, map, scale, { showShips = true, isOpen = () => true } = {}) {
  for (const ship of ships) {
    if (ship.docked && ship.strikes === 0 && now > ship.depart + ship.sail + 4) continue;
    const c = ship.course;
    ctx.save();
    // the whole course, faint and dashed
    ctx.setLineDash([6, 7]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    c.path.forEach(([x, y], i) => {
      const p = map(x, y);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    // the stretch she will cover in the next few seconds, lit in her colour
    const s0 = ship.progress;
    const s1 = Math.min(1, s0 + LOOKAHEAD / ship.sail);
    if (now >= ship.depart - 6 && !ship.docked) {
      // within a few seconds of an uncharted change her course throbs red
      const strike = nextStrikeIn(ship, now, isOpen);
      const danger = strike !== null && strike <= DANGER_SECONDS && now >= ship.depart;
      const throb = 0.55 + 0.35 * Math.sin(now * 12);
      ctx.lineWidth = (danger ? 10 : 7) * scale + 3;
      ctx.strokeStyle = danger ? `rgba(255,70,50,${throb})` : hexA(ship.colour, 0.5);
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let k = 0; k <= 12; k++) {
        const q = pointAt(c, s0 + ((s1 - s0) * k) / 12);
        const p = map(q.x, q.y);
        if (k === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }
    ctx.restore();
    if (showShips) drawShip(ctx, ship, now, map, scale);
  }
}

function drawShip(ctx, ship, now, map, scale) {
  const waiting = now < ship.depart;
  const q = pointAt(ship.course, ship.progress);
  const p = map(q.x, q.y);
  const size = 40 * scale + 10;
  ctx.save();
  ctx.translate(p.x, p.y);
  if (!waiting) {
    // wake
    ctx.save();
    ctx.rotate(q.heading);
    const g = ctx.createLinearGradient(-size * 2.4, 0, 0, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(255,255,255,0.75)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.3);
    ctx.lineTo(-size * 2.4, -size * 0.7);
    ctx.lineTo(-size * 2.4, size * 0.7);
    ctx.lineTo(0, size * 0.3);
    ctx.fill();
    // hull seen from above
    ctx.fillStyle = ship.strikes ? '#5b3a32' : '#20313d';
    ctx.strokeStyle = ship.colour;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(size * 0.62, 0);
    ctx.quadraticCurveTo(size * 0.2, -size * 0.3, -size * 0.5, -size * 0.26);
    ctx.lineTo(-size * 0.5, size * 0.26);
    ctx.quadraticCurveTo(size * 0.2, size * 0.3, size * 0.62, 0);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ship.colour;
    ctx.fillRect(-size * 0.25, -size * 0.13, size * 0.38, size * 0.26);
    ctx.restore();
    if (ship.strikes) {
      // smoke from a holed ship
      for (let k = 0; k < 3; k++) {
        const t = (now * 0.7 + k / 3) % 1;
        ctx.fillStyle = `rgba(60,60,60,${0.55 * (1 - t)})`;
        ctx.beginPath();
        ctx.arc(t * 6, -t * 26 - 6, 5 + t * 8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
  // name tag with the time she docks
  const anchored = ship.holdUntil > now;
  const label = anchored ? `⚓ ${ship.name} · at anchor ${Math.ceil(ship.holdUntil - now)}s`
    : waiting ? `${ship.name} · sails ${formatClock(ship.depart - now)}`
      : ship.docked ? `${ship.name} · docked` : `${ship.name} · docks ${formatClock(ship.depart + ship.sail - now)}`;
  const tx = Math.max(60, Math.min(p.x, 99999));
  ctx.font = `700 ${Math.round(12 + 3 * scale)}px "Trebuchet MS", sans-serif`;
  const w = ctx.measureText(label).width + 14;
  const ty = waiting ? p.y - 14 : p.y - size * 0.75 - 6;
  ctx.fillStyle = 'rgba(8,18,28,0.82)';
  ctx.fillRect(tx - w / 2, ty - 15, w, 20);
  ctx.fillStyle = ship.colour;
  ctx.fillRect(tx - w / 2, ty - 15, 4, 20);
  text(ctx, label, tx + 2, ty, { size: Math.round(12 + 3 * scale), align: 'center', color: INK.foam, weight: '700' });
}

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}
