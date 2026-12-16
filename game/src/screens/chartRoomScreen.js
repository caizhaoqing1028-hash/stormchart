// The chart room: the whole voyage on one wall. Six sets down the side, twelve charts across, each
// a thumbnail of its harbour with its change count and the stars you earned. Click one to sail it.

import { INK, text, panel, button, inside } from '../core/drawKit.js';
import { SETS, CHARTS_PER_SET, voyageTotals } from '../charts/chartDeck.js';
import { loadImage, chartSrc } from '../charts/tonightFromPatches.js';
import { totalStars } from '../save/voyageProgress.js';

const GRID_X = 262;
const GRID_Y = 112;
const CELL_W = 82;
const CELL_H = 80;
const THUMB_W = 72;
const THUMB_H = 64;

export function createChartRoomScreen(game) {
  const thumbs = new Map();
  let buttons = {};
  let hover = -1;

  function cellRect(i) {
    const si = Math.floor(i / CHARTS_PER_SET);
    const j = i % CHARTS_PER_SET;
    return { x: GRID_X + j * CELL_W, y: GRID_Y + si * CELL_H, w: THUMB_W, h: THUMB_H };
  }

  return {
    async enter() {
      await Promise.all(game.views.map(async (v) => thumbs.set(v.id, await loadImage(chartSrc(v)))));
    },
    update() {},
    pointer(type, x, y, btn) {
      if (type === 'move') {
        hover = game.charts.findIndex((_, i) => inside(cellRect(i), x, y));
        return;
      }
      if (type !== 'down' || btn !== 0) return;
      const i = game.charts.findIndex((_, k) => inside(cellRect(k), x, y));
      if (i >= 0) return game.playChart(i);
      if (inside(buttons.almanac, x, y)) return game.go('almanac');
      if (inside(buttons.title, x, y)) return game.go('title');
    },
    key(e, down) {
      if (!down) return;
      if (e.code === 'Escape') game.go('title');
      if (e.code === 'KeyA') game.go('almanac');
    },
    draw(ctx) {
      ctx.fillStyle = INK.night;
      ctx.fillRect(0, 0, 1280, 800);
      const totals = voyageTotals(game.charts, game.views);
      text(ctx, 'THE CHART ROOM', 24, 52, { size: 40, color: INK.brass, weight: '700', font: 'Georgia, serif' });
      text(ctx, `${totals.charts} CHARTS · ${totals.views} HARBOUR VIEWS · ${totals.dealt.toLocaleString('en')} CHANGES TO CHART · ${totals.kinds} KINDS`, 1256, 44,
        { size: 21, color: INK.foam, weight: '800', align: 'right' });
      text(ctx, `${totals.proven} distinct storm changes, each rendered and pixel-checked · ${totalStars(game.progress)} of ${totals.charts * 3} stars won`, 1256, 70,
        { size: 15, color: INK.mist, weight: '600', align: 'right' });
      text(ctx, 'each set down the wall: more changes, smaller and darker, less time for each, less lamp oil', 1256, 92, { size: 14, color: INK.mist, weight: '500', align: 'right' });
      SETS.forEach((set, si) => {
        const y = GRID_Y + si * CELL_H;
        text(ctx, `SET ${set.roman}`, 24, y + 12, { size: 12, color: INK.mist, weight: '800' });
        text(ctx, set.name, 24, y + 38, { size: 25, color: INK.brass, weight: '700', font: 'Georgia, serif' });
        text(ctx, `${set.changes}`, 236, y + 40, { size: 30, color: INK.foam, weight: '900', align: 'right' });
        text(ctx, 'changes', 236, y + 54, { size: 11, color: INK.mist, weight: '700', align: 'right' });
        const how = set.fog ? 'sea fog: clear only round the ships' : `${set.light.join(' & ')} · a ship every ${set.stagger}s`;
        text(ctx, `${how} · ${set.oil} oil`, 24, y + 60, { size: 12, color: set.fog ? INK.beam : INK.mist, weight: '600', maxWidth: 160 });
      });
      game.charts.forEach((chart, i) => {
        const r = cellRect(i);
        const img = thumbs.get(chart.view.id);
        if (img) ctx.drawImage(img, r.x, r.y, r.w, r.h);
        if (chart.set.fog) {
          // the fog set's charts wear their fog on the wall too
          const fog = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
          fog.addColorStop(0, 'rgba(205,214,222,0.85)');
          fog.addColorStop(1, 'rgba(185,196,206,0.55)');
          ctx.fillStyle = fog;
          ctx.fillRect(r.x, r.y, r.w, r.h);
        }
        ctx.lineWidth = hover === i ? 3 : 1.5;
        ctx.strokeStyle = hover === i ? INK.foam : INK.brassDim;
        ctx.strokeRect(r.x, r.y, r.w, r.h);
        ctx.fillStyle = 'rgba(8,18,28,0.85)';
        ctx.fillRect(r.x + r.w - 22, r.y + 2, 20, 16);
        text(ctx, String(chart.changes.length), r.x + r.w - 12, r.y + 15, { size: 12, align: 'center', color: INK.brass, weight: '800' });
        const stars = game.progress.stars[i] || 0;
        for (let k = 0; k < 3; k++) {
          text(ctx, '★', r.x + 13 + k * 16, r.y + r.h + 14, { size: 13, align: 'center', color: k < stars ? INK.brass : 'rgba(255,255,255,0.18)' });
        }
      });
      buttons.almanac = button(ctx, 'THE STORM ALMANAC', 860, 756, 240, 38, { key: 'A', size: 15 });
      buttons.title = button(ctx, 'HARBOUR', 1112, 756, 150, 38, { key: 'Esc', size: 15 });
      if (hover >= 0) {
        const c = game.charts[hover];
        panel(ctx, 24, 756, 820, 38);
        text(ctx, `${c.name} · Set ${c.set.roman} chart ${c.number} · ${c.changes.length} changes · ${c.view.routes.length} ships · ${c.set.oil} oil — click to sail`, 40, 781,
          { size: 16, color: INK.foam, weight: '700' });
      }
    },
  };
}
