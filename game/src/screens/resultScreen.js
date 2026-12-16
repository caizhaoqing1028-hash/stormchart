// After a chart: HARBOUR SAFE or HARBOUR CLOSED, the stars, the score and the full log — every
// change by name, charted in gold or lost in red with the ship that struck it.

import { INK, text, panel, button, inside } from '../core/drawKit.js';
import { KINDS, drawKindBadge } from '../kinds/stormChangeKinds.js';
import { countState, starsFor } from '../hunt/huntRules.js';

export function createResultScreen(game) {
  let hunt = null;
  let buttons = {};
  let shownAt = 0;
  let clock = 0;

  return {
    enter({ result }) {
      hunt = result;
      shownAt = clock;
    },
    update(dt) {
      clock += dt;
    },
    pointer(type, x, y, btn) {
      if (type !== 'down' || btn !== 0) return;
      if (inside(buttons.again, x, y)) game.playChart(hunt.chart.index);
      else if (inside(buttons.next, x, y)) game.playChart((hunt.chart.index + 1) % game.charts.length);
      else if (inside(buttons.room, x, y)) game.go('chartRoom');
    },
    key(e, down) {
      if (!down) return;
      if (e.code === 'Enter' || e.code === 'KeyN') game.playChart((hunt.chart.index + 1) % game.charts.length);
      if (e.code === 'KeyR') game.playChart(hunt.chart.index);
      if (e.code === 'Escape') game.go('chartRoom');
    },
    draw(ctx) {
      ctx.fillStyle = INK.night;
      ctx.fillRect(0, 0, 1280, 800);
      const safe = !hunt.closed;
      const stars = starsFor(hunt);
      const ch = hunt.chart;
      text(ctx, safe ? 'HARBOUR SAFE' : 'HARBOUR CLOSED', 640, 108, { size: 84, align: 'center', color: safe ? INK.safe : INK.wreck, weight: '900', shadow: true });
      text(ctx, `${ch.name} · Set ${ch.set.roman} ${ch.set.name} · chart ${ch.number} of 12`, 640, 146, { size: 20, align: 'center', color: INK.foam, weight: '700' });
      const age = clock - shownAt;
      for (let k = 0; k < 3; k++) {
        const on = k < stars && age > 0.3 + k * 0.25;
        text(ctx, '★', 560 + k * 80, 222, { size: 64, align: 'center', color: on ? INK.brass : 'rgba(255,255,255,0.15)' });
      }
      const found = countState(hunt, 'found');
      const lost = countState(hunt, 'lost');
      text(ctx, `${found} charted · ${lost} lost · ${hunt.falseSightings} false sightings · ${hunt.hintsUsed} lamp${hunt.hintsUsed === 1 ? '' : 's'} lit · score ${hunt.score}`,
        640, 266, { size: 20, align: 'center', color: INK.mist, weight: '700' });
      panel(ctx, 140, 290, 1000, 380);
      text(ctx, 'THE HARBOUR LOG', 164, 322, { size: 16, color: INK.brass, weight: '800' });
      const rows = [...hunt.order, ...ch.changes.filter((c) => hunt.state.get(c.id) === 'open').map((c) => ({ change: c, result: 'open' }))];
      rows.forEach((e, i) => {
        const col = i < 6 ? 0 : 1;
        const y = 356 + (i % 6) * 50;
        const x = 164 + col * 490;
        const k = KINDS[e.change.kind];
        drawKindBadge(ctx, e.change.kind, x + 14, y - 6, 13);
        const tag = e.result === 'lost' ? `LOST · ${k.title}` : e.result === 'open' ? `UNCHARTED · ${k.title}` : `CHARTED · ${k.title}`;
        text(ctx, tag, x + 36, y - 8, { size: 13, color: e.result === 'lost' ? INK.wreck : e.result === 'open' ? INK.mist : k.hue, weight: '800' });
        text(ctx, e.change.what, x + 36, y + 12, { size: 17, color: e.result === 'lost' ? '#f3a597' : INK.foam, weight: '700', maxWidth: 440 });
        if (e.result === 'lost') text(ctx, `struck by the ${e.ship.name}`, x + 450, y - 8, { size: 12, align: 'right', color: INK.wreck, weight: '700' });
      });
      buttons.again = button(ctx, 'SAIL IT AGAIN', 330, 702, 200, 52, { key: 'R', size: 16 });
      buttons.next = button(ctx, 'NEXT CHART', 545, 702, 200, 52, { key: '↵', size: 16, hot: true });
      buttons.room = button(ctx, 'CHART ROOM', 760, 702, 200, 52, { key: 'Esc', size: 16 });
    },
  };
}
