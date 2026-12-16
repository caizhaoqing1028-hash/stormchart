// The hunt: THE CHART on the left, TONIGHT on the right, the fleet sailing in on TONIGHT, and the
// log, the counter and the fleet board underneath. Click a change in either panel to chart it.
// H burns lamp oil for the lighthouse; hold Z (or the right button) for the twin loupe.

import { INK, text, panel, button, inside, formatClock } from '../core/drawKit.js';
import { paintChartAndTonight } from '../charts/tonightFromPatches.js';
import { startHunt, sightAt, tickHunt, lightTheLamp, signalHold, isOpen, WRECKS_TO_CLOSE, FALSE_SIGHTING_SURGE, HOLD_SECONDS } from '../hunt/huntRules.js';
import { drawCourses, openHazardsAhead, nextStrikeIn, DANGER_SECONDS } from '../ships/shipsOnCourse.js';
import { aimBeam, beamAlive, drawBeam } from '../hints/lighthouseBeam.js';
import { createMarks, markFound, markLost, markMiss, drawMarks, pruneMarks } from '../feel/buoyMark.js';
import * as sound from '../feel/harbourSounds.js';
import { drawHarbourLog } from '../hud/harbourLog.js';
import { drawRemainingCounter, drawChangeSlots } from '../hud/remainingCounter.js';
import { createBanners, pushBanner, drawBanners } from '../hud/eventBanner.js';
import { KINDS } from '../kinds/stormChangeKinds.js';
import { hasFog, drawSeaFog } from '../weather/seaFog.js';

