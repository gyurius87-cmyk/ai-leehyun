// The `notes` card: a page of lecture notes. Unlike the other types it has no slots — it is a run of blocks written
// down in order, on ruled paper, with different pens for different voices, remarks in the margin and quick drawings.
//   ink = what was said   red = what matters   blue = my own words   green = an example   pencil = a question
import { esc } from '../markup.mjs';
import { DOODLES } from './doodles.mjs';

const PENS = { black: 'ink', red: 'c2', blue: 'c1', green: 'c3', pencil: 'pencil' };
export const BLOCKS = ['h', 'p', 'list', 'say', 'mine', 'eg', 'ask', 'key', 'todo', 'sticky', 'draw'];
export const DRAWINGS = ['curve', 'cycle', 'branch', 'chain', 'stairs'];
const penOf = (p) => PENS[p] || 'ink';

const MARGIN = /\[\[([^\]|]+)\|(?:(red|blue|green|pencil)[:：])?([^\]]+)\]\]/g;
/** The text without its marks (for lengths, captions, checks). */
export const bare = (s) => String(s ?? '').replace(MARGIN, '$1').replace(/==(?:[ypgb][:：])?([\s\S]+?)==/g, '$1').replace(/__|~~|\*\*|\(\(|\)\)/g, '');

let n = 0;
/** Marks inside a line; margin remarks are collected in `side` and float beside the block they belong to. */
function ink(s, side = []) {
  return esc(s)
    .replace(MARGIN, (_, t, pen = 'blue', note) => { const id = `m${++n}`; side.push(`<span class="sd" data-w style="color:var(--${penOf(pen)})" data-from="${id}" data-c="${penOf(pen)}">${ink(note)}</span>`); return `<u data-ul="${penOf(pen)}" data-id="${id}">${t}</u>`; })
    .replace(/==(?:([ypgb])[:：])?([\s\S]+?)==/g, (_, c = 'y', t) => `<b data-hl="${c}">${t}</b>`)
    .replace(/\*\*([\s\S]+?)\*\*/g, '<b data-hl="y">$1</b>')
    .replace(/__([\s\S]+?)__/g, '<u data-wave="c2">$1</u>')
    .replace(/~~([\s\S]+?)~~/g, '<s data-strike="ink">$1</s>')
    .replace(/\(\(([\s\S]+?)\)\)/g, '<u class="rg" data-ring="c2" data-pad="3">$1</u>')
    .replace(/★/g, `<i class="dood" data-d="star" data-c="c2" style="width:1.15em;height:1.15em;vertical-align:-.2em;margin-right:.2em"></i>`)
    .replace(/\n/g, '<br>');
}
const dood = (d, size, c = '') => (d && DOODLES[d] ? `<i class="dood" data-d="${esc(d)}" ${c ? `data-c="${c}"` : ''} style="width:${size}em;height:${size}em"></i>` : '');

