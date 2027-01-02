// The print look: a composition of its own for every type of card. The other looks draw one shared skeleton in their
// pen; here nothing is drawn by hand, so the shape of the page itself says what kind of knowledge it holds — a
// comparison cuts the page in two, a formula is added up in a column, a checklist is a slip you could tear off.
// Colours are the theme's opener set: --op-g/-i (ground), --op-p/-pi (paper), --op-a/-ai (the one loud accent).
import { esc, md } from '../markup.mjs';
import { breakLines, emWidth } from '../openers.mjs';
import { DOODLES } from './doodles.mjs';

const t = (tag, cls, s) => (s ? `<${tag}${cls ? ` class="${cls}"` : ''}>${md(s)}</${tag}>` : '');
const bare = (s) => String(s ?? '').replace(/\*\*/g, '');
const draw = (name, cls = '') => { const d = DOODLES[name]; return d ? `<svg class="p-dw ${cls}" viewBox="0 0 48 48" aria-hidden="true">${d.fill ? `<path class="p-f" d="${d.fill}"/>` : ''}${d.d.map((p) => `<path d="${p}"/>`).join('')}</svg>` : ''; };
const ul = (list, cls = '') => `<ul class="${cls}">${list.map((x) => `<li>${t('span', '', x)}</li>`).join('')}</ul>`;
/** A title breaks at its own \n and between clauses; the key phrase keeps its emphasis. */
const title = (s) => `<h1>${String(s).split('\n').map((l) => l.split(/(?<=[，：；。？！,:;?!])(?![^*]*\*\*(?:[^*]*\*\*[^*]*\*\*)*[^*]*$)/).map((x) => `<span class="cz">${md(x)}</span>`).join('')).join('<br>')}</h1>`;
const take = (c, cls = '') => (c.takeaway ? `<aside class="${cls}">${t('p', '', c.takeaway)}</aside>` : '');

