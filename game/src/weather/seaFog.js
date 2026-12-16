// Weather for the later sets. FOG lies over both panels alike, thinning only round each ship's
// lantern and wherever the lighthouse beam falls, so the hunt follows the ships. The same veil is
// drawn on THE CHART and TONIGHT, so it never hides a difference on one side only. The twin loupe
// is a spyglass and sees through it.

import { pointAt } from '../ships/shipsOnCourse.js';

const veil = document.createElement('canvas');

export function hasFog(chart) {
  return !!chart.set.fog;
}

/** Draw the fog over one panel. `clear` lists extra clear spots in view pixels ({x, y, r}). */
export function drawSeaFog(ctx, box, ships, now, map, scale, clear = []) {
  if (veil.width !== box.w || veil.height !== box.h) {
    veil.width = box.w;
    veil.height = box.h;
  }
  const g = veil.getContext('2d');
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, box.w, box.h);
  // a drifting bank of grey, thicker towards the top of the picture
  const grad = g.createLinearGradient(0, 0, 0, box.h);
  grad.addColorStop(0, 'rgba(196,206,214,0.86)');
  grad.addColorStop(1, 'rgba(176,188,198,0.72)');
  g.fillStyle = grad;
  g.fillRect(0, 0, box.w, box.h);
  for (let i = 0; i < 7; i++) {
    const x = ((i * 173 + now * 9) % (box.w + 200)) - 100;
    const y = (i * 61) % box.h;
    const puff = g.createRadialGradient(x, y, 10, x, y, 140);
    puff.addColorStop(0, 'rgba(225,232,238,0.35)');
    puff.addColorStop(1, 'rgba(225,232,238,0)');
    g.fillStyle = puff;
    g.fillRect(x - 140, y - 140, 280, 280);
  }
  // lanterns and the beam burn holes in it
  g.globalCompositeOperation = 'destination-out';
  const holes = [...clear];
  for (const ship of ships) {
    if (now < ship.depart - 6 || ship.docked) continue;
    const q = pointAt(ship.course, ship.progress);
    // a ship about to sail shows her lantern at the harbour mouth, smaller until she gets under way
    holes.push({ x: q.x, y: q.y, r: now < ship.depart ? 90 : 150 });
  }
  for (const h of holes) {
    const p = map(h.x, h.y);
    const px = p.x - box.x;
    const py = p.y - box.y;
    const r = h.r * scale;
    const hole = g.createRadialGradient(px, py, r * 0.35, px, py, r);
    hole.addColorStop(0, 'rgba(0,0,0,1)');
    hole.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = hole;
    g.beginPath();
    g.arc(px, py, r, 0, Math.PI * 2);
    g.fill();
  }
  ctx.drawImage(veil, box.x, box.y);
}
