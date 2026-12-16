// STORMCHART boots here: build the voyage from the baked harbour views, wire the canvas, the
// mouse and the keys to whichever screen is showing, and run the clock.

import { createHuntScreen } from './screens/huntScreen.js';
import { createChartRoomScreen } from './screens/chartRoomScreen.js';
import { createAlmanacScreen } from './screens/almanacScreen.js';
import { createResultScreen } from './screens/resultScreen.js';
import { createTitleScreen } from './screens/titleScreen.js';
import { buildVoyage, voyageTotals } from './charts/chartDeck.js';
import { loadProgress, recordChart } from './save/voyageProgress.js';
import { starsFor } from './hunt/huntRules.js';
import { stagePhotograph } from './shots/stagedPhotographs.js';
import { HARBOUR_VIEWS } from './data/harbourViews.js';

const canvas = document.getElementById('harbour');
const ctx = canvas.getContext('2d');

const game = {
  views: HARBOUR_VIEWS,
  charts: buildVoyage(HARBOUR_VIEWS),
  progress: loadProgress(),
  screens: {},
  current: null,
  async go(name, params = {}) {
    const next = game.screens[name];
    game.current = null;
    await next.enter(params);
    game.current = next;
  },
  playChart(index) {
    return game.go('hunt', { chart: game.charts[index] });
  },
  finishChart(hunt) {
    recordChart(game.progress, hunt.chart.index, starsFor(hunt), hunt.score);
    game.go('result', { result: hunt });
  },
};

game.totals = voyageTotals(game.charts, game.views);
game.screens.title = createTitleScreen(game);
game.screens.chartRoom = createChartRoomScreen(game);
game.screens.almanac = createAlmanacScreen(game);
game.screens.hunt = createHuntScreen(game);
game.screens.result = createResultScreen(game);

function canvasPoint(e) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * canvas.width, y: ((e.clientY - r.top) / r.height) * canvas.height };
}

canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  const p = canvasPoint(e);
  game.current?.pointer('down', p.x, p.y, e.button);
});
canvas.addEventListener('pointerup', (e) => {
  const p = canvasPoint(e);
  game.current?.pointer('up', p.x, p.y, e.button);
});
canvas.addEventListener('pointermove', (e) => {
  const p = canvasPoint(e);
  game.current?.pointer('move', p.x, p.y, -1);
});
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  game.current?.key(e, true);
});
window.addEventListener('keyup', (e) => game.current?.key(e, false));

let last = performance.now();
let frozen = false;
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (t - last) / 1000);
  last = t;
  const screen = game.current;
  if (!screen) return;
  if (!frozen) screen.update(dt);
  // update may have sailed on to another screen; draw only the one still showing
  if (game.current === screen) screen.draw(ctx);
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (params.get('proof') === 'fairness') {
  import('./proof/fairnessProof.js').then((m) => m.proveFairness(game, ctx));
} else if (shot) {
  // a staged photograph: the real screens and rules, played by a scripted pilot to a set moment
  stagePhotograph(game, shot, params).then(() => {
    frozen = true;
    document.title = `ready:${shot}`;
  });
} else if (params.has('chart')) {
  game.playChart(Number(params.get('chart')));
} else {
  game.go('title');
}
if (params.get('proof') !== 'fairness') requestAnimationFrame(frame);