const PRINT = {
  // A dictionary entry: the definition is the loud part, then what it resembles, then its borders.
  concept: (c, h) => `<header>${h}</header><div class="p-df">${t('p', '', c.definition)}${draw(c.doodle)}</div>
    ${c.analogy ? `<div class="p-lk"><i>≈</i>${t('p', '', c.analogy)}</div>` : ''}
    ${c.is || c.isnot ? `<div class="p-bd">${c.is ? `<section><b>이런 것</b>${ul(c.is)}</section>` : ''}${c.isnot ? `<section class="p-no"><b>이건 아님</b>${ul(c.isnot)}</section>` : ''}</div>` : ''}
    ${c.example ? `<div class="p-lk"><i>예</i>${t('p', '', c.example)}</div>` : ''}`,

  // The numeral fills the measure; bars are thick enough to compare without reading them.
  number: (c, h) => {
    const size = Math.min(270, 450 / Math.max(1, emWidth(String(c.value)))), max = Math.max(1, ...(c.bars || []).map((b) => Number(b.value)));
    return `<header>${h}</header><div class="p-fg"><b style="font-size:calc(${size.toFixed(0)}px * min(1, var(--k, 1)))">${esc(c.value)}</b>${t('span', '', c.unit)}</div>${t('p', 'p-lb', c.label)}
      ${c.bars ? `<ul class="p-br">${c.bars.map((b) => `<li${b.pick ? ' class="p-on"' : ''}>${t('span', '', b.label)}<i><u style="width:${Math.max(3, (Number(b.value) / max) * 100).toFixed(1)}%"></u></i>${t('strong', '', b.show)}</li>`).join('')}</ul>` : ''}`;
  },

  // The page is cut in two. The better side is the loud one; a neutral comparison has two equal sides.
  compare: (c, h) => {
    const side = (s, k) => `<div class="${k}">${draw(s.doodle)}${t('strong', '', s.label)}</div>`;
    const rows = Array.isArray(c.rows) ? c.rows.map(([d, l, r]) => `<div class="p-rw">${t('em', '', d)}${t('p', 'p-l', l)}${t('p', 'p-r', r)}</div>`).join('')
      : `<div class="p-rw">${[['p-l', c.left], ['p-r', c.right]].map(([k, s]) => `<div class="${k}">${ul(s.items)}</div>`).join('')}</div>`;
    return `<header>${h}</header><div class="p-vs${c.neutral ? ' p-eq' : ''}"><div class="p-hd">${side(c.left, 'p-l')}${side(c.right, 'p-r')}</div>${rows}</div><div class="p-vd"><b>이렇게 골라요</b>${t('p', '', c.verdict)}</div>`;
  },

  // Added up in a column, the way it is done on paper: operator, term, what it means; a double rule; the sum.
  formula: (c, h) => `<header>${h}</header><div class="p-sum">${c.parts.map((p, i) => `<div class="p-tm"><i>${i ? esc(p.op || '×') : ''}</i><div>${t('strong', '', p.label)}${t('p', '', p.text)}</div>${draw(p.doodle)}</div>`).join('')}</div>
    <div class="p-eq"><i>＝</i>${t('strong', '', c.result)}</div>${c.example ? `<div class="p-ex"><b>넣어 보면</b>${t('p', '', c.example)}</div>` : ''}`,

  // A ruler of numerals down the edge: the reader finds "step 3" without reading.
  steps: (c, h) => `<header>${h}</header><ol class="p-st">${c.steps.map((s, i) => `<li><b>${i + 1}</b><div>${t('strong', '', s.label)}${t('p', '', s.text)}</div>${draw(s.doodle)}</li>`).join('')}</ol>${c.loop ? `<div class="p-lp"><b>↺</b>${t('p', '', c.loop)}</div>` : ''}`,

  // One question on top; each road leaves the same trunk and ends in one word.
  tree: (c, h) => `<header>${h}</header><div class="p-q">${t('p', '', c.question)}${draw(c.doodle)}</div>
    <ul class="p-rd">${c.branches.map((b) => `<li>${t('span', 'p-if', b.if)}<div>${t('strong', '', b.then)}${t('p', '', b.text)}</div></li>`).join('')}</ul>`,

  // A slip on the desk, with boxes big enough to tick on paper.
  checklist: (c, h) => { const n = c.groups.reduce((s, g) => s + g.items.length, 0); return `<header>${h}</header><div class="p-slip"><div class="p-ct"><span>하나씩 체크</span><span>총 ${n}개</span></div>${c.groups.map((g) => `<section>${t('h2', '', g.heading)}${ul(g.items)}</section>`).join('')}${more(c)}${take(c)}</div>`; },

  // A timetable: the name you look up is the biggest word in its row, the answer is in the last column.
  table: (c, h) => `<header>${h}</header><div class="p-tt p-n${c.head.length}"><div class="p-hd">${c.head.map((x) => t('span', '', x)).join('')}</div>${c.rows.map((r) => `<div class="p-rw">${r.map((x, j) => t(j ? 'span' : 'strong', '', x)).join('')}</div>`).join('')}</div>`,

  // The four fields are the page; the axes run along its edges.
  matrix: (c, h) => `<header>${h}</header><div class="p-mx"><div class="p-ya">${t('span', '', c.y[1])}<i></i>${t('span', '', c.y[0])}</div>
    <div class="p-fd">${c.cells.map((x, i) => `<div${c.pick === i ? ' class="p-on"' : ''}>${draw(x.doodle)}${t('strong', '', x.label)}${t('p', '', x.text)}</div>`).join('')}</div>
    <div class="p-xa">${t('span', '', c.x[0])}<i></i>${t('span', '', c.x[1])}</div></div>`,

  // One solid cut into slices, so "rests on" is visible.
  layers: (c, h) => {
    const n = c.layers.length, at = (i) => (c.widen ? 16 + (i * 84) / n : 100 - (i * 84) / n);
    return `<header>${h}</header><ol class="p-ly">${c.layers.map((l, i) => { const a = at(i), b = at(i + 1), x = (w) => [(100 - w) / 2, (100 + w) / 2]; return `<li${i ? '' : ' class="p-on"'}><div class="p-sl" style="clip-path:polygon(${x(a)[0]}% 0,${x(a)[1]}% 0,${x(b)[1]}% 100%,${x(b)[0]}% 100%)"><b>${i + 1}</b></div><div>${t('strong', '', l.label)}${t('p', '', l.text)}</div></li>`; }).join('')}</ol>`;
  },

  // Dates hang on the line; the turning point leaves it and takes the full width.
  timeline: (c, h) => `<header>${h}</header><ol class="p-tl">${c.events.map((e) => `<li${e.turn ? ' class="p-on"' : ''}>${t('strong', '', e.when)}<i></i>${t('p', '', e.text)}${draw(e.doodle)}</li>`).join('')}</ol>`,

  // The centre is a band across the page; the branches hang from it, above and below.
  map: (c, h) => {
    const cell = (x) => `<section>${t('strong', '', x.label)}${x.items ? ul(x.items) : t('p', '', x.text)}</section>`, k = Math.ceil(c.branches.length / 4) * 2;
    return `<header>${h}</header><div class="p-mp"><div class="p-up">${c.branches.slice(0, k).map(cell).join('')}</div><div class="p-hub">${draw(c.doodle)}${t('strong', '', c.center)}</div><div class="p-dn">${c.branches.slice(k).map(cell).join('')}</div></div>`;
  },

  // Struck out small, corrected large: the eye lands on the right version.
  myth: (c, h) => `<header>${h}</header><ol class="p-my">${c.pairs.map((p) => `<li><p class="p-wr"><s>${md(bare(p.wrong))}</s></p>${t('p', 'p-ri', p.right)}${t('p', 'p-wy', p.why)}</li>`).join('')}</ol>`,

  // Before is quiet, after is loud; what was done is the bridge between them.
  case: (c, h) => `<header>${h}<div class="p-who">${draw(c.doodle || 'person')}${t('span', '', c.who)}</div></header>
    <section class="p-bf"><b>전에는</b>${t('p', '', c.before)}</section><section class="p-did"><b>한 일</b><ol>${c.did.map((x) => `<li>${t('span', '', x)}</li>`).join('')}</ol></section>
    <section class="p-af"><b>결과</b>${t('p', '', c.after)}</section><section class="p-ls"><b>배울 점</b>${t('p', '', c.lesson)}</section>`,

  // The sentence is the picture. The card's own title steps back to a caption.
  quote: (c) => {
    const lines = breakLines(bare(c.text), 6, 7), size = Math.min(74, 462 / Math.max(...lines.map(emWidth), 1)), loud = [...String(c.text).matchAll(/\*\*([\s\S]+?)\*\*/g)].map((m) => m[1]);
    const mark = (l) => { let s = esc(l); for (const w of loud) s = s.replace(esc(w), `<b>${esc(w)}</b>`); return s; };
    return `<div class="p-qt"><svg viewBox="0 0 60 44" aria-hidden="true"><path d="M26 2C10 8 0 19 0 32c0 7 5 12 12 12s12-5 12-11-4-11-11-11C14 16 19 10 28 6zM58 2C42 8 32 19 32 32c0 7 5 12 12 12s12-5 12-11-4-11-11-11c1-6 6-12 15-16z"/></svg><blockquote style="font-size:calc(${size.toFixed(1)}px * min(1, var(--k, 1)))">${lines.map((l) => `<span>${mark(l)}</span>`).join('')}</blockquote>${t('p', 'p-by', `—— ${c.by}`)}${t('p', 'p-or', c.original)}</div>
      <div class="p-wy"><b>${md(bare(c.title))}</b>${t('p', '', c.why)}</div>`;
  },

  // A window with the text to copy; the parts to replace look like empty fields.
  template: (c, h) => `<header>${h}</header><div class="p-wn"><div class="p-tb"><i></i><i></i><i></i><span>복사해서 색칠된 글자만 바꾸세요</span></div><p>${md(c.text).replace(/【([^】]*)】/g, '<mark>$1</mark>')}</p></div>${c.tips ? `<ol class="p-tp">${c.tips.map((x) => `<li>${t('span', '', x)}</li>`).join('')}</ol>` : ''}`,
};
const more = (c) => ((c.details || []).length ? `<div class="p-more">${c.details.map((g) => `<section>${t('h2', '', g.heading)}${ul(g.items)}</section>`).join('')}</div>` : '');