// ---------- drawings: strokes in 0–1 of the box, words as positioned labels ----------
const label = (x, y, text, pen = 'black', cls = '') => `<span class="lb ${cls}" style="left:${(x * 100).toFixed(1)}%;top:${(y * 100).toFixed(1)}%;color:var(--${penOf(pen)})"><span data-w>${ink(text)}</span></span>`;
const canvas = (h, strokes, inner, cls = '') => `<div class="dw ${cls}" style="height:calc(var(--r)*${h})" data-draw="${esc(JSON.stringify(strokes))}">${inner}</div>`;
const DRAW = {
  curve(d) {
    const L = 0.07, R = 0.97, T = 0.06, B = 0.86, X = (x) => L + x * (R - L), Y = (y) => B - y * (B - T);
    const st = [{ p: [[L, B], [L, T - 0.04]], head: 1 }, { p: [[L, B], [R + 0.02, B]], head: 1 }];
    let out = label(0.5, 0.965, d.x || '', 'pencil') + `<span class="lb up" style="left:1%;top:42%;color:var(--pencil)"><span data-w>${ink(d.y || '')}</span></span>`;
    if (d.limit) { st.push({ p: [[L, Y(d.limit.at)], [R, Y(d.limit.at)]], c: 'c2', dash: 1 }); out += label(X(d.limit.x ?? 0.8), Y(d.limit.at) - 0.075, d.limit.text, 'red'); }
    for (const l of d.lines) st.push({ p: l.points.map(([x, y]) => [X(x), Y(y)]), c: penOf(l.pen), w: 1.35, smooth: l.sharp ? 0 : 1, head: l.arrow ? 1 : 0 });
    for (const m of d.marks || []) {
      if (m.to) st.push({ p: [[X(m.at[0]), Y(m.at[1])], [X((m.at[0] + m.to[0]) / 2) + 0.02, Y((m.at[1] + m.to[1]) / 2)], [X(m.to[0]), Y(m.to[1])]], c: penOf(m.pen), smooth: 1, head: 1, w: 0.8 });
      out += label(X(m.at[0]), Y(m.at[1]) + (m.to ? (m.to[1] < m.at[1] ? -0.075 : 0.075) : 0), m.text, m.pen);
    }
    return canvas(d.rows || 7, st, out);
  },
  cycle(d) {
    const k = d.items.length, at = (i) => { const t = -Math.PI / 2 + (i * 2 * Math.PI) / k; return [0.5 + Math.cos(t) * 0.35, 0.5 + Math.sin(t) * 0.4, t]; };
    const st = [];
    for (let i = 0; i < k; i++) {
      const [, , a] = at(i), g = (2 * Math.PI) / k, P = [];
      for (let j = 0; j <= 8; j++) { const t = a + g * (0.3 + (j / 8) * 0.4); P.push([0.5 + Math.cos(t) * 0.36, 0.5 + Math.sin(t) * 0.42]); }
      st.push({ p: P, c: 'c1', head: 1, smooth: 1 });
    }
    return canvas(d.rows || 6, st, d.items.map((t, i) => label(at(i)[0], at(i)[1], t, 'black')).join('') + (d.center ? label(0.5, 0.5, d.center, 'red', 'mid') : ''), 'cy');
  },
  branch(d) {
    return `<div class="br"><div class="rt" data-w>${ink(d.root)}</div><i class="bc" data-brace="ink"></i><ul>${d.items.map((x) => `<li><span class="bt" data-w style="color:var(--${penOf(x.pen)})">${ink(x.t)}</span>${x.sub ? `<span class="bs" data-w>${ink(x.sub)}</span>` : ''}</li>`).join('')}</ul></div>`;
  },
  chain(d) {
    return `<div class="ch2">${d.items.map((x, i) => `${i ? `<i class="ar" data-dir="right" data-c="c1"></i>` : ''}<div>${dood(x.doodle, 2.9)}<span data-w style="color:var(--${penOf(x.pen)})">${ink(x.t)}</span></div>`).join('')}</div>`;
  },
  stairs(d) {
    const k = d.items.length, W = 0.96 / k, st = [], P = [[0.02, 0.98]];
    for (let i = 0; i < k; i++) { const y = 0.98 - ((i + 1) * 0.72) / k; P.push([0.02 + i * W, y], [0.02 + (i + 1) * W, y]); }
    st.push({ p: P, w: 1.2 });
    const y = (i) => 0.98 - ((i + 1) * 0.72) / k;
    return canvas(d.rows || 7, st, d.items.map((t, i) => label(0.02 + (i + 0.5) * W, y(i) - 0.015, typeof t === 'string' ? t : t.t, t.pen, 'st')).join('') + (d.doodle ? `<span class="lb" style="left:${(0.02 + W * 0.5) * 100}%;top:${(y(0) - 0.33) * 100}%">${dood(d.doodle, 2.6)}</span>` : ''));
  },
};

