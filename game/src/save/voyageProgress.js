// Stars per chart and best scores, kept in localStorage when the browser allows it.

const KEY = 'stormchart.voyage.v1';

export function loadProgress() {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    /* private mode or file:// without storage: play without saving */
  }
  return { stars: {}, best: {} };
}

export function recordChart(progress, chartIndex, stars, score) {
  progress.stars[chartIndex] = Math.max(progress.stars[chartIndex] || 0, stars);
  progress.best[chartIndex] = Math.max(progress.best[chartIndex] || 0, score);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(progress));
  } catch (e) {
    /* nothing to do */
  }
}

export function totalStars(progress) {
  return Object.values(progress.stars).reduce((a, b) => a + b, 0);
}

/** The first chart without stars: where SET SAIL takes you. */
export function nextChartIndex(progress, count) {
  for (let i = 0; i < count; i++) if (!progress.stars[i]) return i;
  return 0;
}
