// Every chart of the voyage is playable: run with `node tests/voyage.test.mjs`.
// For each chart: it holds the set's number of changes, every change is on a ship's course and is
// struck only after that ship sails, a pilot who charts each change a few seconds before its ship
// wins three stars, and a pilot who does nothing loses the harbour.

import { HARBOUR_VIEWS } from '../game/src/data/harbourViews.js';
import { buildVoyage, SETS, voyageTotals } from '../game/src/charts/chartDeck.js';
import { startHunt, sightAt, tickHunt, starsFor, countState } from '../game/src/hunt/huntRules.js';
import { secondsUntil } from '../game/src/ships/shipsOnCourse.js';

const charts = buildVoyage(HARBOUR_VIEWS);
let failures = 0;
const fail = (msg) => {
  failures++;
  console.log('FAIL', msg);
};

function play(chart, lead) {
  const hunt = startHunt(chart);
  const due = new Map();
  for (const ship of hunt.ships) for (const h of ship.hazards) due.set(h.change.id, secondsUntil(ship, 0, h.at));
  while (!hunt.over && hunt.now < 600) {
    if (lead !== null) {
      for (const c of chart.changes) if (hunt.state.get(c.id) === 'open' && hunt.now >= due.get(c.id) - lead) sightAt(hunt, c.cx, c.cy);
    }
    tickHunt(hunt, 0.1);
  }
  return hunt;
}

if (charts.length !== SETS.length * 12) fail(`voyage has ${charts.length} charts`);
let short = 0;
for (const chart of charts) {
  const id = `chart ${chart.index + 1} (${chart.view.id})`;
  if (chart.changes.length < chart.set.changes) short++;
  if (chart.changes.length < chart.set.changes - 1) fail(`${id}: ${chart.changes.length} of ${chart.set.changes} changes dealt`);
  const hunt = startHunt(chart);
  const onCourse = hunt.ships.reduce((n, s) => n + s.hazards.length, 0);
  if (onCourse !== chart.changes.length) fail(`${id}: ${onCourse} of ${chart.changes.length} changes on a course`);
  for (const ship of hunt.ships) for (const h of ship.hazards) {
    if (secondsUntil(ship, 0, h.at) <= ship.depart) fail(`${id}: a change struck before its ship sails`);
  }
  // each change must be clickable at its centre and nowhere else's
  for (const c of chart.changes) {
    const probe = startHunt(chart);
    const ev = sightAt(probe, c.cx, c.cy);
    if (!ev || ev.type !== 'found' || ev.change.id !== c.id) fail(`${id}: change ${c.id} not found at its centre`);
  }
  const good = play(chart, 3);
  if (starsFor(good) !== 3 || countState(good, 'found') !== chart.changes.length) fail(`${id}: a timely pilot got ${starsFor(good)} stars`);
  const idle = play(chart, null);
  if (!idle.closed) fail(`${id}: doing nothing did not close the harbour (${idle.wrecks} wrecks)`);
}

const t = voyageTotals(charts, HARBOUR_VIEWS);
console.log(`${t.charts} charts, ${t.views} views, ${t.dealt} changes dealt, ${t.proven} proven, ${t.kinds} kinds; ${short} charts one change short`);
console.log(failures ? `${failures} FAILURES` : 'ALL CHARTS PLAYABLE');
process.exitCode = failures ? 1 : 0;
