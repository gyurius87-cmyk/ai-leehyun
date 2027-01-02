// Labels next to points on a drawing (路线图, 人物志): each one tries eight places and takes the one that covers
// the least — other labels, the lines, the points, the edge. Pure arithmetic, so the same data always looks the same.
const hit = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
/** Length of a segment inside a box, sampled every 6 px. */
const inside = ([x0, y0, x1, y1], b, pad) => {
  const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(len / 6));
  let k = 0;
  for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n; if (x > b.x - pad && x < b.x + b.w + pad && y > b.y - pad && y < b.y + b.h + pad) k++; }
  return k * 6;
};
const SIDES = ['r', 'l', 'b', 't', 'br', 'tr', 'bl', 'tl'];
const boxAt = (p, side, gap) => {
  const g = p.r + gap, q = g * 0.72;
  return { r: { x: p.x + g, y: p.y - p.h / 2 }, l: { x: p.x - g - p.w, y: p.y - p.h / 2 }, t: { x: p.x - p.w / 2, y: p.y - g - p.h }, b: { x: p.x - p.w / 2, y: p.y + g },
    br: { x: p.x + q, y: p.y + q }, tr: { x: p.x + q, y: p.y - q - p.h }, bl: { x: p.x - q - p.w, y: p.y + q }, tl: { x: p.x - q - p.w, y: p.y - q - p.h } }[side];
};
/** points: { x, y, r, w, h }; segs: [x0, y0, x1, y1]. Returns one { side, x, y, cost } per point; cost ≥ 200 = something is covered. */
export function placeLabels(points, segs, { area, pad = 8, gap = 14, order = SIDES, avoid = [] } = {}) {
  const pick = points.map(() => null);
  const cost = (i, side) => {
    const p = points[i], b = { ...boxAt(p, side, gap), w: p.w, h: p.h };
    let c = order.indexOf(side) * 2;
    c += 400 * (Math.max(0, area.x - b.x) + Math.max(0, b.x + b.w - area.x - area.w) + Math.max(0, area.y - b.y) + Math.max(0, b.y + b.h - area.y - area.h));
    for (const s of segs) c += inside(s, b, pad) * 6;
    for (const o of avoid) c += hit(b, o) * 0.2;
    points.forEach((o, j) => { if (j !== i) { c += hit(b, { x: o.x - o.r - 4, y: o.y - o.r - 4, w: o.r * 2 + 8, h: o.r * 2 + 8 }); if (pick[j]) c += hit(b, { x: pick[j].x - 8, y: pick[j].y - 2, w: o.w + 16, h: o.h + 4 }) * 2; } });
    return { side, ...b, cost: c };
  };
  for (let round = 0; round < 4; round++) points.forEach((_, i) => { pick[i] = order.map((s) => cost(i, s)).sort((a, b) => a.cost - b.cost)[0]; });
  // Neighbours that block each other are settled together.
  const total = () => pick.reduce((n, q, i) => n + cost(i, q.side).cost, 0), near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < 340;
  for (let round = 0; round < 2; round++) for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) {
    if (!near(points[i], points[j])) continue;
    let best = [total(), pick[i], pick[j]];
    for (const a of order) for (const b of order) { pick[i] = cost(i, a); pick[j] = cost(j, b); const t = total(); if (t < best[0]) best = [t, pick[i], pick[j]]; }
    [, pick[i], pick[j]] = best;
  }
  return pick.map((q, i) => cost(i, q.side));
}
