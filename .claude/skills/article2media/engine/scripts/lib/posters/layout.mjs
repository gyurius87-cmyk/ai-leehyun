// The 14 posters, each 1080 × 1440 with a layout of its own. A function takes the poster's data and palette and
// returns the inside of the poster; styles are inline because no two types share any (the photo poster is placed in the page, see photo.mjs). settle() runs in the page:
// it shrinks text marked data-fit to its box, hangs the margin notes, fits the specimens, and reports what is wrong.
import { breakLines, emWidth } from '../openers.mjs';
import { ICONS } from '../guide/icons.mjs';
import { character, IDEAS, part } from './figures.mjs';
import { PALETTES } from './palettes.mjs';
import { photoFonts, photoSpec } from './photo.mjs';
import { placeLabels } from './place.mjs';

export const SIZE = { w: 1080, h: 1440 };
const SANS = "'Noto Sans SC','PingFang SC',sans-serif", SERIF = "'Noto Serif SC','Songti SC',serif", LUB = "'WDXL Lubrifont SC','PingFang SC',sans-serif";
const ARC = `'Archivo','Helvetica Neue',${SANS}`, HAND = "'Zhi Mang Xing','Kaiti SC',cursive", MONO = `'Space Mono',${SANS}`;
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const br = (s) => esc(s).replace(/\n/g, '<br>');
const range = (n) => [...Array(n).keys()];
const px = (n) => Math.round(n * 10) / 10;
const at = (x, y, s, t = '', tag = 'div', attr = '') => `<${tag} ${attr} style="position: absolute; left: ${px(x)}px; top: ${px(y)}px; ${s}">${t}</${tag}>`;
const svgAt = (body, w = SIZE.w, h = SIZE.h, y = 0) => `<svg aria-hidden="true" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="position: absolute; left: 0; top: ${y}px">${body}</svg>`;
const NARROW = 0.8; // WDXL Lubrifont
const sum = (a) => a.reduce((x, y) => x + y, 0);

/** Break a headline into the number of lines that makes it largest inside w × h. */
export function head(text, { w, h = 9999, max, n = 2, lh = 1.1, fw = 1 }) { // fw: how wide the face runs against 1 em
  let best = null;
  for (let k = 1; k <= n; k++) {
    const l = k === 1 && !text.includes('\n') ? [text] : breakLines(text, Math.max(k, 2), 0, 1.5);
    const s = Math.min(max, w / (Math.max(...l.map(emWidth)) * fw), h / (lh * l.length));
    if (!best || s > best.s * 1.08) best = { l, s };
  }
  return { s: Math.floor(best.s), l: best.l, html: best.l.map(esc).join('<br>'), h: Math.floor(best.s) * lh * best.l.length };
}
const h1 = (t, o, s) => `<h1 style="font-size: ${t.s}px; line-height: ${o.lh || 1.1}; white-space: nowrap; ${s}">${t.html}</h1>`;
/** The last line of a poster: what it is based on, and whose it is. */
const credit = (d, x) => [d.source, x.handle].filter(Boolean).map(esc).join('　');
const foot = (d, x) => [d.note ? br(d.note) : '', credit(d, x)].filter(Boolean).join('<br>');
/** For full-bleed posters the credit is a strip of its own. */
const strip = (d, x, bg, on) => (credit(d, x) || d.note ? `<div style="height: 56px; box-sizing: border-box; padding: 0 56px; display: flex; align-items: center; justify-content: space-between; background: ${bg}; color: ${on}; font-size: 24px; font-weight: 500; white-space: nowrap"><span>${esc(d.note || '')}</span><span>${credit(d, x)}</span></div>` : '');