const VOICE = { say: ['원문', 'c2'], mine: ['내 생각', 'c1'], eg: ['예', 'c3'], ask: ['?', 'pencil'] };
function block(b) {
  const side = [], pic = b.doodle ? `<span class="pic">${dood(b.doodle, b.size || 3.4)}</span>` : '';
  if (b.side) { const o = typeof b.side === 'string' ? { text: b.side } : b.side, c = penOf(o.pen || 'blue'); side.push(`<span class="sd" data-w style="color:var(--${c})">${ink(o.text)}</span>`); }
  const wrap = (cls, html, attr = '') => `<div class="nk ${cls}" ${attr}>${side.join('')}${pic}${html}</div>`;
  const t = (s, extra = '') => `<span data-w ${extra}>${ink(s, side)}</span>`;
  if (b.h) { const h = t(b.h); return wrap('nh', h); }
  if (b.p) { const h = t(b.p); return wrap('np', h); }
  if (b.list) { const h = b.list.map((x, i) => `<div class="li"><span class="mk" data-w>${b.ordered ? `<u class="rg" data-ring="c1" data-pad="2">${i + 1}</u>` : '–'}</span>${t(x)}</div>`).join(''); return wrap('nl', h); }
  for (const [k, [tag, c]] of Object.entries(VOICE)) if (b[k]) {
    const h = t(b[k]);
    return k === 'ask' ? wrap('nv ask', `<span class="tg" data-w><u class="rg" data-ring="pencil" data-pad="3">?</u></span>${h}`, `style="color:var(--pencil)"`)
      : wrap(`nv v-${k}`, `<span class="tg" data-w ${k === 'say' ? '' : `data-ul="${c}"`}>${b.tag ? esc(b.tag) : tag}${k === 'say' ? '：' : ''}</span>${h}`, `style="color:var(--${k === 'say' ? 'ink' : c})"${k === 'say' ? ' data-side="c2"' : ''}`);
  }
  if (b.key) return `<div class="nk ky"><div class="kb" data-box="c2"><span class="sr">${dood('star', 1.7, 'c2')}</span><span data-w>${ink(b.key)}</span></div></div>`;
  if (b.todo) { const h = b.todo.map((x) => `<div class="li"><i class="ck"></i>${t(x)}</div>`).join(''); return wrap('nl td', h); }
  if (b.sticky) return `<div class="nk${b.beside ? ' bs1' : ''}"><div class="sticky s-${b.color || 'y'}"><i class="tape"></i>${dood(b.doodle, 2.4, 'on-note')}<span data-w>${ink(b.sticky)}</span></div></div>`;
  if (b.draw) return `<div class="nk nd">${b.title ? `<div class="cap" data-w>${ink(b.title)}</div>` : ''}${DRAW[b.draw](b)}</div>`;
  return '';
}
export const notebookBody = (c) => c.blocks.map(block).join('');
export const notebookTitle = (c) => ink(c.title);

export function checkNotebook(c, { err, warn, article, key }) {
  if (!Array.isArray(c.blocks) || c.blocks.length < 2) { err('blocks 至少要有两块'); return; }
  let hl = 0, len = 0;
  const pens = new Set();
  c.blocks.forEach((b, i) => {
    const at = `blocks[${i}]`, kind = BLOCKS.filter((k) => b?.[k] !== undefined);
    if (kind.length !== 1) { err(`${at} 要正好有一种内容：${BLOCKS.join(' / ')}`); return; }
    const k = kind[0], v = b[k];
    if (k === 'list' || k === 'todo') { if (!Array.isArray(v) || !v.length || v.some((x) => typeof x !== 'string')) err(`${at}.${k} 应为文字数组`); } else if (typeof v !== 'string' || !v.trim()) err(`${at}.${k} 应为文字`);
    if (k === 'say' && article && !article.includes(key(bare(v))) && !(b.original && article.includes(key(b.original)))) err(`${at}.say 是原话，要能在原文里找到；译文请把原句写进 original`);
    if (k === 'draw') {
      if (!DRAWINGS.includes(v)) err(`${at}.draw 应为 ${DRAWINGS.join(' / ')}`);
      else if (v === 'curve' ? !Array.isArray(b.lines) || !b.lines.length || b.lines.some((l) => !Array.isArray(l.points) || l.points.length < 2) : !Array.isArray(b.items) || b.items.length < 2 || b.items.length > 6) err(`${at}：${v === 'curve' ? 'lines 至少一条，每条 points 至少两点' : 'items 要 2–6 项'}`);
      else if (v === 'branch' && !b.root) err(`${at} 缺少 root`);
    }
    if (b.doodle && !DOODLES[b.doodle]) err(`没有小图「${b.doodle}」`);
    const s = JSON.stringify(b);
    hl += (s.match(/==/g) || []).length / 2 + (s.match(/\*\*/g) || []).length / 2;
    for (const [w, p] of [['say', 'red'], ['key', 'red'], ['mine', 'blue'], ['eg', 'green'], ['ask', 'pencil']]) if (k === w) pens.add(p);
    if (/\[\[/.test(s) || b.side) pens.add((s.match(/\|(red|green|pencil)[:：]/) || [])[1] || b.side?.pen || 'blue');
    len += bare(typeof v === 'string' ? v : Array.isArray(v) ? v.join('') : '').length;
  });
  if (!hl) warn('没有一处荧光笔（==词==）：读者不知道先看哪里');
  if (hl > 7) warn(`荧光笔划了 ${hl} 处：全划了等于没划，留 3–6 处`);
  if (pens.size < 2) warn('只用了一种颜色的笔记：补一句自己的理解（mine）、例子（eg）或疑问（ask）');
  if (len > 330) warn(`这页约 ${len} 字，偏多：一页 150–300 字`);
}
