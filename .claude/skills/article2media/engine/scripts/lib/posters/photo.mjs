// The photo poster (照片海报): words set into a picture. Nothing is laid out here in advance — the picture decides.
// photoSpec() turns the poster's data into blocks of text runs; placePhotos() runs in the page: it reads the pixels,
// marks the cells that must stay clear (keep) or are too busy or too close in colour, and looks for the arrangement
// with the largest lead words. Words are SVG text placed by their ink, so "does it touch" is measured, not guessed.
import { breakLines, emWidth } from '../openers.mjs';

export const LEADS = { title: '名字', number: '数字', line: '一句话' };
export const PHOTO_EXT = /\.(png|jpe?g|webp)$/i;
const SERIF = "'Noto Serif SC','Songti SC',serif", SANS = "'Noto Sans SC','PingFang SC',sans-serif", NUM = `'Archivo','Helvetica Neue',${SANS}`;
export const canDown = (t) => { const v = [...String(t).replace(/\n/g, '')]; return v.length > 1 && v.length <= 7 && v.every((c) => /[㐀-鿿]/.test(c)); };
export const leadsOf = (d) => Object.keys(LEADS).filter((k) => (k === 'number' ? d.number?.value : d[k]));

/** Blocks are rows of runs { t text, k size against the block's size, w weight, f font, s space before in em }. */
export function photoSpec(d, p, { handle = '' } = {}) {
  const serif = d.face !== 'sans', F = serif ? SERIF : SANS, N = serif ? SERIF : NUM, lead = d.lead || leadsOf(d)[0], n = d.number || {};
  const run = (t, k = 1, w = 900, f = F, s = 0) => ({ t: String(t), k, w, f, s }), row = (...runs) => ({ runs }), mid = serif ? 600 : 700;
  const lines = (t, most) => { const seen = new Set(), out = []; for (let k = 1; k <= most; k++) { const l = k === 1 && !t.includes('\n') ? [t] : breakLines(t, Math.max(k, 2), 0); if (!seen.has(l.join('\n'))) { seen.add(l.join('\n')); out.push(l); } } return out; };
  // The two halves of a date and time read as one phrase only on one baseline, so they are one row.
  const figure = (k) => [...(n.label ? [row(run(n.label, 0.26 * k, mid))] : []), row(...(n.pre ? [run(n.pre, 0.42 * k, 600, N)] : []), run(n.value, k, serif ? 600 : 800, N, n.pre ? 0.08 * k : 0), ...(n.unit ? [run(n.unit, 0.3 * k, mid, F, 0.08 * k)] : []), ...(n.after ? [run(n.after, 0.3 * k, serif ? 600 : 800, N, 0.16 * k)] : []))];
  // A lone character on a line of its own is not a line; the writer can still force it with \n.
  const even = (l, t) => t.includes('\n') || Math.min(...l.map(emWidth)) >= Math.max(...l.map(emWidth)) * 0.55;
  // When the words can be broken at their own punctuation, no other break is worth having.
  const breaks = (t, most) => { const all = lines(t, most).filter((l) => even(l, t)), good = all.filter((l) => l.length > 1 && l.slice(0, -1).every((x) => /[，。！？、：；,:]$/.test(x))); return good.length ? [...all.filter((l) => l.length === 1), ...good] : all; };
  const big = {
    title: () => { const t = d.title, v = [...t.replace(/\n/g, '')]; const can = canDown(t); return [...(d.dir === 'down' && can ? [] : breaks(t, 3).map((l) => ({ rows: l.map((x) => row(run(x))), gap: 0.12 }))), ...(d.dir !== 'across' && can ? [{ rows: v.map((c) => row(run(c))), gap: 0.05, down: true }] : [])]; },
    line: () => breaks(d.line, 4).map((l) => ({ rows: l.map((x) => row(run(x))), gap: 0.16 })),
    number: () => [{ rows: figure(1).map((r, i, a) => (a.length > 1 && !i ? { runs: r.runs.map((x) => ({ ...x, k: 0.12 })) } : r)), gap: 0.09 }],
  }[lead]();
  const rest = [];
  if (lead !== 'title') rest.push(...(emWidth(d.title) > 6 ? lines(d.title, 2).at(-1) : [d.title.replace(/\n/g, '')]).map((x) => row(run(x, 84))));
  if (lead !== 'line' && d.line) rest.push(...(emWidth(d.line) > 9 ? lines(d.line, 2).at(-1) : [d.line.replace(/\n/g, '')]).map((x, i) => ({ ...row(run(x, 42, mid)), pad: !i && rest.length ? 12 : 0 })));
  if (lead !== 'number' && n.value) rest.push(...figure(124).map((r, i) => ({ ...r, pad: !i && rest.length ? 26 : 0 })));
  const facts = (d.facts || []).map((x, i) => ({ ...row(run(x, 31, serif ? 600 : 500)), pad: i ? 0 : 26 })), G = (rows) => ({ rows, gap: 20 });
  // The credit goes into a corner of the picture: on one line if it fits there, on two if not.
  const said = [d.note, d.source, handle].filter(Boolean).map(String), small = (l) => ({ rows: l.map((x) => row(run(x, 24, 500, SANS))), gap: 10 });
  const foot = said.length ? [small([said.join('　')]), small(said.length > 1 ? [said[0], said.slice(1).join('　')] : breakLines(said[0], 2, 0, 9)), small(breakLines(said.join('　'), 3, 0, 9))] : [];
  return {
    src: d.art?.href, field: d.field || '', focus: d.focus || [50, 50], keep: d.keep, tone: p.tone, lead, big, cap: { title: 330, line: 200, number: 540 }[lead], least: { title: 110, line: 84, number: 190 }[lead],
    splits: [...(rest.length || facts.length ? [[G([...rest, ...facts])]] : [[]]), ...(rest.length && facts.length ? [[G(rest), G(facts)]] : [])],
    brand: d.brand ? { rows: [row(run(d.brand, 32, 900))], gap: 0 } : null, tag: d.tag ? { rows: [row(run(d.tag, 28, 700))], gap: 0 } : null,
    foot,
  };
}
/** The fonts have to be in the page before anything is measured: the words themselves, unseen. */
export const photoFonts = (s) => { const seen = new Map(), blocks = [...s.big, ...s.splits.flat(), s.brand, s.tag, ...s.foot].filter(Boolean); for (const b of blocks) for (const r of b.rows) for (const q of r.runs) { const k = `${q.w}|${q.f}`; seen.set(k, (seen.get(k) || '') + q.t); } return [...seen].map(([k, t]) => { const [w, f] = k.split('|'); return `<p data-warm aria-hidden="true" style="position: absolute; left: 0; top: 0; width: 1px; height: 1px; overflow: hidden; opacity: .01; font: ${w} 20px ${f}">${t.replace(/[<&]/g, '')}</p>`; }).join(''); };