const RANKS = { 3: ['夯', '人上人', '拉完了'], 4: ['夯', '顶级', '人上人', '拉完了'], 5: ['夯', '顶级', '人上人', 'NPC', '拉完了'] };
const POSTERS = {
  // Rank is size: bands, type and colour shrink together from top to bottom.
  tier(d, p, x) {
    const n = d.tiers.length, st = strip(d, x, p.head, p.on), pickN = { 3: [0, 2, 4], 4: [0, 1, 2, 4], 5: [0, 1, 2, 3, 4] }[n];
    const want = { 3: [600, 400, 240], 4: [530, 340, 230, 140], 5: [470, 300, 220, 150, 100] }[n], room = 1240 - (st ? 56 : 0);
    const names = d.tiers.map((t, i) => t.name || RANKS[n][i]);
    const rows = d.tiers.map((t, i) => {
      const items = t.items.map((v) => (typeof v === 'string' ? { t: v } : v)), why = items.some((v) => v.s);
      const two = !why && items.length > 3 && Math.max(...items.map((v) => emWidth(v.t))) <= 7;
      const fs = Math.min([72, 58, 48, 36, 34][pickN[i]], (two ? 290 : 620) / Math.max(...items.map((v) => emWidth(v.t))));
      return { items, two, fs, lines: two ? Math.ceil(items.length / 2) : items.length, why: items.filter((v) => v.s).length };
    });
    const need = (r, k) => r.lines * r.fs * k * 1.25 + (r.lines - 1) * r.fs * k * 0.32 + r.why * Math.max(28, r.fs * k * 0.5) * 1.35 + 48;
    let k = 1;
    while (k > 0.62 && sum(rows.map((r) => need(r, k))) > room) k -= 0.02;
    const min = rows.map((r) => need(r, k)), spare = Math.max(0, room - sum(min)), w = want.map((v, i) => Math.max(0, v * (room / 1240) - min[i])), tw = sum(w) || 1;
    const hs = min.map((m, i) => m + (spare * w[i]) / tw);
    const t = head(d.title, { w: 968, h: 150, max: 124, n: 2, lh: 1.05, fw: NARROW });
    return { root: `display: flex; flex-direction: column; background: ${p.head}; font-family: ${SANS}`, body: `<div style="height: 200px; box-sizing: border-box; padding: 0 56px; display: flex; align-items: center; color: ${p.on}">${h1(t, { lh: 1.05 }, `font-family: ${LUB}`)}</div>
${rows.map((r, i) => {
      const [bg, c] = p.bands[pickN[i]], fs = px(r.fs * k), big = Math.min([300, 150, 96, 72, 50][pickN[i]], 300 / Math.max(1, emWidth(names[i])), hs[i] * 0.72);
      return `<div data-box style="height: ${px(hs[i])}px; box-sizing: border-box; background: ${bg}; color: ${c}; padding: 0 56px; display: flex; align-items: center; gap: 48px"><div style="flex: 0 0 300px; font-family: ${LUB}; font-size: ${px(big)}px; line-height: 1; white-space: nowrap">${esc(names[i])}</div><div style="${r.two ? 'display: grid; grid-template-columns: 1fr 1fr; flex: 1' : 'display: flex; flex-direction: column'}; gap: ${px(fs * 0.32)}px; font-size: ${fs}px; font-weight: ${fs > 40 ? 900 : 700}; line-height: 1.25; white-space: nowrap">${r.items.map((v) => `<div>${esc(v.t)}${v.s ? `<p style="font-size: ${px(Math.max(28, fs * 0.5))}px; font-weight: 500; line-height: 1.35">${esc(v.s)}</p>` : ''}</div>`).join('')}</div></div>`;
    }).join('\n')}${st}` };
  },

  // The tall column proves the headline; the headline sits in the space the short ones leave.
  data(d, p, x) {
    const v = d.bars.map((b) => b.value), max = Math.max(...v), hero = v.indexOf(max), n = v.length, base = 1196, W = 960;
    const time = d.bars.every((b) => /^(公元)?前?\d{3,4}\s*年?$/.test(String(b.name).trim())), wide = time ? 0 : Math.min(204, 330 - n * 12);
    const gap = Math.min(24, 120 / n), rest = wide ? (W - wide - gap * (n - 1)) / (n - 1) : (W - gap * (n - 1)) / n;
    const cols = []; let cx = 60;
    d.bars.forEach((b, i) => { const w = i === hero && wide ? wide : rest; cols.push({ x: cx, w }); cx += w + gap; });
    const label = (i) => String(d.bars[i].label ?? v[i]), lab = Math.min(44, ...d.bars.map((b, i) => (cols[i].w + gap - 4) / Math.max(1, emWidth(label(i)))));
    // Try the text block at several places and widths; keep the one that leaves the tallest columns and a big headline.
    let best = null;
    for (const [tx, tw] of [[60, 960], [60, 800], [60, 680], [60, 580], [cols[0].x + cols[0].w + 34, 960 - cols[0].w - 34], [340, 680], [440, 580]]) {
      const t = head(d.title, { w: tw - 8, h: 280, max: 116, n: 3, lh: 1.14 }), ls = 38, lead = d.lead ? Math.ceil((emWidth(d.lead) * ls * 1.04) / (tw - 20)) * ls * 1.6 + 28 : 0, bottom = 84 + t.h + lead;
      const u = Math.min(...cols.map((c, i) => (base - (c.x < tx + tw && c.x + c.w > tx - 10 ? bottom + 96 : i === hero && wide ? 100 : 150)) / v[i]));
      const score = (u * max) / 1000 + (t.s / 116) * 0.75;
      if (u > 0 && (!best || score > best.score)) best = { score, u, t, tx, tw };
    }
    const { u, t, tx, tw } = best;
    const names = d.bars.map((b, i) => { const nm = String(b.name); return !time && emWidth(nm) > (i === hero && wide ? 6 : 3) ? breakLines(nm, 2, 0) : [nm]; });
    const cat = Math.min(28, ...names.map((l, i) => (i === hero && wide ? 99 : (cols[i].w + gap - 6) / Math.max(...l.map(emWidth)))));
    return { root: `background: ${p.bg}; color: ${p.ink}; font-family: ${SANS}`, body:
      at(tx, 84, `width: ${px(tw)}px`, `${h1(t, { lh: 1.14 }, 'font-weight: 900; letter-spacing: -2px')}${d.lead ? `<p style="margin-top: 28px; padding-right: 14px; font-size: 38px; line-height: 1.6; color: ${p.mut}">${esc(d.lead)}</p>` : ''}`)
      + d.bars.map((b, i) => {
        const { x: bx, w } = cols[i], h = Math.max(6, v[i] * u), inIt = i === hero && w >= 150 && h > 200, two = names[i];
        return at(bx, base - h, `width: ${px(w)}px; height: ${px(h)}px; background: ${i === hero ? p.lead : i === d.hot ? p.hot : p.bar}`, inIt ? `<div style="padding: 24px 0 0 20px; font-family: ${ARC}; font-size: ${px(Math.min(148, (w - 30) / (emWidth(label(i)) * 0.82)))}px; font-weight: 900; font-stretch: 75%; line-height: 1; color: ${p.on}; white-space: nowrap">${esc(label(i))}</div>` : '')
          + (inIt ? '' : at(bx - gap / 2, base - h - lab * 1.32, `width: ${px(w + gap)}px; text-align: center; font-family: ${ARC}; font-size: ${px(lab)}px; font-weight: 800; line-height: 1.2; white-space: nowrap`, esc(label(i))))
          + at(bx - gap / 2, base + 18, `width: ${px(w + gap)}px; text-align: center; font-size: ${px(i === hero && wide ? Math.min(34, (w + gap) / Math.max(...two.map(emWidth))) : cat)}px; font-weight: 700; line-height: 1.3; white-space: nowrap`, two.map(esc).join('<br>'));
      }).join('') + at(60, 1310, `width: 960px; height: 90px; display: flex; flex-direction: column; justify-content: flex-end; font-size: 25px; line-height: 1.5; color: ${p.mut}`, `<p>${foot(d, x)}</p>`, 'div', 'data-fit="22"') };
  },

  // Four or six colours, one character each. Two axes turn four cells into a quadrant.
  quiz(d, p, x) {
    const axes = d.x && d.y && d.cells.length === 4, st = strip(d, x, p.bg, p.on), rows = d.cells.length / 2, t = head(d.title, { w: 968, h: 150, max: 136, n: 2, lh: 1.02, fw: NARROW });
    const cw = axes ? 496 : 540, ch = (1440 - (axes ? 296 : 220) - (st ? 56 : 0)) / rows, fig = Math.min(310, ch - 250), side = ch < 460;
    const nm = Math.min(84, (cw - 76) / Math.max(...d.cells.map((c) => emWidth(c.name)))), ax = (s) => `<span style="writing-mode: vertical-rl; place-self: center">${esc(s)}</span>`;
    const cell = (c, i) => {
      const [bg, ink] = p.cells[i], words = `<div><h2 style="font-family: ${LUB}; font-size: ${px(side ? Math.min(nm, 72) : nm)}px; line-height: 1.1">${esc(c.name)}</h2><p style="font-size: ${side ? 32 : 34}px; font-weight: 700; line-height: 1.4; margin-top: 8px">${br(c.text)}</p></div>`;
      return `<div data-box style="background: ${bg}; color: ${ink}; padding: ${side ? '26px 36px 28px' : '40px 36px'}; box-sizing: border-box; display: flex; flex-direction: column; justify-content: space-between; ${side ? 'position: relative' : ''}">${side ? `<div style="align-self: flex-end">${character(c.figure, Math.min(230, ch - 180), ink, bg)}</div>` : character(c.figure, fig, ink, bg)}${words}</div>`;
    };
    const grid = `<div style="flex: 1; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-template-rows: repeat(${rows}, minmax(0, 1fr))">${d.cells.map(cell).join('')}</div>`;
    return { root: `background: ${p.bg}; font-family: ${SANS}; display: flex; flex-direction: column`, body:
      `<div style="height: ${axes ? 236 : 220}px; box-sizing: border-box; padding: 0 56px; display: flex; align-items: center; color: ${p.on}">${h1(t, { lh: 1.02 }, `font-family: ${LUB}`)}</div>`
      + (axes ? `<div style="height: 60px; padding: 0 0 0 88px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); color: ${p.on}; font-size: 34px; font-weight: 700">${d.x.map((s) => `<span style="padding-left: 36px">${esc(s)}</span>`).join('')}</div><div style="display: flex; flex: 1"><div style="width: 88px; display: grid; grid-template-rows: repeat(2, minmax(0, 1fr)); color: ${p.on}; font-size: 34px; font-weight: 700">${d.y.map(ax).join('')}</div>${grid}</div>` : grid) + st };
  },

  // [-删掉的-] struck through, [+加上的+] in the pen, (旁批) hung in the margin beside its line.
  redline(d, p, x) {
    const t = head(d.title, { w: 968, max: 104, n: 1 }), out = p.out || p.ink, f = foot(d, x), notes = [];
    const body = redlineParts(d.text).map((s) => {
      if (s.note) notes.push(s.note);
      const mark = s.note ? ` data-note="${notes.length - 1}"` : '';
      if (s.k === 'del') return `<span${mark} style="text-decoration: line-through; text-decoration-color: ${p.pen}; text-decoration-thickness: .11em; color: ${p.gone}">${br(s.t)}</span>`;
      if (s.k === 'ins') return `<span${mark} style="font-family: ${HAND}; color: ${p.pen}; font-size: 1.4em; line-height: 1; padding: 0 .1em">${br(s.t)}</span>`;
      return `<span${mark}>${br(s.t)}</span>`;
    }).join(''), result = redlineResult(d.text), long = emWidth(result) > 68, rs = emWidth(result) <= 36 ? 74 : emWidth(result) <= 45 ? 64 : 56;
    const sh = (long ? 730 : 800) - (f ? 20 : 0), ry = 212 + sh + 44, tw = notes.length ? 616 : 860;
    return { root: `background: ${p.bg}; color: ${out}; font-family: ${SERIF}`, body:
      at(56, 56, 'width: 968px', h1(t, {}, 'font-weight: 900'))
      + at(56, 212, `width: 968px; height: ${sh}px; background: ${p.paper}; box-shadow: 0 18px 50px rgba(20,24,32,.16)`, '', 'div', 'data-sheet')
      + at(110, 246, `width: ${tw}px; height: ${sh - 68}px; display: flex; align-items: center; color: ${p.ink}; font-size: 44px; line-height: 2.02; background: ${p.paper}`, `<p>${body}</p>`, 'div', 'data-fit="32" data-redline')
      + notes.map((n, i) => at(748, 0, `width: 256px; font-family: ${HAND}; color: ${p.pen}; background: ${p.paper}; font-size: 46px; line-height: 1.15`, br(emWidth(n) > 5.6 ? breakLines(n, Math.ceil(emWidth(n) / 5.4), 0).join('\n') : n), 'div', `data-hang="${i}"`)).join('')
      + at(56, ry, `font-size: 34px; font-weight: 600; color: ${p.tag}`, esc(d.after || '改完'), 'p')
      + at(56, ry + 50, `width: 968px; height: ${1440 - ry - 50 - (f ? 100 : 46)}px; font-size: ${rs}px; font-weight: 900; line-height: 1.5; overflow: hidden`, `<p>${br(result)}</p>`, 'div', 'data-fit="36"')
      + (f ? at(56, 1364, 'width: 968px; font-size: 25px; line-height: 1.4; font-weight: 600', f) : '') };
  },

  // One figure carries the thought.
  idea(d, p, x) {
    const f = foot(d, x), { svg, labels } = IDEAS[d.figure][2](p, d.a, d.b, d.mid), t = head(d.title, { w: 912, h: f ? 262 : 290, max: 132, n: 3, lh: 1.12 });
    return { root: `background: ${p.bg}; color: ${p.ink}; font-family: ${SANS}`, body: svgAt(svg, 1080, 1010)
      + labels.filter((l) => l[4]).map(([lx, ly, c, al, s, w = 440, big = 46]) => { const fs = Math.min(big, w / Math.max(...s.split('\n').map(emWidth))); return at(lx, ly, `width: ${w}px; text-align: ${al}; color: ${c}; font-size: ${px(fs)}px; font-weight: 700; line-height: 1.3; white-space: nowrap`, br(s), 'div', 'data-on'); }).join('')
      + at(84, 1052, `width: 912px; height: ${f ? 270 : 300}px; display: flex; align-items: center`, h1(t, { lh: 1.12 }, 'font-weight: 900; letter-spacing: -2px'))
      + (f ? at(84, 1348, 'width: 912px; font-size: 25px; font-weight: 500; line-height: 1.4', f) : '') };
  },

  // A thermal receipt. The last figure is the only big one.
  receipt(d, p, x) {
    const row = (a) => `<div style="display: flex; justify-content: space-between; gap: 20px"><span style="white-space: nowrap">${esc(a[0])}</span><span style="text-align: right">${esc(a[1])}</span></div>`, t = head(d.title, { w: 640, h: 200, max: 86, n: 2, lh: 1.16 });
    const edge = `polygon(${range(28).map((i) => `${px((i / 27) * 100)}% ${i % 2 ? '0px' : '18px'}`).join(', ')}, ${range(28).map((i) => `${px(100 - (i / 27) * 100)}% ${i % 2 ? '100%' : 'calc(100% - 18px)'}`).join(', ')})`;
    const unit = d.total.unit || '', vs = Math.min(168, 640 / (String(d.total.value).length * 0.56 + emWidth(unit) * 0.52 + 0.2)), rows = sum(d.groups.map((g) => g.length)), fs = rows > 11 ? 28 : rows > 8 ? 31 : 34;
    const bars = () => { let bx = 0, s = ''; for (let i = 0; bx < 640; i++) { const w = [4, 8, 3, 12, 5, 7][(i * 7) % 6]; s += `<rect x="${bx}" y="0" width="${w}" height="92"/>`; bx += w + [5, 4, 9, 6][(i * 3) % 4]; } return s; };
    return { root: `background: ${p.bg}; color: ${p.ink}; font-family: ${MONO}`, body: at(150, 44, `width: 780px; height: 1352px; box-sizing: border-box; background: ${p.paper}; clip-path: ${edge}; padding: 84px 64px 66px; display: flex; flex-direction: column; justify-content: space-between; transform: rotate(-1.6deg); font-size: ${fs}px; line-height: 1.6`,
      `${h1(t, { lh: 1.16 }, `font-family: ${SANS}; font-weight: 900; text-align: center`)}
${d.groups.map((g, i) => `<div style="${i ? '' : 'padding-top: 26px; '}border-top: ${i ? 0 : 4}px dashed ${p.ink}; border-bottom: ${i === d.groups.length - 1 ? 0 : 4}px dashed ${p.ink}; padding-bottom: ${i === d.groups.length - 1 ? 0 : 26}px">${g.map(row).join('')}</div>`).join('\n')}
<div style="border-top: 8px solid ${p.ink}; padding-top: 22px"><p style="font-family: ${SANS}; font-weight: 700; font-size: 38px">${esc(d.total.label)}</p><p style="font-weight: 700; font-size: ${px(vs)}px; line-height: 1.05; letter-spacing: -.06em; white-space: nowrap">${esc(d.total.value)}<span style="font-family: ${SANS}; font-size: .5em; letter-spacing: 0; font-weight: 900"> ${esc(unit)}</span></p></div>
<svg aria-hidden="true" width="652" height="92" viewBox="0 0 652 92" style="fill: ${p.ink}">${bars()}</svg>
${foot(d, x) ? `<p style="font-family: ${SANS}; font-size: 27px; line-height: 1.5; text-align: center">${foot(d, x)}</p>` : ''}`, 'div', 'data-column') };
  },

  // A life as a line: years across, one measurable thing up and down.
  life(d, p, x) {
    const s = Math.min(210, 470 / emWidth(d.name)), lx = 60 + s * emWidth(d.name) + 40, lead = head(d.lead, { w: 1024 - lx, h: 200, max: 60, n: 3, lh: 1.35 }), quoteY = 74 + Math.max(s * 1.08, lead.h);
    const pts = d.points, ys = pts.map((q) => q.year), vs = [...pts.map((q) => q.value), ...(d.axis.ticks || [])], lo = Math.min(...vs), hi = Math.max(...vs), top = (d.quote ? 500 : 440), bot = 1220;
    const X = (y) => 130 + ((y - Math.min(...ys)) / (Math.max(...ys) - Math.min(...ys) || 1)) * 800, Y = (v) => (d.axis.down ? top + ((v - lo) / (hi - lo || 1)) * (bot - top) : bot - ((v - lo) / (hi - lo || 1)) * (bot - top));
    const labels = pts.map((q) => { const f = q.hot ? 50 : 34, sub = [d.axis.hideYear ? '' : q.year, q.event].filter((k) => k !== '' && k !== undefined).join(' '); return { x: X(q.year), y: Y(q.value), r: q.hot ? 28 : 14, f, sub, w: Math.max(emWidth(q.place) * f, emWidth(sub) * 27) + 6, h: f * 1.2 + 36 }; });
    const segs = labels.slice(1).map((q, i) => [labels[i].x, labels[i].y, q.x, q.y]), ticks = (d.axis.ticks || []).map((v) => [v, Y(v)]);
    const tl = ticks.map(([v, y]) => ({ x: 60, y, t: String(d.axis.label || '{v}').replace('{v}', v) }));
    const place = placeLabels(labels, segs, { avoid: ticks.map(([v, y]) => ({ x: 60, y: y + 4, w: emWidth(String(d.axis.label).replace('{v}', v)) * 26, h: 32 })), area: { x: 44, y: top - 90, w: 1000, h: bot - top + 192 }, order: ['b', 't', 'r', 'l', 'br', 'tr', 'bl', 'tl'] });
    // An axis label moves to the right end when a name needs the left one.
    const free = (q, bx) => !place.some((b, i) => bx < b.x + labels[i].w && bx + emWidth(q.t) * 26 > b.x && q.y + 4 < b.y + labels[i].h && q.y + 36 > b.y) && !segs.some(([ax, ay, cx2, cy]) => range(41).some((k) => { const sx = ax + ((cx2 - ax) * k) / 40, sy = ay + ((cy - ay) * k) / 40; return sx > bx - 14 && sx < bx + emWidth(q.t) * 26 + 14 && sy > q.y - 6 && sy < q.y + 46; }));
    const f = foot(d, x);
    return { root: `background: ${p.bg}; color: ${p.ink}; font-family: ${SERIF}`, body:
      at(60, 56, `font-size: ${px(s)}px; font-weight: 900; line-height: 1; letter-spacing: -.03em; white-space: nowrap`, esc(d.name), 'h1')
      + at(lx, 56 + Math.max(0, (s - lead.h) / 2), `font-size: ${lead.s}px; font-weight: 900; line-height: 1.35; white-space: nowrap`, lead.html)
      + (d.quote ? at(60, quoteY, 'width: 960px; height: 62px; font-size: 38px; font-weight: 600; line-height: 1.6; white-space: nowrap', `“${esc(d.quote)}”`, 'p', 'data-fit="28"') : '')
      + svgAt(`${ticks.map(([, y]) => `<path d="M60 ${px(y)}H1020" stroke="${p.ink}" stroke-width="2" stroke-dasharray="2 10"/>`).join('')}<path d="M${labels.map((q) => `${px(q.x)} ${px(q.y)}`).join('L')}" fill="none" stroke="${p.ink}" stroke-width="9" stroke-linejoin="round"/>${labels.map((q, i) => `<circle cx="${px(q.x)}" cy="${px(q.y)}" r="${pts[i].hot ? 26 : 13}" fill="${pts[i].hot ? p.hot : p.ink}" ${pts[i].hot ? `stroke="${p.ink}" stroke-width="7"` : ''}/>`).join('')}`)
      + tl.map((q) => { const w = emWidth(q.t) * 25, rx = 1020 - w; return free(q, 60) ? at(60, q.y + 6, `font-family: ${ARC}; font-size: 25px; font-weight: 700; white-space: nowrap`, esc(q.t)) : free(q, rx) ? at(rx, q.y + 6, `font-family: ${ARC}; font-size: 25px; font-weight: 700; white-space: nowrap`, esc(q.t)) : ''; }).join('')
      + labels.map((q, i) => at(place[i].x, place[i].y, `width: ${px(q.w)}px; text-align: ${/r/.test(place[i].side) ? 'left' : /l/.test(place[i].side) ? 'right' : 'center'}; line-height: 1.2; white-space: nowrap`, `<b style="font-size: ${q.f}px; font-weight: 900; line-height: 1.2">${esc(pts[i].place)}</b>${q.sub ? `<br><span style="font-size: 26px; font-weight: 600; line-height: 1.35">${esc(q.sub)}</span>` : ''}`, 'div', place[i].cost >= 200 ? 'data-cross' : '')).join('')
      + (f ? at(60, 1320, 'width: 960px; height: 84px; display: flex; flex-direction: column; justify-content: flex-end; font-size: 25px; line-height: 1.5; font-weight: 600', `<p>${f}</p>`, 'div', 'data-fit="22"') : '') };
  },

  // Chinese reads down the page like a stage script; words with Latin letters in them read across.
  dialogue(d, p, x) {
    const across = d.dir ? d.dir === 'across' : /[A-Za-z]{2,}/.test(d.lines.map((l) => l.text).join('')), whoFirst = d.lines[0].who, f = foot(d, x);
    if (across) {
      const t = head(d.title, { w: 940, max: 84, n: 1 });
      return { root: `background: ${p.bg}; color: ${p.ink}; font-family: ${SERIF}`, body: at(70, 72, '', h1(t, {}, 'font-weight: 900'))
        + at(70, 200, 'width: 940px; height: 1130px; display: flex; flex-direction: column; justify-content: space-between; font-size: 66px', d.lines.map((l) => `<div style="padding-bottom: .3em; ${l.lead || l.who === whoFirst ? 'padding-right' : 'text-align: right; padding-left'}: ${l.lead ? 0 : 2}em"><span style="font-size: .55em; font-weight: 600; color: ${p.who}">${esc(l.who)}</span><p style="font-size: ${l.lead ? 2 : 1}em; text-wrap: balance; line-height: ${l.lead ? 1.25 : 1.4}; font-weight: ${l.lead ? 900 : 400}; ${l.lead ? `color: ${p.lead}` : ''}">${br(l.text)}</p></div>`).join(''), 'div', 'data-fit="30"')
        + (f ? at(70, 1354, 'width: 940px; font-size: 27px; line-height: 1.5', f, 'p') : '') };
    }
    const t = head(d.title, { w: 1100, max: 132, n: 1 }), W = f ? 64 : 0, tall = Math.max(...d.lines.filter((l) => l.lead).flatMap((l) => l.text.split('\n').map(emWidth))) * 68 * 1.02 + 164, drop = Math.max(0, Math.min(190, 1296 - W - tall)); // the lead starts lower when there is room
    return { root: `background: ${p.bg}; color: ${p.ink}; font-family: ${SERIF}`, body: at(64, 72, `width: 952px; height: ${1296 - W}px; writing-mode: vertical-rl; display: flex; flex-direction: column; justify-content: space-between; font-size: 44px`,
      `<h1 style="font-size: ${px(t.s / 44)}em; font-weight: 900; line-height: 1.1; letter-spacing: .08em; white-space: nowrap; color: ${p.title || p.ink}">${t.html}</h1>${d.lines.map((l) => `<div style="display: flex; gap: .77em; align-items: flex-start; ${l.lead ? `padding-top: ${px(drop)}px` : ''}"><span style="flex: 0 0 auto; font-size: .73em; font-weight: 600; line-height: 1.5; min-height: 4em; color: ${p.who}; white-space: nowrap">${esc(l.who)}</span><p style="font-size: ${l.lead ? 1.55 : 1}em; line-height: ${l.lead ? 1.5 : 1.45}; font-weight: ${l.lead ? 900 : 400}; ${l.lead ? `color: ${p.lead}` : ''}">${br(l.text)}</p></div>`).join('')}`, 'div', 'data-fit="32"')
      + (f ? at(64, 1330, 'width: 952px; text-align: right; font-size: 28px; line-height: 1.5', f, 'p') : '') };
  },

  // Specimens in a grid. Every mark is drawn to the same optical size, whatever its glyph box is.
  atlas(d, p, x) {
    const n = d.items.length, cols = n === 4 || n === 8 ? 2 : n === 16 ? 4 : 3, rows = n / cols, f = foot(d, x), ch = (1440 - 112 - 176 - (f ? 62 : 0)) / rows, cw = 968 / cols;
    const t = head(d.title, { w: d.sub ? 620 : 968, max: 116, n: 1 }), sub = d.sub ? head(d.sub, { w: 330, h: 104, max: 34, n: 2, lh: 1.4 }) : null, ns = Math.min(cols === 4 ? 34 : 42, (cw - 40) / Math.max(...d.items.map((i) => emWidth(i.name))));
    const ts = Math.min(cols === 4 ? 25 : 28, Math.max(24, (cw - 38) / Math.max(...d.items.map((i) => emWidth(i.text || ''))))), wraps = d.items.some((i) => emWidth(i.text || '') * ts > cw - 36);
    const mw = cw - 48, mh = ch - ns * 1.3 - ts * 1.35 * (wraps ? 2 : 1) - 58;
    const mark = (i) => (i.icon ? `<svg aria-hidden="true" width="${px(Math.min(mw, mh))}" height="${px(Math.min(mw, mh))}" viewBox="0 0 48 48" fill="none" stroke="${p.ink}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${ICONS[i.icon].d.map((q) => `<path d="${q}"/>`).join('')}</svg>` : `<svg data-ink="${esc(i.mark)}" data-w="${px(mw)}" data-h="${px(mh)}" aria-label="${esc(i.mark)}"><text style="font-family: ${SERIF}; font-weight: 900; font-feature-settings: 'locl' 0; fill: ${p.ink}">${esc(i.mark)}</text></svg>`);
    return { root: `background: ${p.bg}; color: ${p.ink}; font-family: ${SERIF}; padding: 56px`, body:
      `<div style="display: flex; justify-content: space-between; align-items: flex-end; height: 170px; padding-bottom: 30px; box-sizing: border-box">${h1(t, { lh: 1 }, 'font-weight: 900')}${sub ? `<p style="font-size: ${sub.s}px; font-weight: 600; line-height: 1.4; text-align: right; white-space: nowrap">${sub.html}</p>` : ''}</div>
<div style="display: grid; grid-template-columns: repeat(${cols}, minmax(0, 1fr)); border-top: 5px solid ${p.ink}">${d.items.map((i, k) => `<div data-box style="height: ${px(ch)}px; box-sizing: border-box; border-bottom: 2px solid ${p.ink}; ${k % cols < cols - 1 ? `border-right: 2px solid ${p.ink};` : ''} padding: 24px ${k % cols < cols - 1 ? 16 : 0}px 18px ${k % cols ? 20 : 0}px; display: flex; flex-direction: column; justify-content: space-between"><div style="align-self: flex-end; height: ${px(mh)}px; display: flex; align-items: center">${mark(i)}</div><div><h2 style="font-size: ${px(ns)}px; font-weight: 900; line-height: 1.3; white-space: nowrap">${esc(i.name)}</h2>${i.text ? `<p style="font-size: ${px(ts)}px; font-weight: 600; line-height: 1.35">${esc(i.text)}</p>` : ''}</div></div>`).join('')}</div>${f ? `<p style="margin-top: 20px; font-size: 25px; font-weight: 600; line-height: 1.4">${f}</p>` : ''}` };
  },

  // Exploded along one axis, names on alternate sides.
  anatomy(d, p, x) {
    const n = d.parts.length, f = foot(d, x), t = head(d.title, { w: 960, max: 118, n: 1, lh: 1, fw: NARROW }), y0 = 300, step = (1240 - y0) / (n - 1), k = Math.min(1.5, step / 134);
    const y = (i) => y0 + i * step, ts = n > 6 ? 27 : 29;
    return { root: `background: ${p.bg}; color: ${p.ink}; font-family: ${SANS}`, body: at(60, 52, '', h1(t, { lh: 1 }, `font-family: ${LUB}`))
      + svgAt(`<path d="M540 ${y0 - 60}V${y(n - 1) + 30}" stroke="${p.line}" stroke-width="3" stroke-dasharray="4 14" fill="none"/>${d.parts.map((q, i) => `<g transform="translate(540 ${px(y(i))}) scale(${px(k * 100) / 100})">${part(q, p)}</g><path d="M${i % 2 ? 368 : 712} ${px(y(i))}H${i % 2 ? 346 : 734}" stroke="${p.line}" stroke-width="3"/>`).join('')}`)
      + d.parts.map((q, i) => at(i % 2 ? 50 : 744, y(i) - 80, `width: 286px; height: 160px; display: flex; flex-direction: column; justify-content: center; text-align: ${i % 2 ? 'right' : 'left'}`, `<div><h2 style="font-size: ${px(Math.min(50, 286 / emWidth(q.name)))}px; font-weight: 900; line-height: 1.2; white-space: nowrap">${esc(q.name)}</h2><p style="font-size: ${ts}px; line-height: 1.45; margin-top: 4px">${br(q.text)}</p></div>`)).join('')
      + (f ? at(60, 1352, 'width: 960px; height: 64px; display: flex; flex-direction: column; justify-content: flex-end; font-size: 25px; line-height: 1.4', `<p>${f}</p>`, 'div', 'data-fit="22"') : '') };
  },

  // Stops sit on a grid the draft gives; lines run straight or at 45°.
  metro(d, p, x) {
    const pos = Object.fromEntries(d.stops.map((s) => [s.name, s.at])), xs = d.stops.map((s) => s.at[0]), ys = d.stops.map((s) => s.at[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), f = foot(d, x);
    const cw = Math.max(...xs) - x0 || 1, ch = Math.max(...ys) - y0 || 1, bottom = f ? 1290 : 1330, u = Math.min(790 / cw, (bottom - 330) / ch), ox = cw * u < 500 ? 150 : 540 - (cw * u) / 2, oy = 330 + (bottom - 330 - ch * u) / 2;
    const P = ([a, b]) => [ox + (a - x0) * u, oy + (b - y0) * u], t = head(d.title, { w: 968, max: 132, n: 1, lh: 1, fw: NARROW });
    const on = {}; d.lines.forEach((l) => new Set(l.stops).forEach((s) => { on[s] = (on[s] || 0) + 1; }));
    const segs = [], paths = d.lines.map((l) => { // straight, or straight then 45°
      const pts = [P(pos[l.stops[0]])];
      for (const s of l.stops.slice(1)) {
        const [ax, ay] = pts.at(-1), [bx, by] = P(pos[s]), dx = bx - ax, dy = by - ay, m = Math.min(Math.abs(dx), Math.abs(dy));
        if (m > 1 && Math.abs(Math.abs(dx) - Math.abs(dy)) > 1) pts.push(Math.abs(dx) > Math.abs(dy) ? [bx - Math.sign(dx) * m, ay] : [ax, by - Math.sign(dy) * m]);
        pts.push([bx, by]);
      }
      pts.slice(1).forEach((q, i) => segs.push([...pts[i], ...q]));
      return `M${pts.map((q) => q.map(px).join(' ')).join('L')}`;
    });
    const labels = d.stops.map((s) => { const big = on[s.name] > 1 || s.big, fs = big ? 48 : 38, [sx, sy] = P(s.at); return { x: sx, y: sy, r: big ? 34 : 20, big, fs, w: Math.max(emWidth(s.name) * fs, s.text ? emWidth(s.text) * 27 : 0) + 4, h: fs * 1.25 + (s.text ? 36 : 0) }; });
    const place = placeLabels(labels, segs, { area: { x: 40, y: 280, w: 1000, h: (f ? 1070 : 1130) }, pad: 20, gap: 14 });
    return { root: `background: ${p.bg}; color: ${p.ink}; font-family: ${SANS}`, body: at(56, 48, '', h1(t, { lh: 1 }, `font-family: ${LUB}`))
      + at(56, 206, 'display: flex; gap: 44px; font-size: 32px; font-weight: 700; align-items: center; white-space: nowrap', d.lines.map((l, i) => `<span style="display: flex; align-items: center; gap: 14px"><i style="width: 60px; height: 20px; background: ${p.lines[i]}; display: block"></i>${esc(l.name)}</span>`).join(''))
      + svgAt(`<g fill="none" stroke-width="32" stroke-linejoin="round" stroke-linecap="round">${paths.map((q, i) => `<path d="${q}" stroke="${p.lines[i]}"/>`).join('')}</g>${labels.map((s) => `<circle cx="${px(s.x)}" cy="${px(s.y)}" r="${s.big ? 30 : 17}" fill="${p.stop}" stroke="${p.ink}" stroke-width="${s.big ? 10 : 7}"/>`).join('')}`)
      + labels.map((s, i) => at(place[i].x, place[i].y, `width: ${px(s.w)}px; text-align: ${/r/.test(place[i].side) ? 'left' : /l/.test(place[i].side) ? 'right' : 'center'}; font-size: ${s.fs}px; font-weight: 900; line-height: 1.25; white-space: nowrap`, `${esc(d.stops[i].name)}${d.stops[i].text ? `<p style="font-size: 27px; font-weight: 500; line-height: 1.3">${esc(d.stops[i].text)}</p>` : ''}`, 'div', place[i].cost >= 200 ? 'data-cross' : '')).join('')
      + (f ? at(56, 1364, 'width: 968px; font-size: 25px; line-height: 1.4', f) : '') };
  },

  // A year at a glance with the days off filled in, or one month with a line for every day.
  calendar(d, p, x) {
    const days = (m) => new Date(Date.UTC(d.year, m, 0)).getUTCDate(), start = (m) => (new Date(Date.UTC(d.year, m - 1, 1)).getUTCDay() + 6) % 7, f = foot(d, x);
    if (d.month) {
      const n = days(d.month), s = start(d.month), rows = Math.ceil((s + n) / 7), hot = new Set(d.hot || []), t = head(d.title, { w: 560, h: 170, max: 84, n: 2, lh: 1.15 }), ch = (1440 - 350 - (f ? 96 : 52)) / rows, ds = Math.max(28, Math.min(38, 120 / Math.max(...d.days.flatMap((q) => q.split('\n').map(emWidth)), 1)));
      return { root: `background: ${p.bg}; color: ${p.ink}; font-family: ${ARC}`, body: at(56, 56, 'width: 968px; height: 200px; display: flex; align-items: center; justify-content: space-between', `<b style="font-size: 270px; font-weight: 900; font-stretch: 62%; line-height: .78; letter-spacing: -.02em">${d.month}<span style="font-family: ${SANS}; font-size: 84px; letter-spacing: 0"> 月</span></b><div style="font-family: ${SANS}">${h1(t, { lh: 1.15 }, 'font-weight: 900; text-align: right')}</div>`)
        + at(56, 296, `width: 968px; display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); column-gap: 8px; font-family: ${SANS}; font-size: 26px; font-weight: 700; color: ${p.soft}`, [...'一二三四五六日'].map((c) => `<span>${c}</span>`).join(''))
        + at(56, 344, 'width: 968px; display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); column-gap: 8px', [...range(s).map(() => '<span></span>'), ...range(n).map((i) => { const h = hot.has(i + 1); return `<div data-box style="height: ${px(ch)}px; box-sizing: border-box; border-top: 4px solid ${p.ink}; padding: 10px 4px 0 ${h ? 10 : 0}px; ${h ? `background: ${p.off}; color: ${p.onOff}` : ''}"><b style="font-size: 62px; font-weight: 900; font-stretch: 70%; line-height: 1">${i + 1}</b><p style="font-family: ${SANS}; font-size: ${px(ds)}px; font-weight: 700; line-height: 1.3; margin-top: 10px; word-break: keep-all; overflow-wrap: anywhere">${br(d.days[i] || '')}</p></div>`; })].join(''))
        + (f ? at(56, 1364, `width: 968px; font-family: ${SANS}; font-size: 25px; line-height: 1.4`, f) : '') };
    }
    const off = new Set(), work = new Set((d.work || []).map((w) => w.slice(5))), names = {};
    for (const h of d.off) { for (let q = Date.parse(h.from); q <= Date.parse(h.to || h.from); q += 864e5) { const t = new Date(q); if (t.getUTCFullYear() === d.year) off.add(t.toISOString().slice(5, 10)); } const m = Number((h.at || (h.from.startsWith(String(d.year)) ? h.from : `${d.year}-01`)).slice(5, 7)); names[m] = [names[m], h.name].filter(Boolean).join(' '); }
    const chip = (t, s) => `<span style="${s}; padding: 2px 12px">${esc(t)}</span>`;
    const mon = (m) => {
      const s = start(m), cells = [...range(s).map(() => '<span></span>'), ...range(days(m)).map((i) => { const k = `${String(m).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`; return `<span style="height: 31px; line-height: 31px; text-align: center; ${off.has(k) ? `background: ${p.off}; color: ${p.onOff}; font-weight: 800;` : work.has(k) ? `box-shadow: inset 0 0 0 3px ${p.ink};` : (s + i) % 7 > 4 ? `color: ${p.soft};` : ''}">${i + 1}</span>`; })];
      return `<div><div style="display: flex; align-items: baseline; justify-content: space-between; border-top: 4px solid ${p.ink}; padding-top: 8px; margin-bottom: 8px"><b style="font-size: 50px; font-weight: 900; font-stretch: 70%; line-height: 1">${m}</b><span style="font-family: ${SANS}; font-size: 28px; font-weight: 700; color: ${p.off}; white-space: nowrap">${esc(names[m] || '')}</span></div><div style="display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); row-gap: 2px; font-size: 24px; font-weight: 600; font-stretch: 85%">${cells.join('')}</div></div>`;
    };
    const lg = d.legend || {};
    return { root: `background: ${p.bg}; color: ${p.ink}; font-family: ${ARC}; padding: 48px 56px 40px; display: flex; flex-direction: column; justify-content: space-between`, body:
      `<div style="display: flex; align-items: flex-end; justify-content: space-between; gap: 30px"><h1 style="font-size: 236px; font-weight: 900; font-stretch: 62%; line-height: .8; letter-spacing: -4px">${d.year}</h1><p style="font-family: ${SANS}; font-size: 32px; font-weight: 700; line-height: 1.6; text-align: right; white-space: nowrap">${chip(lg.off || '放假', `background: ${p.off}; color: ${p.onOff}`)} ${esc(d.offText || `全年 ${off.size} 天`)}${work.size ? `<br>${chip(lg.work || '补班', `box-shadow: inset 0 0 0 3px ${p.ink}`)} ${esc(d.workText || `全年 ${work.size} 天`)}` : ''}</p></div>
<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px 40px">${range(12).map((i) => mon(i + 1)).join('')}</div>
<p style="font-family: ${SANS}; font-size: 24px; line-height: 1.4">${foot({ ...d, note: d.note || '每周从周一开始。' }, x)}</p>` };
  },

  // A front page: masthead, one headline, one picture, three short stories.
  frontpage(d, p, x) {
    const t = head(d.title, { w: 960, h: 320, max: 152, n: 2, lh: 1.08 }), pp = Math.min(104, 560 / emWidth(d.paper)), a = d.art, n = d.stories.length, f = foot(d, x);
    const cap = (w, s = '') => (a.caption ? `<p style="position: absolute; ${s} width: ${w}px; color: ${p.on}; font-size: 32px; font-weight: 600; line-height: 1.5">${br(a.caption)}</p>` : '');
    let art = '';
    if (a.kind === 'cards') { // cards sized by value: area follows the figure
      const mx = Math.max(...a.cards.map((c) => c.value)), dim = a.cards.map((c, i) => { const k = Math.sqrt(c.value / mx), w = i ? Math.min(168, Math.max(100, 240 * k)) : 240; return { w, h: w * 1.42 }; });
      const over = Math.min(1, (916 - dim.at(-1).w) / sum(dim.slice(0, -1).map((c) => c.w))); let cx = 18;
      art = a.cards.map((c, i) => { const { w, h } = dim[i], fs = Math.min(w * 0.62, (w * 0.8) / (emWidth(String(c.label ?? c.value)) * 0.72)), s = `position: absolute; left: ${px(cx)}px; top: ${px((i ? 386 : 374) - h)}px; width: ${px(w)}px; height: ${px(h)}px; box-sizing: border-box; border: 3px solid ${p.box}; background: ${p.card}; color: ${i ? p.ink : p.hot}; transform: rotate(${[-6, -3, 2, -2, 3, -3, 4][i % 7]}deg); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px`; cx += w * over; return `<div style="${s}"><span style="font-family: ${ARC}; font-size: ${px(fs)}px; font-weight: 900; font-stretch: 75%; line-height: 1">${esc(c.label ?? c.value)}</span><span style="font-size: ${px(Math.min(36, w * 0.24, (w - 12) / emWidth(c.name)))}px; font-weight: 900; line-height: 1.3; white-space: nowrap">${esc(c.name)}</span></div>`; }).join('') + cap(640, 'left: 300px; top: 26px;');
    } else if (a.kind === 'number') {
      const v = String(a.value), s = Math.min(380, 900 / (emWidth(v) * 0.86 + (a.unit ? emWidth(a.unit) * 0.3 : 0)));
      art = `<div style="position: absolute; left: 34px; top: 30px; color: ${p.on}; font-family: ${ARC}; font-size: ${px(s)}px; font-weight: 900; font-stretch: 75%; line-height: .8; letter-spacing: -.03em; white-space: nowrap">${esc(v)}${a.unit ? `<span style="font-family: ${SERIF}; font-size: .3em; letter-spacing: 0"> ${esc(a.unit)}</span>` : ''}</div>` + cap(900, 'left: 36px; bottom: 20px;');
    } else art = `<div style="position: absolute; inset: 0; background: url('${a.href}') center / cover; filter: grayscale(1) contrast(1.15)"></div>${a.caption ? `<p style="position: absolute; left: 0; bottom: 0; max-width: 900px; padding: 10px 20px; background: ${p.box}; color: ${p.on}; font-size: 30px; font-weight: 600; line-height: 1.45">${br(a.caption)}</p>` : ''}`;
    const cw = (976 - 36 * (n - 1)) / n;
    return { root: `background: ${p.bg}; color: ${p.ink}; font-family: ${SERIF}; padding: 44px 52px; display: flex; flex-direction: column; justify-content: space-between`, body:
      `<div style="display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 10px solid ${p.ink}; padding-bottom: 18px"><div style="font-size: ${px(pp)}px; font-weight: 900; line-height: 1; letter-spacing: .06em; white-space: nowrap">${esc(d.paper)}</div><div style="text-align: right; font-size: 27px; font-weight: 600; line-height: 1.45; white-space: nowrap">${esc(d.date)}${d.issue ? `<br>${esc(d.issue)}` : ''}</div></div>
${h1(t, { lh: 1.08 }, 'font-weight: 900; letter-spacing: -.027em')}
<div style="height: 400px; flex: 0 0 auto; background: ${p.box}; position: relative; overflow: hidden">${art}</div>
<div style="display: grid; grid-template-columns: repeat(${n}, minmax(0, 1fr)); gap: 36px; border-top: 3px solid ${p.ink}; padding-top: 26px">${d.stories.map((s) => { const h = head(s.title, { w: cw, h: 116, max: n === 2 ? 52 : 45, n: 2, lh: 1.25 }); return `<div style="display: flex; flex-direction: column; gap: 14px"><h2 style="font-size: ${h.s}px; font-weight: 900; line-height: 1.25; white-space: nowrap">${h.html}</h2><p style="font-size: 28px; line-height: 1.6">${esc(s.text)}</p></div>`; }).join('')}</div>
${f ? `<p style="font-size: 24px; line-height: 1.4; border-top: 2px solid ${p.ink}; padding-top: 14px">${f}</p>` : ''}`, attr: 'data-column' };
  },

  // Words set into a picture: only the picture and the fonts are here, placePhotos() does the rest in the page.
  photo(d, p, x) {
    const s = photoSpec(d, p, x);
    return { root: 'overflow: hidden', body: `<img alt="" src="${esc(s.src)}">${photoFonts(s)}` };
  },
};

const MARK = /\[-([\s\S]+?)-\](?:\(([^)]+)\))?|\[\+([\s\S]+?)\+\](?:\(([^)]+)\))?/g;
/** "[-删-](旁批)留[+加+]" → [{ k: 'del' | 'ins' | 'keep', t, note }]. */
export function redlineParts(text) {
  const out = []; let i = 0;
  for (const m of text.matchAll(MARK)) { if (m.index > i) out.push({ k: 'keep', t: text.slice(i, m.index) }); out.push(m[1] !== undefined ? { k: 'del', t: m[1], note: m[2] } : { k: 'ins', t: m[3], note: m[4] }); i = m.index + m[0].length; }
  if (i < text.length) out.push({ k: 'keep', t: text.slice(i) });
  return out;
}
export const redlineResult = (text) => redlineParts(text).filter((s) => s.k !== 'del').map((s) => s.t).join('');
export const redlineOriginal = (text) => redlineParts(text).filter((s) => s.k !== 'ins').map((s) => s.t).join('');

