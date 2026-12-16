// THE CHART is the harbour as it was. TONIGHT is the same picture with only the dealt changes laid
// over it: each change is a patch whose alpha is exactly the pixels the storm altered, so outside
// the patches the two panels are the very same pixels (tested in tests/fairness.html).

const imageCache = new Map();

export function loadImage(src) {
  if (imageCache.has(src)) return imageCache.get(src);
  const p = new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`could not load ${src}`));
    img.src = src;
  });
  imageCache.set(src, p);
  return p;
}

export const chartSrc = (view) => `harbours/${view.id}/chart.jpg`;
export const patchSrc = (view, change) => `harbours/${view.id}/c${String(change.id).padStart(2, '0')}.png`;

/** Load a chart's pictures and paint TONIGHT; resolves to { chart, tonight } canvases at view size. */
export async function paintChartAndTonight(view, changes) {
  const [base, ...patches] = await Promise.all([loadImage(chartSrc(view)), ...changes.map((c) => loadImage(patchSrc(view, c)))]);
  const chart = document.createElement('canvas');
  chart.width = view.w;
  chart.height = view.h;
  chart.getContext('2d').drawImage(base, 0, 0);
  const tonight = document.createElement('canvas');
  tonight.width = view.w;
  tonight.height = view.h;
  const t = tonight.getContext('2d');
  t.drawImage(base, 0, 0);
  changes.forEach((c, i) => t.drawImage(patches[i], c.x, c.y));
  return { chart, tonight, patches };
}

/** Crop the same rectangle from both pictures, for the Almanac and the result page. */
export function cropPair(pair, change, pad = 18, aspect = 1.25) {
  let w = change.w + pad * 2;
  let h = change.h + pad * 2;
  if (w / h < aspect) w = h * aspect; else h = w / aspect;
  const x = Math.max(0, Math.min(pair.chart.width - w, change.x + change.w / 2 - w / 2));
  const y = Math.max(0, Math.min(pair.chart.height - h, change.y + change.h / 2 - h / 2));
  return { x, y, w, h };
}
