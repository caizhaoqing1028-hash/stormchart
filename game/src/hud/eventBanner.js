// Big words across the panels when something happens: CHARTED, WRECK, FALSE SIGHTING, LAMP LIT.
// They are at least 72 pixels tall so they still read when the frame is shrunk to a thumbnail.

import { INK, text, textWidth } from '../core/drawKit.js';

export function createBanners() {
  return [];
}

export function pushBanner(banners, now, big, small, colour) {
  banners.push({ at: now, big, small, colour });
  while (banners.length > 1) banners.shift();
}

export function drawBanners(ctx, banners, now, cx, cy) {
  const live = banners.filter((b) => now - b.at < 1.9);
  live.forEach((b, i) => {
    const age = now - b.at;
    const inT = Math.min(1, age / 0.18);
    const out = age > 1.5 ? 1 - (age - 1.5) / 0.4 : 1;
    const scale = 0.8 + 0.2 * easeOutBack(inT);
    const y = cy + i * 108 - (live.length - 1) * 54;
    ctx.save();
    ctx.globalAlpha = Math.max(0, out);
    const w = Math.max(textWidth(ctx, b.big, 76, '900'), textWidth(ctx, b.small, 24, '700')) + 80;
    ctx.fillStyle = 'rgba(6,14,22,0.78)';
    ctx.fillRect(cx - w / 2, y - 74, w, 112);
    ctx.fillStyle = b.colour;
    ctx.fillRect(cx - w / 2, y - 74, w, 5);
    ctx.translate(cx, y);
    ctx.scale(scale, scale);
    text(ctx, b.big, 0, 0, { size: 76, align: 'center', color: b.colour, weight: '900', shadow: true });
    text(ctx, b.small, 0, 30, { size: 24, align: 'center', color: INK.foam, weight: '700' });
    ctx.restore();
  });
}

function easeOutBack(t) {
  const c = 1.70158;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
}