function posterHtml(d, { handle = '' } = {}) {
  const pal = PALETTES[d.type], { root, body, attr = '' } = POSTERS[d.type](d, pal[d.palette] || Object.values(pal)[0], { handle });
  return `<section class="poster" data-type="${d.type}" ${attr} style="${root}">\n${body}\n</section>`;
}
export const buildPosters = (posters, { css, handle }) => `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>${css}</style></head><body>${posters.map((d) => posterHtml(d, { handle })).join('\n')}</body></html>`;

/** Runs in the page. Returns one { over, tight, hits, cross } per poster. */
export function settle() {
  const words = (r) => { const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT), out = []; while (w.nextNode()) if (w.currentNode.data.trim() && !w.currentNode.parentElement.closest('svg')) out.push(w.currentNode); return out; };
  return [...document.querySelectorAll('.poster')].map((root) => {
    const base = root.getBoundingClientRect(), res = { over: [], tight: [], hits: [], cross: [] }, name = (t) => t.replace(/\s+/g, ' ').trim().slice(0, 14);
    const spill = (e) => e.scrollHeight > e.clientHeight + 2 || e.scrollWidth > e.clientWidth + 2;
    for (const e of root.querySelectorAll('[data-fit]')) {
      const min = Number(e.dataset.fit); let s = parseFloat(getComputedStyle(e).fontSize);
      while (spill(e) && s > min) e.style.fontSize = `${--s}px`;
      if (spill(e)) res.over.push(name(e.textContent));
    }
    // Margin notes: beside the line they are about, pushed down when they would touch.
    const hang = [...root.querySelectorAll('[data-hang]')], sheet = root.querySelector('[data-sheet]')?.getBoundingClientRect();
    if (hang.length) {
      const want = hang.map((h) => root.querySelector(`[data-note="${h.dataset.hang}"]`).getClientRects()[0].top - base.top), hs = () => hang.map((h) => h.offsetHeight), room = sheet.height - 64;
      let s = 46; while (s > 32 && hs().reduce((a, b) => a + b + 16, 0) > room) { s--; for (const h of hang) h.style.fontSize = `${s}px`; }
      const H = hs(), ys = []; let y = sheet.top - base.top + 34;
      want.forEach((w, i) => { ys[i] = Math.max(w - 2, y); y = ys[i] + H[i] + 16; });
      let end = sheet.bottom - base.top - 30;
      for (let i = ys.length - 1; i >= 0; i--) { ys[i] = Math.min(ys[i], end - H[i]); end = ys[i] - 16; }
      if (ys[0] < sheet.top - base.top + 10) res.over.push(name(hang[0].textContent));
      hang.forEach((h, i) => { h.style.top = `${ys[i]}px`; });
    }
    // Specimens: scale the ink of the glyph, not its box.
    const cx = document.createElement('canvas').getContext('2d');
    for (const g of root.querySelectorAll('svg[data-ink]')) {
      const t = g.querySelector('text'), W = Number(g.dataset.w), H = Number(g.dataset.h); cx.font = `900 200px ${getComputedStyle(t).fontFamily}`;
      const m = cx.measureText(g.dataset.ink), w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
      const k = Math.min(W / w, H / h, 1.7); g.setAttribute('preserveAspectRatio', 'none'); t.setAttribute('font-size', 200);
      g.setAttribute('viewBox', `${-m.actualBoundingBoxLeft} ${-m.actualBoundingBoxAscent} ${w} ${h}`); g.setAttribute('width', w * k); g.setAttribute('height', h * k);
    }
    // What is off the poster, out of its box, or on top of other words. Line boxes are taller than the ink, so only their middle counts.
    const lines = [];
    for (const n of words(root)) {
      const r = document.createRange(); r.selectNodeContents(n);
      const vertical = getComputedStyle(n.parentElement).writingMode !== 'horizontal-tb';
      for (const q of r.getClientRects()) {
        if (q.width < 2 || q.height < 2) continue;
        const cut = vertical ? [q.width * 0.2, 2] : [2, q.height * 0.24], b = { l: q.left + cut[0], r: q.right - cut[0], t: q.top + cut[1], b: q.bottom - cut[1], n, s: n.data };
        if (b.l < base.left + 12 || b.r > base.right - 12 || b.t < base.top + 12 || b.b > base.bottom - 12) res.over.push(name(n.data));
        const box = n.parentElement.closest('[data-box]')?.getBoundingClientRect();
        if (box && (b.r > box.right + 1 || b.b > box.bottom + 1 || b.t < box.top - 1 || b.l < box.left - 1)) res.tight.push(name(n.data));
        lines.push(b);
      }
    }
    for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) { const a = lines[i], b = lines[j]; if (a.n !== b.n && Math.min(a.r, b.r) - Math.max(a.l, b.l) > 5 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 5) res.hits.push([name(a.s), name(b.s)].join('」和「')); }
    for (const c of root.querySelectorAll('[data-cross]')) res.cross.push(name(c.textContent));
    const col = root.matches('[data-column]') ? root : root.querySelector('[data-column]');
    if (col && col.scrollHeight > col.clientHeight + 2) res.over.push('整张的内容');
    for (const k of Object.keys(res)) res[k] = [...new Set(res[k])];
    return res;
  });
}
