// The harbour at the title: the game's name, what it asks of you, and the way in.

import { INK, text, button, inside, panel } from '../core/drawKit.js';
import { loadImage, chartSrc } from '../charts/tonightFromPatches.js';
import { voyageTotals } from '../charts/chartDeck.js';
import { nextChartIndex } from '../save/voyageProgress.js';

export function createTitleScreen(game) {
  let backdrop = null;
  let buttons = {};
  let clock = 0;

  return {
    async enter() {
      const view = game.views.find((v) => v.light === 'dusk') || game.views[0];
      backdrop = await loadImage(chartSrc(view));
    },
    update(dt) {
      clock += dt;
    },
    pointer(type, x, y, btn) {
      if (type !== 'down' || btn !== 0) return;
      if (inside(buttons.sail, x, y)) game.playChart(nextChartIndex(game.progress, game.charts.length));
      else if (inside(buttons.room, x, y)) game.go('chartRoom');
      else if (inside(buttons.almanac, x, y)) game.go('almanac');
    },
    key(e, down) {
      if (!down) return;
      if (e.code === 'Enter' || e.code === 'Space') game.playChart(nextChartIndex(game.progress, game.charts.length));
      if (e.code === 'KeyC') game.go('chartRoom');
      if (e.code === 'KeyA') game.go('almanac');
    },
    draw(ctx) {
      ctx.fillStyle = INK.night;
      ctx.fillRect(0, 0, 1280, 800);
      if (backdrop) {
        const drift = Math.sin(clock * 0.1) * 12;
        const h = (1360 * backdrop.height) / backdrop.width;
        ctx.drawImage(backdrop, -40 + drift, (800 - h) * 0.45, 1360, h);
      }
      const g = ctx.createLinearGradient(0, 0, 760, 0);
      g.addColorStop(0, 'rgba(6,14,22,0.95)');
      g.addColorStop(1, 'rgba(6,14,22,0.1)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 1280, 800);
      text(ctx, 'STORMCHART', 70, 190, { size: 104, color: INK.brass, weight: '700', font: 'Georgia, serif', shadow: true });
      text(ctx, 'The storm moved the harbour in the night.', 74, 250, { size: 28, color: INK.foam, weight: '700' });
      text(ctx, 'Chart every change before the ships come in.', 74, 288, { size: 28, color: INK.foam, weight: '700' });
      const t = voyageTotals(game.charts, game.views);
      const lines = [
        ['THE CHART', 'is the harbour before the storm; TONIGHT is after it.'],
        ['SHIPS', 'sail in on drawn courses: a change they pass uncharted wrecks them.'],
        ['A WRECKED CHANGE', 'is lost for good. Three wrecks close the harbour.'],
        ['THE LIGHTHOUSE', 'burns oil to light the change in most danger.'],
      ];
      panel(ctx, 70, 318, 660, 176);
      lines.forEach(([a, b], i) => {
        text(ctx, a, 90, 352 + i * 38, { size: 17, color: INK.brass, weight: '900' });
        const w = ctx.measureText(a).width;
        text(ctx, b, 100 + w, 352 + i * 38, { size: 17, color: INK.foam, weight: '600', maxWidth: 620 - w });
      });
      text(ctx, `${t.charts} charts · ${t.views} harbour views · ${t.dealt.toLocaleString('en')} changes · ${t.kinds} kinds of change`, 74, 528,
        { size: 18, color: INK.mist, weight: '700' });
      buttons.sail = button(ctx, 'SET SAIL', 70, 560, 260, 62, { key: '↵', size: 24, hot: true });
      buttons.room = button(ctx, 'THE CHART ROOM', 70, 636, 260, 50, { key: 'C', size: 17 });
      buttons.almanac = button(ctx, 'THE STORM ALMANAC', 70, 698, 260, 50, { key: 'A', size: 17 });
      text(ctx, 'mouse: chart a change · H: lighthouse · S: hold a ship · Z / right button: twin loupe · P: pause · M: sound', 360, 730, { size: 14, color: INK.mist, weight: '600' });
    },
  };
}
