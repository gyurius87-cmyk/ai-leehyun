// Runs inside the page. Turns a typeset card into a drawn one: fits the type to the card, moves every written
// character a little, and redraws each box, rule, arrow, highlight and doodle as a stroke with its own wobble and
// pressure. Everything comes from a seeded generator, so the same draft always gives the same picture.
//
// Markup contract (written by layout.mjs):
//   [data-w]            text that is handwritten (characters get jittered)
//   [data-hl=y|p|g|b]   highlighter behind the text, one band per line
//   [data-ul=…]         pen underline       [data-ring=…]  loose circle around the text     [data-strike] crossed out
//   [data-box=…]        drawn frame; data-box-fill lays a loose wash under it
//   [data-rule], [data-side]   a line under / to the left of the element
//   .ar[data-dir]       arrow filling its own box; .ck checkbox; .tick / .cross marks; .dood[data-d] doodle
//   [data-link=id]      curve from the element with that data-node to this one
//   [data-wave]  wavy underline     [data-brace]  a big { filling its box     [data-from=id]  line from that word to this margin note
//   [data-draw]  JSON strokes [{p, c, w, smooth, dash, head}], points in 0–1 of the element
// Values are colour names: ink, c1, c2, c3, muted, pencil.
window.__hand = function (cfg) {
  const wob = cfg.wobble, pen = cfg.pen;
  const NS = 'http://www.w3.org/2000/svg';
  let s = 1;
  const seed = (str) => { s = 2166136261; for (const c of String(str)) s = Math.imul(s ^ c.codePointAt(0), 16777619) >>> 0; };
  const rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const sym = (a) => (rnd() * 2 - 1) * a;
  const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 0.75;
  // Smooth 1-D noise: neighbouring samples drift together, the way a hand does.
  const drift = () => { const v = Array.from({ length: 64 }, () => sym(1)); return (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return v[i & 63] * (1 - u) + v[(i + 1) & 63] * u; }; };
  const el = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };

  // ---------- writing ----------
  const OPEN = /[（《「『“‘【〈(\[]/, CLOSE = /[，。、；：？！）》」』”’】〉…—,.;:?!)\]%]/;
  const CJK = /[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF\u3000-\u303F]/;
  function tokens(text) {
    const out = [];
    let cur = '', lead = '';
    const push = () => { if (cur) out.push(cur); cur = ''; };
    for (const ch of text) {
      if (/\s/.test(ch)) { push(); out.push(' '); } else if (OPEN.test(ch)) { push(); lead += ch; } else if (CLOSE.test(ch) && (cur || (out.length && out.at(-1) !== ' '))) {
        if (cur) cur += ch; else out[out.length - 1] += ch;
        if (CJK.test(ch)) push();
      } else if (CJK.test(ch) || /[→×✓✗]/.test(ch)) { push(); out.push(lead + ch); lead = ''; } else { cur += lead + ch; lead = ''; }
    }
    push();
    if (lead) out.push(lead);
    return out;
  }
  // Short display text wraps between words, not inside them: 赚钱 never ends up as 赚 / 钱.
  const segmenter = new Intl.Segmenter('zh', { granularity: 'word' });
  function words(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes = [];
    while (walker.nextNode()) if (walker.currentNode.data.trim()) nodes.push(walker.currentNode);
    for (const n of nodes) {
      const parts = [];
      let lead = '';
      for (const { segment: g } of segmenter.segment(n.data)) {
        if (CLOSE.test(g[0]) && parts.length && !/\s$/.test(parts.at(-1))) parts[parts.length - 1] += g;
        else if (OPEN.test(g)) lead += g;
        else { parts.push(lead + g); lead = ''; }
      }
      if (lead) parts.push(lead);
      const frag = document.createDocumentFragment();
      for (const t of parts) {
        if (!t.trim()) { frag.append(t); continue; }
        const w = document.createElement('span');
        if (t.length <= 8) w.className = 'wd';
        w.textContent = t;
        frag.append(w);
      }
      n.replaceWith(frag);
    }
  }
  function write(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) if (walker.currentNode.data.trim()) nodes.push(walker.currentNode);
    for (const n of nodes) {
      const frag = document.createDocumentFragment();
      let text = n.data;
      // Punctuation right after a marked word must not start a line: it joins the last character already written.
      const lead = text.match(/^[，。、；：？！）》」』”’】]+/), before = lead && [...root.querySelectorAll('.tk')].filter((t) => t.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING).at(-1);
      if (before) { before.textContent += lead[0]; text = text.slice(lead[0].length); }
      for (const t of tokens(text)) {
        if (t === ' ') { frag.append(' '); continue; }
        const w = document.createElement('i');
        w.className = 'tk';
        w.textContent = t;
        frag.append(w);
      }
      n.replaceWith(frag);
    }
  }
  function settle(root) {
    const lines = new Map();
    for (const t of root.querySelectorAll('.tk')) { const y = Math.round((t.offsetTop + t.offsetHeight) / 6); if (!lines.has(y)) lines.set(y, []); lines.get(y).push(t); }
    const loose = root.closest('.nt') ? 1.7 : 1, amp = (parseFloat(getComputedStyle(root).fontSize) > 27 ? 0.7 : 1) * loose; // big lettering is written more carefully
    for (const list of lines.values()) {
      const slope = (sym(0.0045) - (amp > 1 ? 0.0025 : 0)) * amp, n = drift(), size = drift(), x0 = list[0].offsetLeft, dx = sym(1.4), dy = sym(0.5);
      list.forEach((t, i) => {
        const x = t.offsetLeft - x0;
        const y = slope * x + n(i * 0.33) * 0.95 * amp + gauss() * 0.4 * amp + dy;
        const k = 1 + size(i * 0.21) * 0.035 + gauss() * 0.018;
        t.style.transform = `translate(${(dx + gauss() * 0.35).toFixed(2)}px,${y.toFixed(2)}px) rotate(${(gauss() * 1.25 * amp).toFixed(2)}deg) scale(${k.toFixed(3)},${(k + gauss() * 0.02).toFixed(3)})`;
        t.style.opacity = (0.93 + n(i * 0.5 + 9) * 0.07).toFixed(3);
      });
    }
  }

  // ---------- strokes ----------
  // A stroke is a filled outline around a sampled path: width follows slow noise, ends taper a little.
  function resample(pts, step) {
    const out = [pts[0]];
    let need = step;
    for (let i = 1; i < pts.length; i++) {
      let [ax, ay] = pts[i - 1];
      const [bx, by] = pts[i];
      let d = Math.hypot(bx - ax, by - ay);
      while (d >= need) { const t = need / d; ax += (bx - ax) * t; ay += (by - ay) * t; out.push([ax, ay]); d -= need; need = step; }
      need -= d;
    }
    const last = pts.at(-1), e = out.at(-1);
    if (Math.hypot(last[0] - e[0], last[1] - e[1]) > 0.5) out.push(last);
    return out;
  }
  function outline(raw, w, { amp = 1, taper = 0.55 } = {}) {
    const p = resample(raw, wob ? 3 : 4);
    if (p.length < 2) return '';
    const nx = drift(), ny = drift(), nw = drift(), a = amp * wob, L = [], R = [];
    const q = p.map(([x, y], i) => [x + nx(i * 0.075) * a + nx(i * 0.31) * a * 0.22, y + ny(i * 0.075) * a + ny(i * 0.31) * a * 0.22]);
    for (let i = 0; i < q.length; i++) {
      const A = q[Math.max(0, i - 1)], B = q[Math.min(q.length - 1, i + 1)];
      let tx = B[0] - A[0], ty = B[1] - A[1];
      const l = Math.hypot(tx, ty) || 1;
      tx /= l; ty /= l;
      const edge = wob ? Math.min(1, taper + Math.min(i, q.length - 1 - i) * 0.16) : 1;
      const h = (w / 2) * edge * (1 + (wob ? nw(i * 0.11) * 0.24 : 0));
      L.push([q[i][0] - ty * h, q[i][1] + tx * h]);
      R.push([q[i][0] + ty * h, q[i][1] - tx * h]);
    }
    const f = (v) => v.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L');
    return `M${f(L)}L${f(R.reverse())}Z`;
  }
  const line = (x1, y1, x2, y2) => [[x1, y1], [x2, y2]];
  const quad = (a, c, b, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]; });
  const COLOR = (c) => `var(--${{ ink: 'ink', muted: 'muted' }[c] || c || 'ink'})`;

  for (const card of document.querySelectorAll('[data-card]')) {
    seed(`${cfg.seed}/${card.dataset.card}`);
    const body = card.querySelector('.c-body');
    // An opener is set in cqw: nothing to fit or draw. On a short card (4:5, 1:1) the whole of it is laid out wider and scaled down.
    if (card.querySelector('.opener')) {
      const op = card.querySelector('.opener'), inner = op.querySelector('.op-in'), H = card.clientHeight;
      let k = 1;
      const over = () => Math.ceil(inner.scrollHeight * k - H);
      Object.assign(op.style, { flex: 'none', height: `${H}px` });
      while (over() > 0 && k > 0.62) { k = Math.round((k - 0.02) * 100) / 100; Object.assign(inner.style, { flex: 'none', width: `${100 / k}%`, height: `${H / k}px`, transformOrigin: '0 0', transform: `scale(${k})` }); }
      Object.assign(card.dataset, { k, used: 1, over: Math.max(0, over()) }); continue;
    }
    for (const e of card.querySelectorAll('h1, .huge, .lab, .if, .big, .sub, aside p')) words(e);
    if (wob) for (const w of card.querySelectorAll('[data-w]')) write(w);

    // ---------- fit: the largest type the card can hold ----------
    // A notes page is written on rules: every block starts on a line, and only drawings, headings and boxes get air.
    const snap = () => { const r = 27.6 * parseFloat(card.style.getPropertyValue('--k')); for (const e of card.querySelectorAll('h1, .nk:not(.bs1)')) { const h = e.offsetHeight, next = e.nextElementSibling, air = e.tagName === 'H1' || e.matches('.nd, .ky') || next?.matches('.nd, .nh, .ky') ? 0.3 : 0.02; e.style.marginBottom = `${Math.ceil((h - r * 0.06 + r * air) / r) * r - h}px`; } };
    // Print cards run fills to the page edge on purpose, so there the words are measured instead of the boxes.
    const wide = () => {
      if (!card.classList.contains('pr')) return body.scrollWidth - body.clientWidth;
      const R = card.getBoundingClientRect(), w = document.createTreeWalker(body, NodeFilter.SHOW_TEXT), r = document.createRange();
      let most = 0;
      while (w.nextNode()) { if (!w.currentNode.data.trim()) continue; r.selectNodeContents(w.currentNode); for (const b of r.getClientRects()) most = Math.max(most, b.right - (R.right - 20), R.left + 8 - b.left); }
      return most;
    };
    const fits = () => (card.classList.contains('nt') && snap(), body.scrollHeight <= body.clientHeight + 0.5 && wide() <= 0.5 &&
      [...body.querySelectorAll('[data-fit]')].every((e) => e.scrollWidth <= e.clientWidth + 1));
    const [lo, hi] = card.dataset.kind === 'cover' ? [0.7, 1.25] : [0.72, card.clientHeight > 900 ? 1.7 : 1.42]; // a 9:16 card has room for larger type
    let a = lo, b = hi;
    card.style.setProperty('--k', b);
    if (!fits()) {
      for (let i = 0; i < 9; i++) { const m = (a + b) / 2; card.style.setProperty('--k', m); if (fits()) a = m; else b = m; }
      card.style.setProperty('--k', a);
    } else a = b;
    card.dataset.k = a.toFixed(3);
    card.dataset.over = fits() ? 0 : Math.max(1, body.scrollHeight - body.clientHeight, Math.ceil(wide()));
    // How much the words themselves fill: anything stretched to the height of the card is measured unstretched.
    if (card.matches('.pr, .dr')) { card.dataset.raw = ''; for (const e of body.children) e.style.setProperty('flex', 'none', 'important'); }
    const used = [...body.children].reduce((h, e) => h + e.offsetHeight, 0);
    if (card.dataset.raw !== undefined) { delete card.dataset.raw; for (const e of body.children) e.style.removeProperty('flex'); } // (a notes page is one block, so this is its written height)
    card.dataset.used = (used / body.clientHeight).toFixed(3);
    if (wob) for (const w of card.querySelectorAll('[data-w]')) settle(w);

    // ---------- drawing layers ----------
    const o = card.getBoundingClientRect();
    const under = el('svg', { class: 'lay under', width: o.width, height: o.height }), over = el('svg', { class: 'lay over', width: o.width, height: o.height });
    card.prepend(under);
    card.append(over);
    const box = (e) => { const r = e.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }; };
    const ink = (pts, color, w = pen, opt, layer = over) => layer.append(el('path', { d: outline(pts, w, opt), fill: COLOR(color) }));
    // Line boxes of an element's text: characters and words are boxes of their own, so group what sits on one row.
    const rows = (e) => {
      const out = [], range = document.createRange();
      range.selectNodeContents(e);
      const list = [...range.getClientRects()].filter((r) => r.height < parseFloat(getComputedStyle(e).fontSize) * 2.1);
      for (const r of list) {
        if (r.width < 1) continue;
        const cy = r.top + r.height / 2, k = out.find((v) => Math.abs(v.cy - cy) < r.height * 0.5);
        if (k) { k.l = Math.min(k.l, r.left); k.r = Math.max(k.r, r.right); } else out.push({ cy, l: r.left, r: r.right, h: r.height });
      }
      return out.map((v) => ({ x: v.l - o.left, y: v.cy - o.top - v.h / 2, w: v.r - v.l, h: v.h, fs: parseFloat(getComputedStyle(e).fontSize) }));
    };
    const arrowHead = (tip, ang, size, color, w) => { for (const d of [2.58, -2.62]) { const t = ang + d + sym(0.12 * Math.min(1, wob)), n = size * (1 + sym(0.12)); ink(quad([tip[0] + Math.cos(t) * n, tip[1] + Math.sin(t) * n], [tip[0] + Math.cos(t) * n * 0.45, tip[1] + Math.sin(t) * n * 0.45 + sym(0.8) * wob], tip), color, w, { amp: 0.3 }); } };

    const drawn = card.classList.contains('dr'), hatch = cfg.hatch && drawn; // lecture notes keep their own way of filling and marking
    const slab = (d, c) => { for (const k of ['slab0', 'slab']) under.append(el('path', { class: k, d, fill: COLOR(c) })); };
    // A slab of solid marker behind white lettering: a few overlapping strokes, so its edge is uneven.
    for (const e of card.querySelectorAll('[data-band]')) {
      let { x, y, w, h } = box(e);
      if (e.dataset.bleed !== undefined) { const r = e.dataset.bleed === 'both' ? o.width + 8 : x + w + 8; x = -8; w = r - x; }
      const n = drift(), m = drift(), top = [], bot = [], N = Math.ceil(w / 14);
      for (let i = 0; i <= N; i++) { const q = x + (w * i) / N; top.push([q, y + n(i * 0.3) * 1.8]); bot.unshift([q - 3 + rnd() * 3, y + h + m(i * 0.3) * 1.8]); }
      slab(`M${[...top, ...bot].map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}Z`, e.dataset.band);
    }
    for (const e of card.querySelectorAll('[data-disc]')) {
      const b = box(e), pad = Number(e.dataset.pad ?? 6), wide = b.w > b.h * 1.25, ry = wide ? b.h / 2 + pad * 0.5 : Math.max(b.w, b.h) / 2 + pad * 0.3, rx = wide ? b.w / 2 + pad : ry, n = drift(), P = [];
      for (let i = 0; i < 48; i++) { const t = (i / 48) * 6.2832, g = 1 + n(i * 0.35) * 0.025; P.push(`${(b.x + b.w / 2 + Math.cos(t) * rx * g).toFixed(1)} ${(b.y + b.h / 2 + Math.sin(t) * ry * g).toFixed(1)}`); }
      slab(`M${P.join('L')}Z`, e.dataset.disc);
    }
    for (const e of card.querySelectorAll('[data-bubble]')) {
      // A speech bubble; its tail points down to the left, at whoever is speaking.
      const { x, y, w, h } = box(e), r = 12, side = !!e.closest('.tell'), tail = side ? [[x, y + h * 0.78], [x - 17, y + h * 0.92], [x, y + h * 0.52]] : [[x + 62, y + h], [x + 34, y + h + 20], [x + 36, y + h]];
      const P = [[x + r, y], [x + w - r, y + sym(1.5)], [x + w - 2, y + 3], [x + w, y + r], [x + w + sym(1.5), y + h - r], [x + w - 3, y + h - 2], [x + w - r, y + h], ...(side ? [] : tail), [x + r, y + h + sym(1)], [x + 3, y + h - 3], [x, y + h - (side ? 6 : r)], ...(side ? tail : []), [x + sym(1), y + r], [x + 3, y + 2], [x + r + 3, y]];
      const D = `M${P.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}Z`;
      if (cfg.shadow) under.append(el('path', { class: 'shade', d: D, transform: 'translate(5 6)', fill: '#c9ccd1' }));
      under.append(el('path', { d: D, fill: `var(--${e.dataset.boxFill})` }));
      ink(P, e.dataset.bubble, pen);
    }
    for (const e of card.querySelectorAll('[data-box]')) {
      const { x, y, w, h } = box(e), c = e.dataset.box, j = () => sym(1.6) * wob, over1 = () => (wob ? 2 + rnd() * 4 : 0), r = wob ? 5 + rnd() * 5 : 0;
      if (cfg.shadow && drawn && e.dataset.dash === undefined && c !== 'none') under.append(el('path', { class: 'shade', d: `M${x + 6} ${y + h}L${x + w} ${y + h}L${x + w} ${y + 6}L${x + w + 6} ${y + 7}L${x + w + 6} ${y + h + 6}L${x + 7} ${y + h + 6}Z`, fill: '#c9ccd1' }));
      if (e.dataset.double !== undefined) { const d = 5; for (const [a, b] of [[[x + d, y + d], [x + w - d, y + d]], [[x + w - d, y + d], [x + w - d, y + h - d]], [[x + w - d, y + h - d], [x + d, y + h - d]], [[x + d, y + h - d], [x + d, y + d]]]) ink(line(...a, ...b), c, pen * 0.55); }
      if (e.dataset.boxFill && hatch) { // chalk is laid on its side and rubbed across in strokes
        const step = 7, col = { wash1: 'c1', wash2: 'c2', wash3: 'c3' }[e.dataset.boxFill] || 'ink';
        for (let t = step; t < w + h; t += step + sym(1)) { const x1 = Math.min(w, t), y1 = t - x1, y2 = Math.min(h, t), x2 = t - y2; if (Math.abs(x1 - x2) > 4) under.append(el('path', { class: 'hatch', d: outline(line(x + x1 - 2, y + y1 + 2, x + x2 + 2, y + y2 - 2), 2.6, { amp: 0.8 }), fill: COLOR(col) })); }
      } else if (e.dataset.boxFill) {
        const d = 3 * wob;
        under.append(el('path', { class: 'wash', d: `M${x + 2 + sym(d)} ${y + 2 + sym(d)}L${x + w - 2 + sym(d)} ${y + 2 + sym(d)}L${x + w - 1 + sym(d)} ${y + h - 1 + sym(d)}L${x + 1 + sym(d)} ${y + h - 2 + sym(d)}Z`, fill: `var(--${e.dataset.boxFill})` }));
      }
      if (c === 'none') continue;
      if (e.dataset.dash !== undefined || !wob) {
        over.append(el('path', { d: wob ? `M${x + j()} ${y + j()}L${x + w + j()} ${y + j()}L${x + w + j()} ${y + h + j()}L${x + j()} ${y + h + j()}Z` : `M${x} ${y}h${w}v${h}h${-w}z`, fill: 'none', stroke: COLOR(c), 'stroke-width': pen * 0.8, 'stroke-linecap': 'round', 'stroke-dasharray': e.dataset.dash !== undefined ? '6 5' : 'none' }));
        continue;
      }
      if (rnd() < 0.5) { // one go around, closing a little past the start
        const p = [[x + r + 6, y + j()], [x + w - r, y + j()], [x + w - 1, y + 2], [x + w + j(), y + r], [x + w + j(), y + h - r], [x + w - 2, y + h - 1], [x + w - r, y + h + j()], [x + r, y + h + j()], [x + 1, y + h - 2], [x + j(), y + h - r], [x + j(), y + r], [x + 2, y + 1], [x + r, y + j()], [x + r + 16, y + j() * 0.7]];
        ink(p, c, pen);
      } else { // four strokes that miss the corners slightly
        ink(line(x - over1(), y + j(), x + w + over1(), y + j()), c);
        ink(line(x + w + j(), y - over1(), x + w + j(), y + h + over1()), c);
        ink(line(x + w + over1(), y + h + j(), x - over1(), y + h + j()), c);
        ink(line(x + j(), y + h + over1(), x + j(), y - over1()), c);
      }
    }
    for (const e of card.querySelectorAll('[data-rule]')) { const { x, y, w, h } = box(e); ink(line(x + sym(2) * wob, y + h, x + w - (wob ? rnd() * 8 : 0), y + h + sym(1.5) * wob), e.dataset.rule, e.dataset.rule === 'muted' ? pen * 0.55 : pen); }
    for (const e of card.querySelectorAll('[data-side]')) { const { x, y, h } = box(e); ink(line(x + 1, y + 1, x + 1 + sym(1.5) * wob, y + h - 1), e.dataset.side, pen * 1.5); }
    for (const e of card.querySelectorAll('[data-hl]')) for (const r of rows(e)) {
      if (e.closest('[data-band], .tell')) continue; // on a coloured ground the word changes colour instead (CSS)
      if (hatch) { ink(line(r.x, r.y + r.h / 2 + r.fs * 0.62, r.x + r.w, r.y + r.h / 2 + r.fs * 0.6), `hl-${e.dataset.hl}`, pen * 1.1, { amp: 1 }); continue; }
      // One or two passes of a chisel tip: slanted ends, translucent, a bit off the line.
      const h = r.fs * cfg.hl, y = r.y + r.h / 2 + r.fs * cfg.hlY, sl = wob ? 2 + rnd() * 3 : 0, x1 = r.x - 2 - rnd() * 3 * wob, x2 = r.x + r.w + 1 + rnd() * 4 * wob, t = sym(1.6) * wob;
      const n1 = drift(), n2 = drift(), N = Math.max(4, Math.round((x2 - x1) / 9)), top = [], bot = [];
      for (let i = 0; i <= N; i++) { const x = x1 + ((x2 - x1) * i) / N; top.push([x + sl, y - h / 2 + (t * i) / N + n1(i * 0.4) * wob * 0.9]); bot.unshift([x - sl, y + h / 2 + (t * i) / N + n2(i * 0.4) * wob * 0.9]); }
      const f = (v) => v.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L');
      under.append(el('path', { class: 'hl', d: `M${f(top)}L${f(bot)}Z`, fill: `var(--hl-${e.dataset.hl})` }));
      if (wob && r.w > 40) under.append(el('path', { class: 'hl again', d: outline(line(x1 + 3, y + h * 0.22, x1 + (x2 - x1) * (0.45 + rnd() * 0.5), y + h * 0.2 + t / 2), h * 0.45, { amp: 0.8, taper: 1 }), fill: `var(--hl-${e.dataset.hl})` }));
    }
    for (const e of card.querySelectorAll('[data-ul]')) for (const r of rows(e)) {
      const y = r.y + r.h / 2 + r.fs * 0.6;
      ink(quad([r.x - 2, y + sym(1) * wob], [r.x + r.w / 2, y + (1 + rnd() * 2) * wob], [r.x + r.w + 3 * wob, y - rnd() * 2 * wob]), e.dataset.ul, pen, { amp: 0.7 });
      if (e.dataset.twice !== undefined) ink(quad([r.x + r.w * 0.08, y + 4], [r.x + r.w / 2, y + 5.5], [r.x + r.w * 0.86, y + 3]), e.dataset.ul, pen * 0.8, { amp: 0.7 });
    }
    for (const e of card.querySelectorAll('[data-wave]')) for (const r of rows(e)) {
      const P = [], y = r.y + r.h / 2 + r.fs * 0.62, L = 9 + rnd() * 2;
      for (let x = 0; x <= r.w + 2; x += 1.5) P.push([r.x + x, y + Math.sin((x / L) * 6.283) * 1.7]);
      ink(P, e.dataset.wave, pen * 0.95, { amp: 0.5 });
    }
    for (const e of card.querySelectorAll('[data-from]')) {
      // Run on from the underlined word, in the gap under its line, and end at the margin note.
      const src = card.querySelector(`[data-id="${e.dataset.from}"]`), r = src && rows(src).at(-1), b = rows(e)[0];
      if (!r || !b || b.x < r.x + r.w) continue;
      const y = r.y + r.h / 2 + r.fs * 0.6, ty = b.y + b.h / 2, turn = Math.max(r.x + r.w + 3, b.x - 16);
      ink([...quad([r.x + r.w, y], [(r.x + r.w + turn) / 2, y + 1.5], [turn, y]), ...quad([turn, y], [b.x - 9, y - 1], [b.x - 4, ty]).slice(1)], e.dataset.c, pen * 0.55, { amp: 0.8 });
    }
    for (const e of card.querySelectorAll('[data-brace]')) {
      const { x, y, w, h } = box(e), m = y + h / 2, a = x + w * 0.5;
      ink([...quad([x + w, y + 2], [a, y + 1], [a, y + h * 0.16]), ...quad([a, y + h * 0.16], [a + 1, m - h * 0.1], [x, m]).slice(1), ...quad([x, m], [a + 1, m + h * 0.1], [a, y + h * 0.84]).slice(1), ...quad([a, y + h * 0.84], [a, y + h - 1], [x + w, y + h - 2]).slice(1)], e.dataset.brace, pen * 1.1, { amp: 0.8 });
    }
    for (const e of card.querySelectorAll('[data-draw]')) {
      const b = box(e);
      for (const t of JSON.parse(e.dataset.draw)) {
        let P = t.p.map(([x, y]) => [b.x + x * b.w, b.y + y * b.h]);
        if (t.smooth && P.length > 2) { // Catmull-Rom through the points
          const Q = [];
          for (let i = 0; i < P.length - 1; i++) { const [p0, p1, p2, p3] = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]]; for (let j = 0; j < 12; j++) { const u = j / 12, f = (k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u * u + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * u * u * u); Q.push([f(0), f(1)]); } }
          Q.push(P.at(-1)); P = Q;
        }
        const W = pen * (t.w || 1);
        if (t.dash) { const D = resample(P, 5); for (let i = 0; i < D.length - 1; i += 3) ink(D.slice(i, i + 3), t.c, W, { amp: 0.3 }); } else ink(P, t.c, W, { amp: 1.2 });
        if (t.head) { const B = P.at(-1), A = P[Math.max(0, P.length - (t.smooth ? 5 : 2))]; arrowHead(B, Math.atan2(B[1] - A[1], B[0] - A[0]), 8, t.c, W); }
      }
    }
    for (const e of card.querySelectorAll('[data-strike]')) for (const r of rows(e)) ink(line(r.x - 2, r.y + r.h / 2 + 1 + sym(1.5) * wob, r.x + r.w + 3, r.y + r.h / 2 + sym(2.5) * wob), e.dataset.strike, pen * 0.9);
    for (const e of card.querySelectorAll('[data-ring]')) {
      const b0 = box(e), cx = b0.x + b0.w / 2, cy = b0.y + b0.h / 2, rx = b0.w / 2 + Number(e.dataset.pad ?? 7), ry = b0.h / 2 + Number(e.dataset.pad ?? 7) * 0.62, st = wob ? -2.2 + sym(0.3) : 0, turn = wob ? 6.9 : 6.284, P = [];
      for (let i = 0; i <= 60; i++) { const t = st + (turn * i) / 60, g = 1 + (wob ? (i / 60) * 0.06 - 0.02 : 0); P.push([cx + Math.cos(t) * rx * g, cy + Math.sin(t) * ry * g]); }
      ink(P, e.dataset.ring, pen * (e.dataset.thick ? 1.4 : 1), { amp: 1.1 });
    }
    for (const e of card.querySelectorAll('.ar')) {
      const { x, y, w, h } = box(e), c = e.dataset.c || 'ink', bow = (e.dataset.bow ? Number(e.dataset.bow) : sym(3)) * (wob ? 1 : 0), H = Number(e.dataset.head || 7);
      let A, B;
      if (e.dataset.dir === 'down') { A = [x + w / 2, y + 1]; B = [x + w / 2 + sym(1.5) * wob, y + h - 1]; } else if (e.dataset.dir === 'up') { A = [x + w / 2, y + h - 1]; B = [x + w / 2, y + 1]; } else if (e.dataset.dir === 'back') {
        // The way back of a cycle: out from the last step, up the margin, into the first.
        const P = [[x + w, y + h], [x + w * 0.35, y + h - 1], [x + 3, y + h - 10], [x + 1, y + h * 0.5], [x + 3, y + 10], [x + w * 0.35, y + 1], [x + w, y]];
        const S = []; for (let i = 0; i < P.length - 2; i += 2) S.push(...quad(P[i], P[i + 1], P[i + 2]));
        ink(S, c, pen); arrowHead([x + w, y], 0, H, c, pen); continue;
      } else { A = [x + 1, y + h / 2]; B = [x + w - 1, y + h / 2 + sym(1.5) * wob]; }
      const M = [(A[0] + B[0]) / 2 + (e.dataset.dir === 'down' || e.dataset.dir === 'up' ? bow : 0), (A[1] + B[1]) / 2 + (e.dataset.dir === 'down' || e.dataset.dir === 'up' ? 0 : bow)];
      ink(quad(A, M, B), c, pen);
      if (e.dataset.plain === undefined) arrowHead(B, Math.atan2(B[1] - M[1], B[0] - M[0]), H, c, pen);
    }
    for (const e of card.querySelectorAll('[data-link]')) {
      const from = card.querySelector(`[data-node="${e.dataset.link}"]`);
      if (!from) continue;
      // Out of the hub, along the gutter between the two columns, into the near side of the label.
      const a0 = box(from), b0 = box(e), left = b0.x + b0.w / 2 < a0.x + a0.w / 2, above = b0.y < a0.y, mid = a0.x + a0.w / 2 + (left ? -7 : 7) + sym(3) * wob;
      const A = [mid, above ? a0.y + 2 : a0.y + a0.h - 2], B = [left ? b0.x + b0.w + 4 : b0.x - 4, b0.y + b0.h / 2], C = [mid, B[1]];
      ink(quad(A, C, B), e.dataset.linkC || 'muted', pen * 1.1, { amp: 1 }, under);
    }
    for (const e of card.querySelectorAll('.ck')) { const { x, y, w, h } = box(e), j = () => sym(1.3) * wob; ink([[x + 2, y + j()], [x + w + j(), y + j()], [x + w + j(), y + h + j()], [x + j(), y + h + j()], [x + j(), y - 1 + j()]], e.dataset.c || 'ink', pen * 0.9, { amp: 0.5 }); }
    for (const e of card.querySelectorAll('.tick')) { const { x, y, w, h } = box(e); ink([[x + w * 0.08, y + h * 0.55], [x + w * 0.36, y + h * 0.88], [x + w * 1.02, y + h * 0.06]], e.dataset.c || 'c3', pen * 1.35, { amp: 0.6 }); }
    for (const e of card.querySelectorAll('.cross')) { const { x, y, w, h } = box(e); ink(line(x + w * 0.12, y + h * 0.12, x + w * 0.9, y + h * 0.92), e.dataset.c || 'c2', pen * 1.35, { amp: 0.6 }); ink(line(x + w * 0.9, y + h * 0.1, x + w * 0.1, y + h * 0.9), e.dataset.c || 'c2', pen * 1.35, { amp: 0.6 }); }
    for (const e of card.querySelectorAll('.dood')) {
      const D = cfg.doodles[e.dataset.d], { x, y, w } = box(e), z = w / 48, tmp = el('path', {});
      if (!D) continue;
      if (D.fill && e.dataset.fill !== 'none') { const g = el('path', { class: 'dfill', d: D.fill, transform: `translate(${x + 1.6 * wob} ${y + 1.4 * wob}) scale(${z})`, fill: `var(--${e.dataset.fill || 'hl-y'})` }); under.append(g); }
      for (const d of D.d) {
        tmp.setAttribute('d', d);
        const len = tmp.getTotalLength(), n = Math.max(2, Math.ceil(len / 1.2)), P = [];
        for (let i = 0; i <= n; i++) { const q = tmp.getPointAtLength((len * i) / n); P.push([x + q.x * z, y + q.y * z]); }
        ink(P, e.dataset.c || 'ink', pen * Math.min(1.5, Math.max(0.85, z * 0.95)), { amp: 0.45 + z * 0.3, taper: 0.7 });
      }
    }
  }
};
