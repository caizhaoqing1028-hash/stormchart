// Staged photographs for the screenshots: ?shot=hunt|almanac|room|wreck. Nothing is painted in:
// a scripted pilot plays the real hunt screen with real clicks at set times, then the clock stops.

import { LEFT, RIGHT } from '../screens/huntScreen.js';
import { secondsUntil } from '../ships/shipsOnCourse.js';
import { starsFor, sightAt, tickHunt } from '../hunt/huntRules.js';
import { recordChart } from '../save/voyageProgress.js';
import { startHunt } from '../hunt/huntRules.js';

/** When each change would be struck, if nobody charted it. */
function strikeTimes(hunt) {
  const out = new Map();
  for (const ship of hunt.ships) for (const h of ship.hazards) out.set(h.change.id, secondsUntil(ship, 0, h.at));
  return out;
}

/** Click a change in a panel the way a player would: at its centre, through the screen. */
function clickChange(screen, change, box) {
  const k = box.w / screen.hunt.chart.view.w;
  screen.sight(box.x + change.cx * k, box.y + change.cy * k);
}

/** Run the hunt screen to time `until`, charting `finds` ([change, atSeconds, panel]) on the way. */
function sailTo(screen, until, finds, { lampAt = null, missAt = null, stopWhen = null, holdAt = null } = {}) {
  let holdDone = false;
  const step = 1 / 30;
  const todo = [...finds].sort((a, b) => a[1] - b[1]);
  let lampDone = false;
  let missDone = false;
  let stopAt = null;
  while (screen.hunt.now < until && (stopAt === null || screen.hunt.now < stopAt)) {
    if (stopAt === null && stopWhen && stopWhen(screen.hunt)) stopAt = screen.hunt.now + 0.35;
    while (todo.length && todo[0][1] <= screen.hunt.now) {
      const [c, , box] = todo.shift();
      clickChange(screen, c, box);
    }
    if (holdAt !== null && !holdDone && screen.hunt.now >= holdAt) {
      screen.useHold();
      holdDone = true;
    }
    if (lampAt !== null && !lampDone && screen.hunt.now >= lampAt) {
      screen.useLamp();
      lampDone = true;
    }
    if (missAt && !missDone && screen.hunt.now >= missAt.t) {
      screen.sight(missAt.x, missAt.y);
      missDone = true;
    }
    screen.update(step);
  }
}

/** A quick honest run of a chart by the scripted pilot, for the stars on the chart room wall. */
function pilotRun(chart, skill) {
  const hunt = startHunt(chart);
  const strikes = strikeTimes(hunt);
  const plan = chart.changes.map((c, i) => [c, Math.max(1, strikes.get(c.id) - 3 - skill * (i % 3))]);
  while (!hunt.over && hunt.now < 400) {
    for (const [c, t] of plan) if (t <= hunt.now && hunt.state.get(c.id) === 'open') sightAt(hunt, c.cx, c.cy);
    tickHunt(hunt, 0.25);
  }
  return hunt;
}

export async function stagePhotograph(game, shot, params) {
  if (shot === 'almanac') return game.go('almanac');
  if (shot === 'result') {
    // the pilot runs a chart through to its end, a little late on some changes
    const chart = game.charts[Number(params.get('chart') ?? 30)];
    return game.go('result', { result: pilotRun(chart, -6) });
  }
  if (shot === 'room') {
    // the pilot has sailed the first two sets and part of the third
    game.progress.stars = {};
    game.charts.slice(0, 30).forEach((chart, i) => {
      const hunt = pilotRun(chart, i % 4 === 3 ? -8 : 1);
      if (starsFor(hunt)) game.progress.stars[chart.index] = starsFor(hunt);
    });
    await game.go('chartRoom');
    game.screens.chartRoom.pointer('move', 262 + 4 * 82 + 30, 132 + 2 * 104 + 30, -1);
    return null;
  }
  const index = Number(params.get('chart') ?? (shot === 'wreck' ? 64 : 52));
  await game.playChart(index);
  const screen = game.screens.hunt;
  const hunt = screen.hunt;
  const strikes = strikeTimes(hunt);
  const byStrike = [...hunt.chart.changes].sort((a, b) => strikes.get(a.id) - strikes.get(b.id));
  if (shot === 'hunt') {
    // two ships under way: the first strike was missed, the rest before now charted a few seconds
    // ahead of their ship, one more just now; the lamp lights the next in danger
    const until = Math.max(hunt.ships[1].depart + 14, strikes.get(byStrike[0].id) + 5);
    const due = byStrike.filter((c) => strikes.get(c.id) < until);
    const finds = due.slice(1).map((c, i) => [c, strikes.get(c.id) - 3, i % 2 ? LEFT : RIGHT]);
    // top up from the far end of the list so four are charted, the last one two seconds ago
    const later = byStrike.filter((c) => !due.includes(c)).reverse();
    const times = [until - 12, until - 9, until - 5.5, until - 2.0];
    const need = Math.max(1, 4 - finds.length);
    times.slice(times.length - need).forEach((t, i) => {
      if (later[i]) finds.push([later[i], t, i % 2 ? LEFT : RIGHT]);
    });
    sailTo(screen, until, finds, { lampAt: until - 2.5, holdAt: until - 3.5 });
  } else if (shot === 'wreck') {
    // Black Night: two changes lost, the second wreck happening now
    const second = byStrike[1];
    const until = strikes.get(second.id) + 1;
    const finds = byStrike.slice(2, 6).map((c, i) => [c, 4 + i * 5, i % 2 ? RIGHT : LEFT]);
    sailTo(screen, until, finds, { missAt: { t: 3, x: RIGHT.x + 120, y: RIGHT.y + 90 }, stopWhen: (h) => h.wrecks >= 2 });
  }
  if (params.has('mx')) screen.pointer('move', Number(params.get('mx')), Number(params.get('my')), -1);
  if (params.get('loupe')) screen.state.loupe = true;
  return null;
}