export const PANEL_W = 616;
export const PANEL_H = 554; // the harbour pictures are 10:9, so the panels fill most of the frame
export const LEFT = { x: 16, y: 60, w: PANEL_W, h: PANEL_H };
export const RIGHT = { x: 648, y: 60, w: PANEL_W, h: PANEL_H };
const HUD_Y = 636;
const HUD_H = 158;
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
    text(ctx, 'STORMCHART', 16, 36, { size: 28, color: INK.brass, weight: '700', font: 'Georgia, serif' });
    const when = ch.view.light === 'day' ? 'by Day' : ch.view.light === 'dusk' ? 'at Dusk' : 'by Night';
    text(ctx, `“${ch.name} ${when}”`, 252, 30, { size: 24, color: INK.foam, weight: '700', font: 'Georgia, serif', maxWidth: 430 });
    const t = game.totals;
    text(ctx, `SET ${ch.set.roman} ${ch.set.name.toUpperCase()} · CHART ${ch.index + 1} OF ${t.charts} · ${t.dealt.toLocaleString('en')} CHANGES · ${t.kinds} KINDS`,
      254, 50, { size: 12, color: INK.mist, weight: '700', maxWidth: 440 });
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
    // the same colour grade on both panels: a little more contrast and colour than the raw render
    ctx.filter = 'contrast(1.12) saturate(1.22) brightness(0.97)';
    ctx.drawImage(picture, box.x, box.y, box.w, box.h);
    ctx.filter = 'none';
    const lit = beamAlive(s.beam, s.hunt.now, isOpen(s.hunt));
    if (hasFog(s.hunt.chart)) {
      drawSeaFog(ctx, box, s.hunt.ships, s.hunt.now, map, k, lit ? [{ x: s.beam.x, y: s.beam.y, r: 130 }] : []);
    }
    // courses on both panels, ships only on TONIGHT
    drawCourses(ctx, s.hunt.ships, s.hunt.now, map, k, { showShips: isTonight, isOpen: isOpen(s.hunt) });
    if (lit) {
      drawBeam(ctx, s.beam, s.hunt.now, map, k, lampPoint(box), box);
    }
    drawMarks(ctx, s.marks, s.hunt.now, map, k, box, { popups: isTonight });
    if (isTonight) drawFleetRulePlate(ctx, box);
    ctx.restore();
    ctx.lineWidth = 3;
    ctx.strokeStyle = isTonight ? '#7fb8d0' : INK.brass;
    ctx.strokeRect(box.x - 1.5, box.y - 1.5, box.w + 3, box.h + 3);
    // the panel's name on the strip just under it, so nothing in the picture is covered
    const colour = isTonight ? '#a9dcef' : INK.brass;
    text(ctx, label, box.x + 2, box.y + box.h + 19, { size: 19, color: colour, weight: '900', font: 'Georgia, serif' });
    text(ctx, sub, box.x + box.w, box.y + box.h + 18, { size: 14, color: INK.mist, weight: '600', align: 'right' });
  }

  /** The core rule, on TONIGHT itself: what the ships do and how soon the next one strikes. */
  function drawFleetRulePlate(ctx, box) {
    const h = s.hunt;
    let next = null;
    for (const ship of h.ships) {
      if (h.now < ship.depart) continue;
      const t = nextStrikeIn(ship, h.now, isOpen(h));
      if (t !== null && (!next || t < next.t)) next = { t, ship };
    }
    const w = 372;
    const x = box.x + box.w - w - 10;
    const y = box.y + 10;
    panel(ctx, x, y, w, 52, { fill: 'rgba(8,18,28,0.86)', stroke: INK.brass, r: 10 });
    text(ctx, 'SHIPS STRIKE WHAT YOU HAVEN’T CHARTED', x + w / 2, y + 22, { size: 16, align: 'center', color: INK.brass, weight: '900' });
    const sub = next ? `next strike: ${next.ship.name} in ${Math.max(0, Math.ceil(next.t))}s · a struck change is lost` : 'a change a ship sails past uncharted is lost';
    text(ctx, sub, x + w / 2, y + 42, { size: 13, align: 'center', color: next && next.t <= DANGER_SECONDS ? '#ff9a84' : INK.foam, weight: '700' });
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
    const y0 = HUD_Y;
    drawHarbourLog(ctx, h, { x: 16, y: y0, w: 470, h: HUD_H }, { lines: 3 });
    drawChangeSlots(ctx, h, 26, y0 + 124, Math.min(28, Math.floor(452 / h.chart.changes.length) - 4));
    drawRemainingCounter(ctx, h, { x: 494, y: y0, w: 186, h: HUD_H }, h.now);
    if (h.chart.index === 0 && h.now < h.ships[0].depart + 4) drawFirstChartTip(ctx, h);
    // the fleet board: one line a ship
    const fx = 688;
    panel(ctx, fx, y0, 576, HUD_H);
    text(ctx, 'THE FLEET', fx + 14, y0 + 22, { size: 15, color: INK.brass, weight: '800' });
    text(ctx, 'each ship strikes every uncharted change on her course', fx + 104, y0 + 22, { size: 13, color: INK.mist, weight: '500' });
    h.ships.forEach((ship, i) => {
      const y = y0 + 32 + i * 29;
      ctx.fillStyle = ship.colour;
      ctx.fillRect(fx + 14, y, 5, 24);
      text(ctx, ship.name, fx + 26, y + 18, { size: 16, color: INK.foam, weight: '800' });
      const ahead = openHazardsAhead(ship, isOpen(h));
      const status = ship.holdUntil > h.now ? `⚓ anchored ${Math.ceil(ship.holdUntil - h.now)}s`
        : h.now < ship.depart ? `sails in ${formatClock(ship.depart - h.now)}` : ship.docked ? 'docked' : `docks in ${formatClock(ship.depart + ship.sail - h.now)}`;
      // progress along her course
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fillRect(fx + 160, y + 8, 100, 9);
      ctx.fillStyle = ship.colour;
      ctx.fillRect(fx + 160, y + 8, 100 * ship.progress, 9);
      text(ctx, status, fx + 270, y + 18, { size: 14, color: INK.foam, weight: '700' });
      const strike = nextStrikeIn(ship, h.now, isOpen(h));
      const danger = strike !== null && strike <= DANGER_SECONDS && h.now >= ship.depart;
      if (danger) {
        text(ctx, `STRIKES IN ${Math.ceil(strike)}s`, fx + 562, y + 19, { size: 18, align: 'right', color: Math.sin(h.now * 12) > 0 ? INK.wreck : INK.foam, weight: '900' });
      } else {
        text(ctx, ahead ? `${ahead} uncharted ahead` : ship.strikes ? `holed ×${ship.strikes}` : 'clear water', fx + 562, y + 18,
          { size: 15, align: 'right', color: ahead ? INK.signal : ship.strikes ? INK.wreck : INK.safe, weight: '800' });
      }
    });
    // tools
    const oilPips = '●'.repeat(h.oil) + '○'.repeat(Math.max(0, h.chart.set.oil - h.oil));
    const by = y0 + HUD_H - 42;
    s.buttons.lamp = button(ctx, `LAMP ${oilPips}`, fx + 12, by, 150, 34, { key: 'H', size: 14, disabled: h.oil <= 0 });
    s.buttons.hold = button(ctx, h.holds ? 'HOLD SHIP ⚑' : 'HOLD SPENT', fx + 168, by, 150, 34, { key: 'S', size: 14, disabled: h.holds <= 0 });
    s.buttons.loupe = button(ctx, 'LOUPE', fx + 324, by, 120, 34, { key: 'Z', size: 14, hot: !!s.loupe });
    s.buttons.leave = button(ctx, 'CHARTS', fx + 450, by, 114, 34, { key: 'Esc', size: 13 });
  }

  return screen;
}
