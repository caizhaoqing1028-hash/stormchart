// The voyage: six sets of twelve charts. Each set brings more changes to find, smaller and darker
// ones, and less lamp oil for the lighthouse. A chart is one harbour view plus the storm changes
// dealt into it and the ships that will sail its courses.

import { seededRandom, shuffleInPlace, hashText } from '../core/seededRandom.js';

export const SETS = [
  { name: 'Calm Water', roman: 'I', changes: 5, light: ['day'], sail: 58, stagger: 30, first: 12, oil: 3, smallest: 0.5 },
  { name: 'Fresh Breeze', roman: 'II', changes: 6, light: ['day'], sail: 56, stagger: 28, first: 10, oil: 3, smallest: 0.38 },
  { name: 'Squall', roman: 'III', changes: 7, light: ['day', 'dusk'], sail: 58, stagger: 28, first: 9, oil: 2, smallest: 0.28 },
  { name: 'Gale', roman: 'IV', changes: 8, light: ['dusk'], sail: 60, stagger: 27, first: 8, oil: 2, smallest: 0.2 },
  { name: 'Storm', roman: 'V', changes: 9, light: ['dusk', 'day'], sail: 60, stagger: 26, first: 7, oil: 2, smallest: 0.12 },
  { name: 'Fog', roman: 'VI', changes: 10, light: ['day', 'dusk'], sail: 62, stagger: 26, first: 6, oil: 2, smallest: 0.06, fog: true },
  { name: 'Hurricane', roman: 'VII', changes: 11, light: ['night', 'dusk'], sail: 64, stagger: 25, first: 5, oil: 1, smallest: 0.0 },
  { name: 'Black Night', roman: 'VIII', changes: 12, light: ['night'], sail: 66, stagger: 25, first: 5, oil: 1, smallest: 0.0 },
];
export const CHARTS_PER_SET = 12;

const PLACE_NAMES = {
  cove: ['Gullhaven', 'Saltmarrow', 'Kittle Bay', 'Brisk Harbour', 'Wrenmouth', 'Tidewell'],
  lagoon: ['Coralreach', 'Pelican Key', 'Sundry Lagoon', 'Mangrove Quay', 'Palmhollow'],
  fjord: ['Skarvik', 'Frostholm', 'Ravnfjord', 'Iselund', 'Kaldvik'],
};

export function harbourName(view) {
  const list = PLACE_NAMES[view.theme] || ['Harbour'];
  return list[view.seed % list.length];
}

/** How easy a change is to see: big and high-contrast is easy. 0 = hardest in its view, 1 = easiest. */
function easeRank(view) {
  const scored = view.changes.map((c) => ({ c, s: Math.sqrt(c.area) * (0.4 + c.contrast) }));
  scored.sort((a, b) => a.s - b.s);
  const rank = new Map();
  scored.forEach((e, i) => rank.set(e.c.id, scored.length > 1 ? i / (scored.length - 1) : 1));
  return rank;
}

function overlaps(a, b, pad = 8) {
  return a.x - pad < b.x + b.w && b.x - pad < a.x + a.w && a.y - pad < b.y + b.h && b.y - pad < a.y + a.h;
}

/**
 * Deal `count` changes from a view: no two touching, no prop changed twice, easier changes in
 * earlier sets. Returns the changes sorted by id.
 */
export function dealChanges(view, count, smallest, seed) {
  const rand = seededRandom(seed);
  const rank = easeRank(view);
  let best = [];
  // several shuffles; keep the first that fills the chart, else the fullest
  for (let attempt = 0; attempt < 60 && best.length < count; attempt++) {
    const pool = shuffleInPlace([...view.changes], rand);
    // prefer changes at or above the set's ease floor, but fall back to any to fill the chart
    pool.sort((a, b) => (rank.get(b.id) >= smallest) - (rank.get(a.id) >= smallest));
    const dealt = [];
    const props = new Set();
    for (const c of pool) {
      if (dealt.length >= count) break;
      if (props.has(c.prop)) continue;
      if (dealt.some((d) => overlaps(c, d))) continue;
      dealt.push(c);
      props.add(c.prop);
    }
    if (dealt.length > best.length) best = dealt;
  }
  return best.sort((a, b) => a.id - b.id);
}

/** Every chart of the voyage, set by set. */
export function buildVoyage(views) {
  const charts = [];
  SETS.forEach((set, si) => {
    // a harbour joins a set only if it holds that many changes apart from each other
    const lit = views.filter((v) => set.light.includes(v.light) && dealChanges(v, set.changes, 0, 7).length >= set.changes);
    const fitting = lit.length ? lit : views;
    const order = shuffleInPlace([...fitting], seededRandom(1000 + si));
    for (let j = 0; j < CHARTS_PER_SET; j++) {
      const view = order[j % order.length];
      const seed = hashText(`${set.name}/${j}/${view.id}`);
      const changes = dealChanges(view, set.changes, set.smallest, seed);
      charts.push({
        index: charts.length,
        setIndex: si,
        set,
        number: j + 1,
        view,
        name: harbourName(view),
        seed,
        changes,
      });
    }
  });
  return charts;
}

export function voyageTotals(charts, views) {
  const kinds = new Set();
  let dealt = 0;
  for (const c of charts) {
    dealt += c.changes.length;
    c.changes.forEach((ch) => kinds.add(ch.kind));
  }
  const proven = views.reduce((n, v) => n + v.changes.length, 0);
  return { charts: charts.length, views: views.length, dealt, proven, kinds: kinds.size };
}