/** Runs in the page. specs[i] is null for posters of other types. Returns { size, bad[], warn[], gap, near } per photo poster. */
export async function placePhotos(specs) {
  const W = 1080, H = 1440, C = 8, cw = W / C, ch = H / C, M = 64, out = [];
  const lum = (r, g, b) => { const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const hsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2; return [d ? (mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 : 0, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l]; };
  const rgb = (h, s, l) => { const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return [f(0), f(8), f(4)]; };
  const table = (at) => { const t = new Float64Array((cw + 1) * (ch + 1)); for (let y = 0; y < ch; y++) { let s = 0; for (let x = 0; x < cw; x++) { s += at(x, y); t[(y + 1) * (cw + 1) + x + 1] = t[y * (cw + 1) + x + 1] + s; } } return t; };
  const clampX = (v) => Math.max(0, Math.min(cw, v)), clampY = (v) => Math.max(0, Math.min(ch, v));
  /** How much of the ink boxes lies on marked cells, 0–1. */
  const share = (t, rs) => { let n = 0, a = 0; for (const r of rs) { const x0 = clampX(Math.floor(r.l / C)), x1 = clampX(Math.ceil(r.r / C)), y0 = clampY(Math.floor(r.t / C)), y1 = clampY(Math.ceil(r.b / C)); a += (x1 - x0) * (y1 - y0); n += t[y1 * (cw + 1) + x1] - t[y0 * (cw + 1) + x1] - t[y1 * (cw + 1) + x0] + t[y0 * (cw + 1) + x0]; } return a ? n / a : 0; };
  const pen = document.createElement('canvas').getContext('2d'), memo = new Map();
  const glyphs = (q) => { // ink of every character at 100 px
    const k = `${q.w}|${q.f}|${q.t}`; if (memo.has(k)) return memo.get(k);
    pen.font = `${q.w} 100px ${q.f}`; const cs = [...q.t], g = [];
    cs.forEach((c, i) => { const m = pen.measureText(c), x = pen.measureText(cs.slice(0, i).join('')).width; if (c.trim()) g.push({ l: x - m.actualBoundingBoxLeft, r: x + m.actualBoundingBoxRight, t: -m.actualBoundingBoxAscent, b: m.actualBoundingBoxDescent }); });
    const v = { g, w: pen.measureText(q.t).width, up: /[㐀-鿿]/.test(q.t) ? 86 : Math.max(...g.map((r) => -r.t), 1), down: /[㐀-鿿]/.test(q.t) ? 9 : Math.max(0, ...g.map((r) => r.b)) }; memo.set(k, v); return v;
  };
  /** A block at size s: its ink boxes and drawing orders, with the ink of the block starting at 0,0. */
  const lay = (b, s, side) => {
    const rows = b.rows.map((r) => { let x = 0; const parts = r.runs.map((q) => { const z = q.k * s, v = glyphs(q), at = x + q.s * s; x = at + (v.w * z) / 100; return { q, z, v, x: at }; }); const l = Math.min(...parts.flatMap((p) => p.v.g.map((g) => p.x + (g.l * p.z) / 100))), e = Math.max(...parts.flatMap((p) => p.v.g.map((g) => p.x + (g.r * p.z) / 100))); return { parts, l, pad: r.pad || 0, w: e - l, up: Math.max(...parts.map((p) => (p.v.up * p.z) / 100)), down: Math.max(...parts.map((p) => (p.v.down * p.z) / 100)) }; });
    const w = Math.max(...rows.map((r) => r.w)); let y = 0; const ink = [], draw = [];
    rows.forEach((r, i) => { y += r.up + (i ? r.pad * s : 0); const dx = (side === 'r' ? w - r.w : side === 'c' || b.down ? (w - r.w) / 2 : 0) - r.l; for (const p of r.parts) { draw.push({ q: p.q, z: p.z, x: p.x + dx, y }); for (const g of p.v.g) ink.push({ l: p.x + dx + (g.l * p.z) / 100, r: p.x + dx + (g.r * p.z) / 100, t: y + (g.t * p.z) / 100, b: y + (g.b * p.z) / 100 }); } y += r.down + (i < rows.length - 1 ? b.gap * s : 0); });
    const top = Math.min(...ink.map((r) => r.t)), h = Math.max(...ink.map((r) => r.b)) - top; for (const r of ink) { r.t -= top; r.b -= top; } for (const o of draw) o.y -= top;
    return { w, h, ink, draw, side };
  };
  const move = (rs, x, y) => rs.map((r) => ({ l: r.l + x, r: r.r + x, t: r.t + y, b: r.b + y }));
  const box = (b, x, y, pad = 0) => ({ l: x - pad, r: x + b.w + pad, t: y - pad, b: y + b.h + pad }), hit = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;

  for (const [i, s] of specs.entries()) {
    if (!s) { out.push(null); continue; }
    const root = document.querySelectorAll('.poster')[i], img = root.querySelector('img'), res = { bad: [], warn: [] }; out.push(res);
    await img.decode();
    // 1. The picture, cropped the way it is shown. With a field, the picture is the lower part and the field the rest.
    const iw = img.naturalWidth, ih = img.naturalHeight, ph = s.field ? Math.min(900, Math.max(560, (W * ih) / iw)) : H, py = H - ph, z = Math.max(W / iw, ph / ih), ox = ((W - iw * z) * s.focus[0]) / 100, oy = py + ((ph - ih * z) * s.focus[1]) / 100;
    if (z > 1.35) res.warn.push(`底图太小（${iw}×${ih}），放大 ${z.toFixed(1)} 倍会发虚，至少要 1080×${Math.round(ph)}`);
    const cv = Object.assign(document.createElement('canvas'), { width: W, height: H }), cx = cv.getContext('2d', { willReadFrequently: true });
    cx.fillStyle = s.field || '#fff'; cx.fillRect(0, 0, W, H); cx.save(); cx.beginPath(); cx.rect(0, py, W, ph); cx.clip(); cx.drawImage(img, ox, oy, iw * z, ih * z); cx.restore();
    const px = cx.getImageData(0, 0, W, H).data, L = new Float64Array(cw * ch), luma = new Float64Array(cw * ch), rough = new Float64Array(cw * ch);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      let a = 0, sum = 0, sq = 0; for (let v = 0; v < C; v += 2) for (let u = 0; u < C; u += 2) { const k = ((y * C + v) * W + x * C + u) * 4, g = 0.3 * px[k] + 0.59 * px[k + 1] + 0.11 * px[k + 2]; a += lum(px[k], px[k + 1], px[k + 2]); sum += g; sq += g * g; }
      const n = (C / 2) ** 2, k = y * cw + x; L[k] = a / n; luma[k] = sum / n; rough[k] = Math.sqrt(Math.max(0, sq / n - (sum / n) ** 2));
    }
    const busy = table((x, y) => { const k = y * cw + x, d = (u, v) => (x + u < cw && y + v < ch ? Math.abs(luma[k] - luma[(y + v) * cw + x + u]) : 0); return rough[k] > 12 || d(2, 0) > 24 || d(0, 2) > 24 ? 1 : 0; });
    // 2. What must stay clear, in the picture's own percentages, with room around it.
    const mask = (list, pad) => { const m = Object.assign(document.createElement('canvas'), { width: cw, height: ch }).getContext('2d'); m.scale(1 / C, 1 / C); m.lineWidth = pad * 2; m.lineJoin = 'round'; m.beginPath(); m.rect(0, py, W, ph); m.clip(); for (const q of list) { const pts = q.points || [[q.box[0], q.box[1]], [q.box[2], q.box[1]], [q.box[2], q.box[3]], [q.box[0], q.box[3]]]; m.beginPath(); for (const [a, b] of pts) m.lineTo(ox + (a / 100) * iw * z, oy + (b / 100) * ih * z); m.closePath(); m.fill(); if (pad) m.stroke(); } const a = m.getImageData(0, 0, cw, ch).data; return (x, y) => (a[(y * cw + x) * 4 + 3] > 60 ? 1 : 0); };
    const near = table(mask(s.keep, 18)), far = table(mask(s.keep, 30)), each = s.keep.map((q) => ({ name: q.name, on: mask([q], 0) }));
    const count = (f) => { let n = 0; for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) n += f(x, y); return n; };
    for (const e of each) if (!count(e.on)) res.warn.push(`「${e.name}」不在画面里，被裁掉了，或坐标写错了`);
    // 3. Two inks taken from the picture: a light one and a dark one. A small cast of the main hue keeps them at home.
    const hue = new Float64Array(36); let sat = 0;
    for (let k = 0; k < px.length; k += 4 * 97) { const [h, c, l] = hsl(px[k], px[k + 1], px[k + 2]), w = c * (1 - Math.abs(2 * l - 1)); hue[Math.floor(h / 10) % 36] += w; sat += w; }
    const main = hue.indexOf(Math.max(...hue)) * 10 + 5, warm = hue.reduce((b, v, k) => { const d = Math.abs(((k * 10 + 5 - main + 540) % 360) - 180); return d > 30 && v > b.v ? { v, h: k * 10 + 5 } : b; }, { v: sat * 0.04, h: main }).h;
    const cast = s.tone === 'pure' ? 0 : sat / (px.length / (4 * 97)) > 0.03 ? 1 : 0;
    const inks = [{ c: rgb(main, cast * 0.6, cast ? 0.955 : 1) }, { c: rgb(main, cast * 0.55, cast ? 0.11 : 0.05), dark: true }].map((k) => {
      const v = lum(...k.c), low = (n) => table((x, y) => { const q = L[y * cw + x]; return (Math.max(v, q) + 0.05) / (Math.min(v, q) + 0.05) < n ? 1 : 0; });
      let hot = null; // the lead words can take the second colour of the picture, as light or dark as they need to be
      if (s.tone === 'hot' && cast) { const c = rgb(warm, 0.9, k.dark ? 0.27 : 0.72), u = lum(...c); hot = { c, t: table((x, y) => { const q = L[y * cw + x]; return (Math.max(u, q) + 0.05) / (Math.min(u, q) + 0.05) < 3 ? 1 : 0; }) }; }
      return { ...k, big: hot?.t || low(3), small: low(4.5), lead: hot?.c || k.c };
    });
    // 4. Fixed corners first: they are short, and the rest has to live with them.
    const placed = [], fixed = [];
    const put = (b, x, y, c) => { placed.push({ b, x, y, c }); };
    const corner = (bs, spots, what, ink) => { const pair = [ink, inks.find((q) => q !== ink)], near2 = spots.slice(0, 2); for (const [b, k, [sx, sy]] of [...bs.flatMap((b) => pair.flatMap((k) => near2.map((p) => [b, k, p]))), ...spots.slice(2).flatMap((p) => bs.flatMap((b) => pair.map((k) => [b, k, p])))]) { const l = lay(b, 1, sx < 0 ? 'r' : 'l'), x = sx < 0 ? W - M - l.w : M, y = sy < 0 ? H + sy - l.h : sy, rs = move(l.ink, x, y); if (l.w > W - 2 * M || share(far, rs) > 0 || share(k.small, rs) > 0.02 || share(busy, rs) > 0.12 || fixed.some((f) => hit(f, box(l, x, y, 20)))) continue; put(l, x, y, k.c); fixed.push(box(l, x, y)); return true; } res.bad.push(`${what}放不下：那个角上有不能挡的东西，或底图太花、颜色太近。去掉它、写短，或换一张底图`); return false; };
    const plan = (ink) => {
      const best = { v: -1 };
      const spot = (l, rs0, x, y, pad, table2, low, most) => { const rs = move(rs0, x, y); if (share(table2, rs) > 0 || share(low, rs) > 0.02 || share(busy, rs) > most) return null; const f = box(l, x, y, pad); return fixed.some((q) => hit(q, f)) ? null : rs; };
      const top = fixed.some((f) => f.t < 200) ? 124 : M, end = s.field ? py - 44 : fixed.some((f) => f.t > 1200) ? H - 100 : H - M; // with a field, words stay on it
      for (const b of s.big) for (let z2 = s.cap; z2 >= s.least; z2 *= 0.965) {
        const l = lay(b, z2, 'l'); if (l.w > W - 2 * M + 1 || l.h > end - top) continue;
        const spots = [];
        for (const x of b.down || l.w < 520 ? [M, W - M - l.w] : [M, (W - l.w) / 2]) for (let y = top; y <= end - l.h; y += C) { const rs = spot(l, l.ink, x, y, 26, near, ink.big, 0.06); if (rs) spots.push({ x, y, d: Math.abs(y - top) }); }
        if (!spots.length) continue;
        res.most = Math.max(res.most || 0, z2);
        // One place at the top, one as close as it gets to what is kept clear, on each side.
        const tries = [...new Set(spots.filter((q, k) => !k || spots[k - 1].x !== q.x || q.y - spots[k - 1].y > C || spots[k + 1]?.x !== q.x || spots[k + 1].y - q.y > C))].slice(0, 6);
        for (const q of tries) {
          const lead = box(l, q.x, q.y), base = Math.sqrt((l.ink.reduce((a, r) => a + (r.r - r.l) * (r.b - r.t), 0)) / (W * H)) * 1.15 - q.d / 6000 - (q.x === M ? 0 : 0.012);
          if (base + 0.4 < best.v) continue;
          for (const [n, split] of s.splits.entries()) for (let k = 1; k >= 0.72; k -= 0.07) {
            const got = [], used = [lead]; let score = 0;
            for (const part of split) {
              let pick = null;
              for (const side of ['l', 'r']) {
                const g = lay(part, k, side), xs = side === 'r' ? [W - M - g.w] : [M, lead.l, lead.r + 52]; if (g.w > W - 2 * M) continue;
                for (const x of new Set(xs)) { if (x + g.w > W - M + 1) continue; for (let y = top; y <= end - g.h; y += C) {
                  const f = box(g, x, y, 34); if (used.some((u) => hit(u, f))) continue;
                  const o = used.at(-1), away = Math.min(Math.abs(y - lead.t), Math.abs(y + g.h - lead.b), Math.abs(y - o.b - 48), Math.abs(end - y - g.h) + 70), v = -away / 700 - (side === 'l' && x !== M && x !== lead.l ? 0.02 : 0) - (part !== split[0] && Math.abs(x - got[0].x) > 2 && Math.abs(x + g.w - got[0].x - got[0].g.w) > 2 ? 0.05 : 0);
                  if (pick && v <= pick.v) continue; if (!spot(g, g.ink, x, y, 26, far, ink.small, 0.03)) continue; pick = { g, x, y, v };
                } }
              }
              if (!pick) break; got.push(pick); used.push(box(pick.g, pick.x, pick.y)); score += pick.v / split.length;
            }
            if (got.length < split.length) continue;
            const v = base + 0.35 * k + score - n * 0.03; if (v > best.v) Object.assign(best, { v, l, q, got, size: z2, down: !!b.down }); break;
          }
        }
      }
      return best;
    };
    const tops = inks.map((k) => { const l = lay(s.big[0], s.least, 'l'); let n = 0; for (let y = 124; y < 800; y += 40) n += 1 - share(k.big, move(l.ink, M, y)); return n; }), order = tops[0] >= tops[1] ? inks : [inks[1], inks[0]];
    if (s.brand) corner([s.brand], [[1, 56], [-1, 56]], '左上角的品牌名', order[0]);
    if (s.tag) corner([s.tag], [[-1, 58], [1, 58]], '右上角的标签', order[0]);
    if (s.foot.length) { // the bottom corners of a real photo are often busy: then the first clean place above them
      const up = [...Array(38).keys()].flatMap((k) => [[1, -44 - k * 24], [-1, -44 - k * 24]]);
      corner(s.foot, up, '最下面的说明和来源', order[0]);
    }
    let ink = order[0], best = plan(ink); if (best.v < 0) { const other = plan(order[1]); if (other.v >= 0) { best = other; ink = order[1]; } }
    if (best.v < 0) res.bad.push(res.most ? `大字放得下（最大 ${Math.round(res.most)} px），其余的字没地方放。删掉几条 facts 或缩短 line，或换一张留白更多的底图` : `底图上找不到能放大字的地方（至少要 ${s.least} px）。检查 keep 是不是圈得太大，或换一张留白更多的底图`);
    else {
      put(best.l, best.q.x, best.q.y, ink.lead); for (const g of best.got) put(g.g, g.x, g.y, ink.c);
      // How close the lead words come to each thing kept clear, by ink.
      const rs = move(best.l.ink, best.q.x, best.q.y); let min = { d: 1e9 };
      for (const e of each) for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (e.on(x, y)) { const a = x * C + 4, b = y * C + 4; for (const r of rs) { const dx = Math.max(r.l - a, 0, a - r.r), dy = Math.max(r.t - b, 0, b - r.b), d = Math.hypot(dx, dy); if (d < min.d) { const u = Math.max(r.l, Math.min(r.r, a)), v = Math.max(r.t, Math.min(r.b, b)); min = { d, name: e.name, at: d < 200 ? [(u + a) / 2, (v + b) / 2] : [u, v] }; } } }
      Object.assign(res, { size: Math.round(best.size), down: best.down, gap: Math.round(min.d), near: min.name, at: min.at });
    }
    const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const svg = placed.map(({ b, x, y, c }) => b.draw.map((o) => `<text x="${(x + o.x).toFixed(1)}" y="${(y + o.y).toFixed(1)}" fill="rgb(${c})" style="font: ${o.q.w} ${o.z.toFixed(1)}px ${o.q.f.replace(/"/g, "'")}">${esc(o.q.t)}</text>`).join('')).join('');
    root.style.background = s.field || '#fff';
    img.style.cssText = `position: absolute; left: 0; top: ${py}px; width: ${W}px; height: ${ph}px; object-fit: cover; object-position: ${s.focus[0]}% ${s.focus[1]}%`;
    root.querySelectorAll('[data-warm]').forEach((e) => e.remove());
    root.insertAdjacentHTML('beforeend', `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="position: absolute; left: 0; top: 0">${svg}</svg>`);
  }
  return out;
}
