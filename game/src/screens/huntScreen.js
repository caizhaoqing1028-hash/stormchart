// The hunt: THE CHART on the left, TONIGHT on the right, the fleet sailing in on TONIGHT, and the
// log, the counter and the fleet board underneath. Click a change in either panel to chart it.
// H burns lamp oil for the lighthouse; hold Z (or the right button) for the twin loupe.

import { INK, text, panel, button, inside, formatClock } from '../core/drawKit.js';
import { paintChartAndTonight } from '../charts/tonightFromPatches.js';
import { startHunt, sightAt, tickHunt, lightTheLamp, signalHold, isOpen, WRECKS_TO_CLOSE, FALSE_SIGHTING_SURGE, HOLD_SECONDS } from '../hunt/huntRules.js';
import { drawCourses, openHazardsAhead, nextStrikeIn, DANGER_SECONDS } from '../ships/shipsOnCourse.js';
import { aimBeam, beamAlive, drawBeam, drawBeamLabel } from '../hints/lighthouseBeam.js';
import { createMarks, markFound, markLost, markMiss, drawMarks, pruneMarks } from '../feel/buoyMark.js';
import * as sound from '../feel/harbourSounds.js';
import { drawHarbourLog } from '../hud/harbourLog.js';
import { drawRemainingCounter, drawChangeSlots } from '../hud/remainingCounter.js';
import { createBanners, pushBanner, drawBanners } from '../hud/eventBanner.js';
import { KINDS } from '../kinds/stormChangeKinds.js';
import { hasFog, drawSeaFog } from '../weather/seaFog.js';

export const PANEL_W = 616;
export const PANEL_H = 462;
export const LEFT = { x: 16, y: 66, w: PANEL_W, h: PANEL_H };
export const RIGHT = { x: 648, y: 66, w: PANEL_W, h: PANEL_H };
const LOUPE_R = 92;
const LOUPE_ZOOM = 2.3;

