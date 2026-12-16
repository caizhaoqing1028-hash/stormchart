// The Storm Almanac: the twelve kinds of change, each shown with a real example cut from a harbour
// in the game — the chart on the left of the card, tonight on the right — and how many of that
// kind the voyage holds.

import { INK, text, panel, button, inside } from '../core/drawKit.js';
import { KINDS, KIND_ORDER, drawKindBadge } from '../kinds/stormChangeKinds.js';
import { loadImage, chartSrc, patchSrc, cropPair } from '../charts/tonightFromPatches.js';
import { harbourName } from '../charts/chartDeck.js';

const CARD_W = 300;
const CARD_H = 196;

/** Pick each kind's clearest example: a mid-sized, high-contrast change of that kind, by daylight if possible. */
function examples(views) {
  const best = {};
  for (const v of views) {
    for (const c of v.changes) {
      const score = ((0.5 + c.contrast) / (1 + Math.abs(Math.log(c.area / 1400)))) * (v.light === 'night' ? 0.6 : 1);
      if (!best[c.kind] || score > best[c.kind].score) best[c.kind] = { view: v, change: c, score };
    }
  }
  return best;
}

export function createAlmanacScreen(game) {
  let cards = [];
  let buttons = {};
  let counts = {};

  return {
    async enter() {
      counts = {};
      for (const chart of game.charts) for (const c of chart.changes) counts[c.kind] = (counts[c.kind] || 0) + 1;
      const ex = examples(game.views);
      cards = await Promise.all(KIND_ORDER.map(async (kind) => {
        const e = ex[kind];
        if (!e) return { kind };
        const [base, patch] = await Promise.all([loadImage(chartSrc(e.view)), loadImage(patchSrc(e.view, e.change))]);
        return { kind, ...e, base, patch };
      }));
    },
    update() {},
    pointer(type, x, y, btn) {
      if (type !== 'down' || btn !== 0) return;
      if (inside(buttons.back, x, y)) game.go('chartRoom');
    },
    key(e, down) {
      if (down && (e.code === 'Escape' || e.code === 'KeyA')) game.go('chartRoom');
    },
    draw(ctx) {
      ctx.fillStyle = INK.night;
      ctx.fillRect(0, 0, 1280, 800);
      text(ctx, 'THE STORM ALMANAC', 24, 52, { size: 40, color: INK.brass, weight: '700', font: 'Georgia, serif' });
      const total = Object.values(counts).reduce((a, b) => a + b, 0);
      text(ctx, `12 KINDS OF STORM CHANGE · ${total.toLocaleString('en')} IN THE VOYAGE`, 1256, 40, { size: 20, align: 'right', color: INK.foam, weight: '800' });
      text(ctx, 'every card is cut from a real chart: the harbour before the storm, then tonight', 1256, 64, { size: 15, align: 'right', color: INK.mist, weight: '600' });
      cards.forEach((card, i) => {
        const col = i % 4;
        const row = Math.floor(i / 4);
        const x = 24 + col * (CARD_W + 10);
        const y = 84 + row * (CARD_H + 10);
        drawCard(ctx, card, x, y);
      });
      buttons.back = button(ctx, 'CHART ROOM', 1110, 752, 150, 40, { key: 'Esc', size: 15 });
    },
  };

  function drawCard(ctx, card, x, y) {
    const k = KINDS[card.kind];
    panel(ctx, x, y, CARD_W, CARD_H, { stroke: k.hue, line: 2 });
    drawKindBadge(ctx, card.kind, x + 20, y + 20, 12);
    text(ctx, `${k.n} · ${k.title}`, x + 40, y + 27, { size: 18, color: k.hue, weight: '900' });
    text(ctx, `×${counts[card.kind] || 0}`, x + CARD_W - 12, y + 27, { size: 15, align: 'right', color: INK.foam, weight: '800' });
    if (!card.change) {
      text(ctx, 'none in these harbours yet', x + 16, y + 100, { size: 14, color: INK.mist });
      return;
    }
    const pair = { chart: { width: card.view.w, height: card.view.h } };
    const r = cropPair(pair, card.change, 22, 1.3);
    const cw = 136;
    const chh = cw / 1.3;
    const top = y + 40;
    for (const [dx, withPatch] of [[12, false], [CARD_W - 12 - cw, true]]) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x + dx, top, cw, chh);
      ctx.clip();
      const sx = cw / r.w;
      ctx.drawImage(card.base, r.x, r.y, r.w, r.h, x + dx, top, cw, chh);
      if (withPatch) {
        ctx.drawImage(card.patch, x + dx + (card.change.x - r.x) * sx, top + (card.change.y - r.y) * sx, card.change.w * sx, card.change.h * sx);
      }
      // ring the change on both halves, kept inside the cut
      ctx.strokeStyle = k.hue;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x + dx + (card.change.cx - r.x) * sx, top + (card.change.cy - r.y) * sx, Math.min(chh * 0.46, Math.max(card.change.w, card.change.h) * sx * 0.62 + 4), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = withPatch ? '#7fb8d0' : INK.brass;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + dx, top, cw, chh);
      text(ctx, withPatch ? 'TONIGHT' : 'CHART', x + dx + 4, top + chh - 5, { size: 10, color: INK.foam, weight: '800', shadow: true });
    }
    text(ctx, '→', x + CARD_W / 2, top + chh / 2 + 6, { size: 18, align: 'center', color: INK.mist });
    text(ctx, card.change.what, x + CARD_W / 2, y + CARD_H - 30, { size: 14, align: 'center', color: INK.foam, weight: '700', maxWidth: CARD_W - 20 });
    text(ctx, `${harbourName(card.view)} · ${k.lore}`, x + CARD_W / 2, y + CARD_H - 11, { size: 12, align: 'center', color: INK.mist, weight: '500', maxWidth: CARD_W - 20 });
  }
}