export function printCard(c, { kick, photo, foot }) {
  const own = c.type === 'checklist'; // the slip holds its own extras
  return `<div class="c-body">${kick ? `<div class="p-kk"><span>${esc(kick)}</span></div>` : ''}${PRINT[c.type](c, title(c.title) + t('p', 'p-ld', c.lead))}
    ${photo}${own ? '' : more(c)}${c.margin ? t('p', 'p-mn', c.margin) : ''}${own ? '' : take(c)}</div>${foot}`;
}
/** A cover without an opener: the title as a poster, its first doodle as the mark, the points as a contents list. */
export function printCover(v, { kick, foot }) {
  const lines = breakLines(bare(v.title), 4, 5), size = Math.min(104, 470 / Math.max(...lines.map(emWidth), 1));
  const loud = [...String(v.title).matchAll(/\*\*([\s\S]+?)\*\*/g)].map((m) => m[1]);
  return `<div class="c-body"><div class="p-kk"><span>${md(kick)}</span></div>${draw([].concat(v.doodle || 'idea')[0], 'p-mk')}<div class="cv"><h1 style="font-size:calc(${size.toFixed(1)}px * min(1, var(--k, 1)))">${lines.map((l) => { let s = esc(l); for (const w of loud) s = s.replace(esc(w), `<b>${esc(w)}</b>`); return `<span class="p-ln">${s}</span>`; }).join('')}</h1>${t('p', 'p-sb', v.subtitle)}</div>${v.points ? `<ol class="p-ps">${v.points.map((x) => `<li>${t('span', '', x)}</li>`).join('')}</ol>` : ''}</div>${foot}`;
}
