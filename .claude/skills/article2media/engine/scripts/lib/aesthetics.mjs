// Measurable parts of "does it look right", run inside a rendered page (serialized, so self-contained). Three rules
// that a reader feels at once: text stands out from what is behind it, nothing is too small on a phone, and the first
// screen has one thing clearly larger than the rest. references/aesthetics.md explains them.
export function measureLook({ root, width, skip = '' }) {
  const parse = (c) => { const m = c.match(/[\d.]+/g)?.map(Number) || []; if (c.startsWith('color(srgb')) return [m[0] * 255, m[1] * 255, m[2] * 255, m[3] ?? 1]; return /^rgba?\(/.test(c) ? [m[0], m[1], m[2], m[3] ?? 1] : null; };
  const over = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  // What is painted behind an element: the nearest opaque colour, with translucent ones laid over it. null = a picture or gradient.
  const behind = (e) => { const lay = []; for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x), c = parse(s.backgroundColor); if (!c) return null; if (c[3] >= 0.999) return lay.reduceRight((b, a) => over(a, b), c); if (s.backgroundImage !== 'none') return null; if (c[3] > 0) lay.push(c); } return lay.reduceRight((b, a) => over(a, b), [255, 255, 255, 1]); };
  const top = root.getBoundingClientRect().top, contrast = new Map(), small = new Map(), sizes = new Map();
  let hero = 0;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const text = w.currentNode.data.trim(), e = w.currentNode.parentElement;
    if (!text || !/[\p{L}\p{N}]/u.test(text) || e.closest('script, style') || (skip && e.closest(skip))) continue;
    const s = getComputedStyle(e), r = e.getBoundingClientRect();
    if (!r.width || s.visibility === 'hidden') continue;
    let zoom = 1, alpha = 1;
    for (let x = e; x && x !== root.parentElement; x = x.parentElement) { const q = getComputedStyle(x); zoom *= Number(q.zoom) || 1; alpha *= Number(q.opacity); }
    const px = parseFloat(s.fontSize) * zoom, pt = (px / width) * 390; // points on a 390 pt phone, the picture fitted to its width
    sizes.set(Math.round(px), (sizes.get(Math.round(px)) || 0) + text.length);
    if (r.top - top < width * 4 / 3) hero = Math.max(hero, px);
    if (pt < 6.6) small.set(e.className || e.tagName, { text: text.slice(0, 14), pt: Math.round(pt * 10) / 10 });
    const bg = behind(e), fill = parse(s.webkitTextFillColor || s.color) || parse(s.color);
    if (!bg || !fill || fill[3] === 0) continue;
    const c = over([fill[0], fill[1], fill[2], fill[3] * alpha], bg), [a, b] = [lum(c), lum(bg)].sort((x, y) => y - x), ratio = (a + 0.05) / (b + 0.05);
    if (ratio < (px >= width * 0.045 ? 3 : 4.5)) { const k = `${e.className || e.tagName}`, old = contrast.get(k); if (!old || ratio < old.ratio) contrast.set(k, { text: text.slice(0, 14), ratio: Math.round(ratio * 10) / 10 }); }
  }
  const body = [...sizes].sort((a, b) => b[1] - a[1])[0]?.[0] || 1;
  return { contrast: [...contrast.values()].sort((a, b) => a.ratio - b.ratio), small: [...small.values()], hero: Math.round((hero / body) * 10) / 10 };
}
/** The findings as messages, worst first, at most three of a kind. */
export function lookIssues(m, { first = false } = {}) {
  const out = m.contrast.slice(0, 3).map((x) => `「${x.text}」和底色太接近（对比度 ${x.ratio}，正文要 4.5，大字要 3）`);
  out.push(...m.small.slice(0, 3).map((x) => `「${x.text}」在手机上只有约 ${x.pt} 磅，太小`));
  if (first && m.hero < 3) out.push(`第一屏最大的字只有正文的 ${m.hero} 倍，没有主角（要 3 倍以上）`);
  return out;
}
