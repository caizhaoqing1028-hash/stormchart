// The rules of one chart. Click a change in either panel to chart it before a ship reaches it.
// A click on nothing is a false sighting: the whole fleet surges three seconds closer. A change a
// ship sails past uncharted is lost for good and counts a wreck; three wrecks close the harbour.

import { planShips, sailShips, surgeShips, mostUrgent, secondsUntil } from '../ships/shipsOnCourse.js';

export const WRECKS_TO_CLOSE = 3;
export const FALSE_SIGHTING_SURGE = 3;
export const CHAIN_WINDOW = 6; // seconds between finds that keep a chain going
export const HOLD_SECONDS = 6; // how long a signalled ship rides at anchor
const HIT_MARGIN = 9; // view pixels of grace around a change's patch

export function startHunt(chart) {
  return {
    chart,
    ships: planShips(chart),
    now: 0,
    state: new Map(chart.changes.map((c) => [c.id, 'open'])), // open | found | lost
    foundAt: new Map(),
    order: [], // log order of finds and losses
    wrecks: 0,
    falseSightings: 0,
    oil: chart.set.oil,
    hintsUsed: 0,
    holds: 1,
    chain: 0,
    lastFindAt: -99,
    score: 0,
    over: false,
    closed: false,
    events: [],
  };
}

export const isOpen = (hunt) => (change) => hunt.state.get(change.id) === 'open';
export const countState = (hunt, s) => [...hunt.state.values()].filter((v) => v === s).length;

/** Which change, if any, lies under view pixel (x, y). */
export function changeAt(hunt, x, y) {
  let best = null;
  for (const c of hunt.chart.changes) {
    if (x < c.x - HIT_MARGIN || x > c.x + c.w + HIT_MARGIN || y < c.y - HIT_MARGIN || y > c.y + c.h + HIT_MARGIN) continue;
    const d = Math.hypot(x - c.cx, y - c.cy);
    if (!best || d < best.d) best = { c, d };
  }
  return best ? best.c : null;
}

/** A click at view pixel (x, y) in either panel. Emits events the screen turns into feel. */
export function sightAt(hunt, x, y) {
  if (hunt.over) return null;
  const c = changeAt(hunt, x, y);
  if (c && hunt.state.get(c.id) === 'open') {
    hunt.state.set(c.id, 'found');
    hunt.foundAt.set(c.id, hunt.now);
    hunt.chain = hunt.now - hunt.lastFindAt <= CHAIN_WINDOW ? hunt.chain + 1 : 1;
    hunt.lastFindAt = hunt.now;
    const ship = hunt.ships.find((s) => s.hazards.some((h) => h.change === c));
    const hazard = ship.hazards.find((h) => h.change === c);
    const margin = secondsUntil(ship, hunt.now, hazard.at);
    const gain = 100 * Math.min(hunt.chain, 4) + Math.max(0, Math.round(margin)) * 2;
    hunt.score += gain;
    hunt.order.push({ change: c, result: 'found', at: hunt.now });
    const ev = { type: 'found', change: c, ship, margin, chain: hunt.chain, gain, x: c.cx, y: c.cy };
    hunt.events.push(ev);
    checkOver(hunt);
    return ev;
  }
  if (c) return { type: 'again', change: c }; // already charted or lost: no cost
  hunt.falseSightings++;
  hunt.chain = 0;
  surgeShips(hunt.ships, hunt.now, FALSE_SIGHTING_SURGE);
  const ev = { type: 'false', x, y };
  hunt.events.push(ev);
  return ev;
}

/** Advance the hunt by dt seconds: ships sail, struck changes are lost. */
export function tickHunt(hunt, dt) {
  if (hunt.over) return [];
  hunt.now += dt;
  // a ship at anchor keeps her place: her voyage starts later by the time she waits
  for (const ship of hunt.ships) if (ship.holdUntil > hunt.now - dt) ship.depart += Math.min(dt, ship.holdUntil - (hunt.now - dt));
  const struck = sailShips(hunt.ships, hunt.now, isOpen(hunt));
  const out = [];
  for (const { ship, change } of struck) {
    hunt.state.set(change.id, 'lost');
    hunt.wrecks++;
    hunt.chain = 0;
    hunt.order.push({ change, result: 'lost', at: hunt.now, ship });
    const ev = { type: 'wreck', change, ship, x: change.cx, y: change.cy, wrecks: hunt.wrecks };
    hunt.events.push(ev);
    out.push(ev);
  }
  if (hunt.wrecks >= WRECKS_TO_CLOSE) {
    hunt.closed = true;
    hunt.over = true;
    out.push({ type: 'closed' });
  } else {
    checkOver(hunt);
    if (hunt.over) out.push({ type: 'safe' });
  }
  return out;
}

function checkOver(hunt) {
  if (countState(hunt, 'open') === 0) hunt.over = true;
}

/** Spend lamp oil to light the most urgent change; returns where the beam should fall. */
export function lightTheLamp(hunt) {
  if (hunt.over || hunt.oil <= 0) return null;
  const urgent = mostUrgent(hunt.ships, hunt.now, isOpen(hunt));
  if (!urgent) return null;
  hunt.oil--;
  hunt.hintsUsed++;
  hunt.chain = 0;
  return urgent;
}

/**
 * Run up the pilot's flag: the ship closest to striking an uncharted change drops anchor for a few
 * seconds. One flag a chart, so it is spent on the moment that matters.
 */
export function signalHold(hunt) {
  if (hunt.over || hunt.holds <= 0) return null;
  const urgent = mostUrgent(hunt.ships.filter((s) => hunt.now >= s.depart && !s.docked), hunt.now, isOpen(hunt));
  if (!urgent) return null;
  hunt.holds--;
  urgent.ship.holdUntil = hunt.now + HOLD_SECONDS;
  return urgent.ship;
}

/** Stars for the chart: every change charted with no wreck is three. */
export function starsFor(hunt) {
  if (hunt.closed) return 0;
  const lost = countState(hunt, 'lost');
  if (lost === 0) return hunt.hintsUsed === 0 ? 3 : 2;
  return lost === 1 ? 2 : 1;
}
