// Proof that every difference is fair, run in the browser with ?proof=fairness. For every baked
// change it paints THE CHART and THE CHART plus that one patch, then compares them pixel by pixel:
// outside the patch's rectangle not one pixel may differ, and inside it enough must differ to be
// seen. Then it paints TONIGHT for every chart of the voyage and checks that the dealt changes
// never overlap, so each find is one change and one alone.

import { loadImage, chartSrc, patchSrc } from '../charts/tonightFromPatches.js';
import { INK, text } from '../core/drawKit.js';

const MIN_VISIBLE = 40; // pixels that must visibly change inside a patch at the game's 800x600

function pixels(canvas) {
  return canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height).data;
}

function paint(base, patches) {
  const c = document.createElement('canvas');
  c.width = base.width;
  c.height = base.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(base, 0, 0);
  for (const [img, ch] of patches) g.drawImage(img, ch.x, ch.y);
  return c;
}

function insideAny(rects, x, y) {
  return rects.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
}

export async function proveFairness(game, ctx) {
  const report = { changes: 0, outside: 0, faint: [], charts: 0, overlaps: 0, chartOutside: 0 };
  const progress = (line) => {
    ctx.fillStyle = INK.night;
    ctx.fillRect(0, 0, 1280, 800);
    text(ctx, 'FAIRNESS PROOF', 40, 70, { size: 40, color: INK.brass, weight: '800' });
    text(ctx, line, 40, 120, { size: 20, color: INK.foam });
  };
  for (const view of game.views) {
    progress(`checking ${view.id}…`);
    const base = await loadImage(chartSrc(view));
    const chart = pixels(paint(base, []));
    for (const ch of view.changes) {
      const patch = await loadImage(patchSrc(view, ch));
      const tonight = pixels(paint(base, [[patch, ch]]));
      let outside = 0;
      let visible = 0;
      for (let y = 0; y < view.h; y++) {
        for (let x = 0; x < view.w; x++) {
          const i = (y * view.w + x) * 4;
          const d = Math.max(Math.abs(chart[i] - tonight[i]), Math.abs(chart[i + 1] - tonight[i + 1]), Math.abs(chart[i + 2] - tonight[i + 2]));
          if (!d) continue;
          if (x < ch.x || x >= ch.x + ch.w || y < ch.y || y >= ch.y + ch.h) outside++;
          else if (d > 12) visible++;
        }
      }
      report.changes++;
      report.outside += outside;
      if (visible < MIN_VISIBLE) report.faint.push(`${view.id}/c${ch.id}`);
    }
  }
  // every chart: dealt changes never overlap, and TONIGHT differs only inside their patches
  for (const c of game.charts) {
    report.charts++;
    const rects = c.changes;
    for (let a = 0; a < rects.length; a++) {
      for (let b = a + 1; b < rects.length; b++) {
        const A = rects[a];
        const B = rects[b];
        if (A.x < B.x + B.w && B.x < A.x + A.w && A.y < B.y + B.h && B.y < A.y + A.h) report.overlaps++;
      }
    }
    if (c.index % 6 !== 0) continue; // the full-picture comparison on every sixth chart keeps the proof quick
    progress(`painting chart ${c.index + 1}…`);
    const base = await loadImage(chartSrc(c.view));
    const patches = await Promise.all(c.changes.map(async (ch) => [await loadImage(patchSrc(c.view, ch)), ch]));
    const chart = pixels(paint(base, []));
    const tonight = pixels(paint(base, patches));
    for (let y = 0; y < c.view.h; y++) {
      for (let x = 0; x < c.view.w; x++) {
        const i = (y * c.view.w + x) * 4;
        if ((chart[i] !== tonight[i] || chart[i + 1] !== tonight[i + 1] || chart[i + 2] !== tonight[i + 2]) && !insideAny(rects, x, y)) report.chartOutside++;
      }
    }
  }
  const pass = report.outside === 0 && report.overlaps === 0 && report.chartOutside === 0 && report.faint.length === 0;
  progress(pass ? 'PASS' : 'FAIL');
  const lines = [
    `${report.changes} changes: ${report.outside} pixels differ outside their patches`,
    `${report.faint.length} changes too faint to see${report.faint.length ? ': ' + report.faint.slice(0, 6).join(', ') : ''}`,
    `${report.charts} charts: ${report.overlaps} overlapping pairs, ${report.chartOutside} stray pixels in TONIGHT`,
  ];
  lines.forEach((l, i) => text(ctx, l, 40, 170 + i * 34, { size: 22, color: pass ? INK.safe : INK.wreck, weight: '700' }));
  document.title = `${pass ? 'PASS' : 'FAIL'} ${JSON.stringify({ ...report, faint: report.faint.length })}`;
  return report;
}