export function createHuntScreen(game) {
  const s = {
    hunt: null,
    pair: null,
    marks: createMarks(),
    banners: createBanners(),
    beam: null,
    loupe: null,
    mouse: { x: 0, y: 0 },
    paused: false,
    ready: false,
    endAt: null,
    buttons: {},
    shipSailed: new Set(),
  };

  function scaleOf() {
    return PANEL_W / s.hunt.chart.view.w;
  }

  function mapper(box) {
    const k = scaleOf();
    return (x, y) => ({ x: box.x + x * k, y: box.y + y * k });
  }

  function toView(box, px, py) {
    const k = scaleOf();
    return { x: (px - box.x) / k, y: (py - box.y) / k };
  }

  function lampPoint(box) {
    const v = s.hunt.chart.view;
    const mirrored = v.seed % 2 === 0;
    return mapper(box)(mirrored ? v.w * 0.93 : v.w * 0.07, v.h * 0.08);
  }

  function handleEvent(ev) {
    const now = s.hunt.now;
    if (ev.type === 'found') {
      markFound(s.marks, ev.change, now, s.hunt.order.length, `+${ev.gain} · ${Math.max(0, Math.floor(ev.margin))}s to spare`);
      sound.bellForFind(ev.chain);
      const k = KINDS[ev.change.kind];
      const chain = ev.chain > 1 ? `  ·  CHAIN ×${Math.min(ev.chain, 4)}` : '';
      pushBanner(s.banners, now, 'CHARTED!', `${k.title}: ${ev.change.what}${chain}`, INK.brass);
    } else if (ev.type === 'false') {
      markMiss(s.marks, ev.x, ev.y, now);
      sound.falseThud();
      pushBanner(s.banners, now, 'FALSE SIGHTING', `nothing changed there — every ship surges ${FALSE_SIGHTING_SURGE}s closer`, INK.signal);
    } else if (ev.type === 'wreck') {
      markLost(s.marks, ev.change, now, ev.ship);
      sound.timberCrack();
      pushBanner(s.banners, now, 'WRECK!', `${ev.ship.name} struck it: ${ev.change.what} · ${ev.wrecks} of ${WRECKS_TO_CLOSE}`, INK.wreck);
    } else if (ev.type === 'safe') {
      sound.harbourSafe();
      pushBanner(s.banners, now, 'HARBOUR SAFE', 'every change charted or struck — the fleet is in', INK.safe);
      s.endAt = now + 1.8;
    } else if (ev.type === 'closed') {
      sound.harbourClosed();
      pushBanner(s.banners, now, 'HARBOUR CLOSED', `${WRECKS_TO_CLOSE} wrecks — the harbour master shuts the port`, INK.wreck);
      s.endAt = now + 2.2;
    }
  }

  function useLamp() {
    if (!s.hunt || s.hunt.over) return;
    const urgent = lightTheLamp(s.hunt);
    if (!urgent) {
      pushBanner(s.banners, s.hunt.now, 'NO OIL', 'the lamp is dry for this chart', INK.mist);
      return;
    }
    s.beam = aimBeam(urgent, s.hunt.now, s.hunt.chart.seed);
    sound.lampLit();
  }

  function useHold() {
    if (!s.hunt || s.hunt.over) return;
    const ship = signalHold(s.hunt);
    if (!ship) {
      pushBanner(s.banners, s.hunt.now, s.hunt.holds ? 'NO SHIP TO HOLD' : 'FLAG SPENT', s.hunt.holds ? 'no ship under way is closing on an uncharted change' : 'one hold signal a chart', INK.mist);
      return;
    }
    sound.foghorn();
    pushBanner(s.banners, s.hunt.now, 'HOLD!', `${ship.name} drops anchor for ${HOLD_SECONDS}s — chart what lies ahead of her`, ship.colour);
  }

  const screen = {
    async enter({ chart }) {
      s.ready = false;
      s.hunt = startHunt(chart);
      s.marks = createMarks();
      s.banners = createBanners();
      s.beam = null;
      s.endAt = null;
      s.paused = false;
      s.shipSailed = new Set();
      s.pair = await paintChartAndTonight(chart.view, chart.changes);
      s.ready = true;
    },
    get hunt() {
      return s.hunt;
    },
    get state() {
      return s;
    },
    sight(px, py) {
      const box = inside(LEFT, px, py) ? LEFT : inside(RIGHT, px, py) ? RIGHT : null;
      if (!box) return null;
      const v = toView(box, px, py);
      const ev = sightAt(s.hunt, v.x, v.y);
      if (ev && ev.type !== 'again') handleEvent(ev);
      return ev;
    },
    useLamp,
    useHold,
    update(dt) {
      if (!s.ready || s.paused) return;
      if (s.hunt.over) {
        // the last change charted by hand ends the hunt as surely as the last ship docking
        if (s.endAt === null) handleEvent({ type: s.hunt.closed ? 'closed' : 'safe' });
        s.hunt.now += dt;
        if (s.endAt !== null && s.hunt.now >= s.endAt) game.finishChart(s.hunt);
        return;
      }
      for (const ev of tickHunt(s.hunt, dt)) handleEvent(ev);
      for (const ship of s.hunt.ships) {
        if (s.hunt.now >= ship.depart && !s.shipSailed.has(ship)) {
          s.shipSailed.add(ship);
          sound.foghorn();
          pushBanner(s.banners, s.hunt.now, `${ship.name} SAILS`, `up the ${ship.courseName} course — chart what lies ahead of her`, ship.colour);
        }
        // a tick each second while a ship closes on an uncharted change
        const strike = nextStrikeIn(ship, s.hunt.now, isOpen(s.hunt));
        if (strike !== null && strike <= DANGER_SECONDS && s.hunt.now >= ship.depart) {
          const sec = Math.ceil(strike);
          if (ship.lastTick !== sec) {
            ship.lastTick = sec;
            sound.tick();
          }
        }
      }
      pruneMarks(s.marks, s.hunt.now);
    },
    pointer(type, x, y, btn) {
      s.mouse = { x, y };
      if (!s.ready) return;
      if (type === 'down' && btn === 2) s.loupe = true;
      if (type === 'up' && btn === 2) s.loupe = false;
      if (type !== 'down' || btn !== 0) return;
      if (inside(s.buttons.lamp, x, y)) return useLamp();
      if (inside(s.buttons.hold, x, y)) return useHold();
      if (inside(s.buttons.loupe, x, y)) { s.loupe = !s.loupe; return; }
      if (inside(s.buttons.leave, x, y)) return game.go('chartRoom');
      if (s.paused || s.hunt.over) return;
      screen.sight(x, y);
    },
    key(e, down) {
      if (e.code === 'KeyZ') s.loupe = down;
      if (!down) return;
      if (e.code === 'KeyH') useLamp();
      if (e.code === 'KeyS') useHold();
      if (e.code === 'KeyP') s.paused = !s.paused;
      if (e.code === 'KeyM') sound.toggleMute();
      if (e.code === 'Escape') game.go('chartRoom');
    },
    draw(ctx) {
      ctx.fillStyle = INK.night;
      ctx.fillRect(0, 0, 1280, 800);
      if (!s.ready) {
        text(ctx, 'Unrolling the chart…', 640, 400, { size: 28, align: 'center', color: INK.mist });
        return;
      }
      drawTopBar(ctx);
      drawPanel(ctx, LEFT, s.pair.chart, 'THE CHART', 'the harbour before the storm', false);
      drawPanel(ctx, RIGHT, s.pair.tonight, 'TONIGHT', 'after the storm — ships inbound', true);
      if (s.loupe) drawLoupe(ctx);
      drawBanners(ctx, s.banners, s.hunt.now, 640, 158);
      drawBottom(ctx);
      if (s.paused) {
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(0, 0, 1280, 800);
        text(ctx, 'PAUSED', 640, 380, { size: 80, align: 'center', color: INK.brass, weight: '900' });
        text(ctx, 'press P to sail on', 640, 420, { size: 22, align: 'center', color: INK.foam });
      }
    },
  };

  function drawTopBar(ctx) {
    const h = s.hunt;
    const ch = h.chart;
    text(ctx, 'STORMCHART', 18, 38, { size: 30, color: INK.brass, weight: '700', font: 'Georgia, serif' });
    text(ctx, `SET ${ch.set.roman} · ${ch.set.name.toUpperCase()} · CHART ${ch.number} OF 12 · VOYAGE CHART ${ch.index + 1} OF ${game.charts.length}`, 262, 26,
      { size: 13, color: INK.mist, weight: '700' });
    text(ctx, `${ch.name} ${ch.view.light === 'day' ? 'by day' : ch.view.light === 'dusk' ? 'at dusk' : 'by night'}: chart ${ch.changes.length} storm changes before the ships hit them`, 262, 48,
      { size: 18, color: INK.foam, weight: '700', maxWidth: 420 });
    // wrecks: three hull tokens, filled red as ships are holed
    text(ctx, `WRECKS ${h.wrecks}/${WRECKS_TO_CLOSE}`, 760, 24, { size: 12, color: h.wrecks ? INK.wreck : INK.mist, weight: '800', align: 'center' });
    for (let i = 0; i < WRECKS_TO_CLOSE; i++) {
      const x = 720 + i * 40;
      const hit = i < h.wrecks;
      ctx.fillStyle = hit ? INK.wreck : 'rgba(255,255,255,0.12)';
      ctx.strokeStyle = hit ? '#ffb0a0' : INK.brassDim;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 15, 34); ctx.lineTo(x + 15, 34); ctx.lineTo(x + 10, 48); ctx.lineTo(x - 10, 48); ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    text(ctx, `SCORE ${h.score}`, 990, 34, { size: 20, color: INK.foam, weight: '800', align: 'right' });
    text(ctx, sound.isMuted() ? 'SOUND OFF · M' : '♪ BELL · FOGHORN · TIMBER  M', 990, 54, { size: 11, color: INK.mist, weight: '700', align: 'right' });
    const last = Math.max(...h.ships.map((sh) => sh.depart + sh.sail)) - h.now;
    text(ctx, 'LAST SHIP DOCKS IN', 1262, 22, { size: 12, color: INK.mist, weight: '800', align: 'right' });
    text(ctx, formatClock(last), 1262, 56, { size: 36, color: last < 20 ? INK.signal : INK.foam, weight: '800', align: 'right' });
  }

  function drawPanel(ctx, box, picture, label, sub, isTonight) {
    const map = mapper(box);
    const k = scaleOf();
    ctx.save();
    ctx.beginPath();
    ctx.rect(box.x, box.y, box.w, box.h);
    ctx.clip();
    ctx.drawImage(picture, box.x, box.y, box.w, box.h);
    const lit = beamAlive(s.beam, s.hunt.now, isOpen(s.hunt));
    if (hasFog(s.hunt.chart)) {
      drawSeaFog(ctx, box, s.hunt.ships, s.hunt.now, map, k, lit ? [{ x: s.beam.x, y: s.beam.y, r: 130 }] : []);
    }
    // courses on both panels, ships only on TONIGHT
    drawCourses(ctx, s.hunt.ships, s.hunt.now, map, k, { showShips: isTonight, isOpen: isOpen(s.hunt) });
    if (lit) {
      const pool = drawBeam(ctx, s.beam, s.hunt.now, map, k, lampPoint(box), box);
      if (isTonight) drawBeamLabel(ctx, s.beam, pool, s.hunt.now);
    }
    drawMarks(ctx, s.marks, s.hunt.now, map, k);
    ctx.restore();
    ctx.lineWidth = 3;
    ctx.strokeStyle = isTonight ? '#7fb8d0' : INK.brass;
    ctx.strokeRect(box.x - 1.5, box.y - 1.5, box.w + 3, box.h + 3);
    // label tab
    const tw = 300;
    panel(ctx, box.x + box.w / 2 - tw / 2, box.y + box.h - 16, tw, 30, { fill: 'rgba(8,18,28,0.95)', stroke: isTonight ? '#7fb8d0' : INK.brass, r: 6 });
    text(ctx, label, box.x + box.w / 2 - tw / 2 + 14, box.y + box.h + 5, { size: 16, color: isTonight ? '#a9dcef' : INK.brass, weight: '800' });
    text(ctx, sub, box.x + box.w / 2 + tw / 2 - 12, box.y + box.h + 5, { size: 12, color: INK.mist, weight: '600', align: 'right' });
  }

  function drawFirstChartTip(ctx, h) {
    const ship = h.ships[0];
    panel(ctx, RIGHT.x + 40, RIGHT.y + RIGHT.h - 110, RIGHT.w - 80, 78, { fill: 'rgba(8,18,28,0.92)', stroke: ship.colour });
    text(ctx, `${ship.name} sails first, up the ${ship.courseName} course.`, RIGHT.x + 60, RIGHT.y + RIGHT.h - 82, { size: 17, color: INK.foam, weight: '800' });
    text(ctx, 'Compare the two pictures along her lit course and click what changed —', RIGHT.x + 60, RIGHT.y + RIGHT.h - 60, { size: 14, color: INK.mist, weight: '600' });
    text(ctx, 'anything she passes uncharted wrecks her.', RIGHT.x + 60, RIGHT.y + RIGHT.h - 42, { size: 14, color: INK.mist, weight: '600' });
  }

  function drawLoupe(ctx) {
    const m = s.mouse;
    const box = inside(LEFT, m.x, m.y) ? LEFT : inside(RIGHT, m.x, m.y) ? RIGHT : null;
    if (!box) return;
    const v = toView(box, m.x, m.y);
    const k = scaleOf();
    for (const [b, pic] of [[LEFT, s.pair.chart], [RIGHT, s.pair.tonight]]) {
      const c = mapper(b)(v.x, v.y);
      const src = LOUPE_R / (k * LOUPE_ZOOM);
      ctx.save();
      ctx.beginPath();
      ctx.arc(c.x, c.y, LOUPE_R, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(pic, v.x - src, v.y - src, src * 2, src * 2, c.x - LOUPE_R, c.y - LOUPE_R, LOUPE_R * 2, LOUPE_R * 2);
      ctx.restore();
      ctx.lineWidth = 5;
      ctx.strokeStyle = INK.brass;
      ctx.beginPath();
      ctx.arc(c.x, c.y, LOUPE_R, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawBottom(ctx) {
    const h = s.hunt;
    drawHarbourLog(ctx, h, { x: 16, y: 548, w: 500, h: 244 }, { lines: 5 });
    drawChangeSlots(ctx, h, 26, 744, Math.min(30, Math.floor(480 / h.chart.changes.length) - 4));
    drawRemainingCounter(ctx, h, { x: 528, y: 548, w: 236, h: 244 }, h.now);
    const t = game.totals;
    text(ctx, `VOYAGE · ${t.charts} CHARTS`, 646, 752, { size: 12, align: 'center', color: INK.brassDim, weight: '800' });
    text(ctx, `${t.dealt.toLocaleString('en')} changes · ${t.kinds} kinds`, 646, 772, { size: 13, align: 'center', color: INK.mist, weight: '700' });
    if (h.chart.index === 0 && h.now < h.ships[0].depart + 4) drawFirstChartTip(ctx, h);
    // the fleet board
    panel(ctx, 776, 548, 488, 182);
    text(ctx, 'THE FLEET', 792, 572, { size: 15, color: INK.brass, weight: '800' });
    text(ctx, 'each ship strikes every uncharted change on her course', 880, 572, { size: 13, color: INK.mist, weight: '500' });
    h.ships.forEach((ship, i) => {
      const y = 588 + i * 46;
      ctx.fillStyle = ship.colour;
      ctx.fillRect(792, y, 6, 38);
      text(ctx, ship.name, 808, y + 16, { size: 17, color: INK.foam, weight: '800' });
      text(ctx, `${ship.courseName} course`, 808, y + 34, { size: 12, color: INK.mist, weight: '600' });
      const ahead = openHazardsAhead(ship, isOpen(h));
      const status = ship.holdUntil > h.now ? `⚓ at anchor ${Math.ceil(ship.holdUntil - h.now)}s`
        : h.now < ship.depart ? `sails in ${formatClock(ship.depart - h.now)}` : ship.docked ? 'docked' : `docks in ${formatClock(ship.depart + ship.sail - h.now)}`;
      // progress along her course
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fillRect(966, y + 6, 150, 10);
      ctx.fillStyle = ship.colour;
      ctx.fillRect(966, y + 6, 150 * ship.progress, 10);
      text(ctx, status, 966, y + 34, { size: 13, color: INK.foam, weight: '700' });
      const strike = nextStrikeIn(ship, h.now, isOpen(h));
      const danger = strike !== null && strike <= DANGER_SECONDS && h.now >= ship.depart;
      if (danger) {
        text(ctx, `STRIKES IN ${Math.ceil(strike)}s`, 1252, y + 22, { size: 18, align: 'right', color: Math.sin(h.now * 12) > 0 ? INK.wreck : INK.foam, weight: '900' });
      } else {
        text(ctx, ahead ? `${ahead} uncharted ahead` : ship.strikes ? `holed ×${ship.strikes}` : 'clear water', 1252, y + 22,
          { size: 15, align: 'right', color: ahead ? INK.signal : ship.strikes ? INK.wreck : INK.safe, weight: '800' });
      }
    });
    // tools
    const oilPips = '●'.repeat(h.oil) + '○'.repeat(Math.max(0, h.chart.set.oil - h.oil));
    s.buttons.lamp = button(ctx, `LAMP ${oilPips}`, 776, 740, 140, 48, { key: 'H', size: 15, disabled: h.oil <= 0 });
    s.buttons.hold = button(ctx, h.holds ? 'HOLD ⚑' : 'HOLD —', 921, 740, 120, 48, { key: 'S', size: 15, disabled: h.holds <= 0 });
    s.buttons.loupe = button(ctx, 'LOUPE', 1046, 740, 112, 48, { key: 'Z', size: 15, hot: !!s.loupe });
    s.buttons.leave = button(ctx, 'CHARTS', 1163, 740, 101, 48, { key: 'Esc', size: 13 });
  }

  return screen;
}
