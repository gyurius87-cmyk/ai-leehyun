// cards.json → one HTML page holding every card at its final CSS size (540 px wide). The markup only says what each
// thing is (a frame, an arrow, a highlighted phrase); hand.js draws it in the look's own pen.
import fs from 'node:fs';
import path from 'node:path';
import { esc, md } from '../markup.mjs';
import { openerHtml } from '../openers.mjs';
import { DOODLES } from './doodles.mjs';
import { drawnCover, frame } from './frames.mjs';
import { printCard, printCover } from './print.mjs';
import { notebookBody, notebookTitle } from './notebook.mjs';
import { TYPES, pictureFile, ratioHeight } from './schema.mjs';

const ENGINE = new URL('../../../', import.meta.url);
const HAND_JS = fs.readFileSync(new URL('./hand.js', import.meta.url), 'utf8');
// How each look draws: wobble of the hand, pen width, highlighter height and offset (in em of the text).
const PEN = {
  pen: { wobble: 1, pen: 1.7, hl: 0.62, hlY: 0.2 },
  marker: { wobble: 1.25, pen: 2.9, hl: 0.72, hlY: 0.14, shadow: true },
  chalk: { wobble: 1.3, pen: 2.3, hl: 0.66, hlY: 0.16, hatch: true },
  print: { wobble: 0, pen: 1.2, hl: 0.42, hlY: 0.34 },
};

const HL = ['y', 'p', 'g', 'b'];
/** Inline text: **key phrase** gets the highlighter; the colour rotates per card so a page is not all yellow. */
const ink = (s, hl = 'y') => md(s).replaceAll('<b>', `<b data-hl="${hl}">`);
const w = (tag, cls, s, attr = '', hl = 'y') => (s ? `<${tag} class="${cls}" data-w ${attr}>${ink(s, hl)}</${tag}>` : '');
// Headlines break between clauses: each clause is a block of its own that only wraps inside when it is too long.
const clauses = (s) => String(s).split('\n').map((l) => l.split(/(?<=[，：；。？！,:;?!])(?![^*]*\*\*(?:[^*]*\*\*[^*]*\*\*)*[^*]*$)/).map((x) => `<span class="cz">${ink(x)}</span>`).join('')).join('<br>');
const dood = (d, size = 2.6, attr = '') => (d && DOODLES[d] ? `<i class="dood" data-d="${esc(d)}" ${attr} style="width:${size}em;height:${size}em"></i>` : '');
const arrow = (dir, attr = '') => `<i class="ar" data-dir="${dir}" ${attr}></i>`;
const items = (list, mark) => `<ul class="it">${list.map((t) => `<li>${mark || '<i class="dot"></i>'}${w('span', '', t)}</li>`).join('')}</ul>`;

const BODY = {
  concept: (c) => `<div class="def" data-box="c1" data-box-fill="soft">${w('p', 'big', c.definition)}${dood(c.doodle, 4.4)}</div>
    ${c.analogy ? `<div class="say">${w('strong', 'tag', '비유하면', 'data-ul="c2"')}${w('p', '', c.analogy, '', 'g')}</div>` : ''}
    ${c.is || c.isnot ? `<div class="two">${c.is ? `<div>${w('strong', 'tag c3', '이런 것')}${items(c.is, '<i class="tick"></i>')}</div>` : ''}${c.isnot ? `<div>${w('strong', 'tag c2', '이건 아님')}${items(c.isnot, '<i class="cross"></i>')}</div>` : ''}</div>` : ''}
    ${c.example ? `<div class="say">${w('strong', 'tag', '예를 들면', 'data-ul="c1"')}${w('p', '', c.example, '', 'b')}</div>` : ''}`,

  steps: (c, look) => `<div class="steps${c.loop ? ' looped' : ''}">${c.loop ? `${arrow('back', 'data-c="c2"')}` : ''}<ol>${c.steps.map((s, i) => `<li><b class="no"><span data-w ${look === 'marker' ? 'data-disc="c1"' : 'data-ring="c1"'} data-pad="5">${i + 1}</span></b>
      <div class="st">${w('strong', 'lab', s.label)}${w('p', '', s.text)}</div>${dood(s.doodle, 3)}${i < c.steps.length - 1 ? arrow('down', 'data-c="c1" data-head="6"') : ''}</li>`).join('')}</ol>
      ${c.loop ? w('p', 'loop c2', `↺ ${c.loop}`) : ''}</div>`,

  compare: (c) => {
    const head = (s, k) => `<div class="ch">${dood(s.doodle, 3.4)}${w('strong', `lab ${k}`, s.label, `data-ul="${k}"`)}</div>`;
    const main = Array.isArray(c.rows)
      ? `<div class="vs rows">${c.neutral ? '' : '<i class="pl" data-box="none" data-box-fill="wash3"></i>'}<div class="r hd" data-rule="ink"><span></span>${head(c.left, 'c2')}${head(c.right, 'c3')}</div>${c.rows.map(([d, l, r]) => `<div class="r" data-rule="muted">${w('em', 'dim', d)}${w('span', '', l, '', 'p')}${w('span', '', r, '', 'g')}</div>`).join('')}</div>`
      : `<div class="vs cols">${[[c.left, 'c2', 'cross', 'p'], [c.right, 'c3', 'tick', 'g']].map(([s, k, m, hl]) => `<div class="col" data-box="${k}">${head(s, k)}<ul class="it">${s.items.map((t) => `<li><i class="${c.neutral ? 'dot' : m}"></i>${w('span', '', t, '', hl)}</li>`).join('')}</ul></div>`).join('')}</div>`;
    return `${main}<div class="verdict">${w('strong', 'tag c1', '이렇게 골라요')}${w('p', '', c.verdict)}</div>`;
  },

  checklist: (c) => `<div class="cl${c.groups.length > 2 && c.groups.every((g) => g.items.every((t) => t.length <= 16)) ? ' g2' : ''}">${c.groups.map((g, i) => `<section>${g.heading ? w('strong', 'lab', g.heading, `data-ul="${['c1', 'c2', 'c3'][i % 3]}"`) : ''}<ul class="it ckl">${g.items.map((t) => `<li><i class="ck"></i>${w('span', '', t, '', HL[i % 4])}</li>`).join('')}</ul></section>`).join('')}</div>`,

  table: (c, look) => `<div class="tb n${c.head.length}"><div class="r hd" ${look === 'marker' ? 'data-band="ink" data-bleed="both"' : 'data-rule="ink"'}>${c.head.map((h) => w('strong', 'lab', h)).join('')}</div>${c.rows.map((r) => `<div class="r" data-rule="muted">${r.map((t, j) => w(j ? 'span' : 'strong', j ? '' : 'c1', t)).join('')}</div>`).join('')}</div>`,

  tree: (c) => `<div class="tree"><div class="root"><div class="q" data-node="q" data-box="c1" data-box-fill="soft">${w('strong', 'lab', c.question)}</div>${dood(c.doodle, 3.4)}</div>
    <ul>${c.branches.map((b) => `<li>${w('strong', 'if', b.if, 'data-box="ink"')}${arrow('right', 'data-c="c1"')}<div>${w('strong', 'lab c1', b.then)}${w('p', '', b.text)}</div></li>`).join('')}</ul></div>`,

  matrix: (c) => `<div class="mx"><div class="ya">${w('em', 'dim', c.y[1])}${arrow('up')}${w('em', 'dim', c.y[0])}</div>
    <div class="cells">${c.cells.map((x, i) => `<div data-box="${c.pick === i ? 'c2' : 'ink'}" ${c.pick === i ? 'data-box-fill="soft"' : ''}><div class="hd">${w('strong', `lab ${c.pick === i ? 'c2' : 'c1'}`, x.label)}${dood(x.doodle, 2.3)}</div>${w('p', '', x.text)}</div>`).join('')}</div>
    <div class="xa">${w('em', 'dim', c.x[0])}${arrow('right')}${w('em', 'dim', c.x[1])}</div></div>`,

  layers: (c) => `<ol class="ly">${c.layers.map((l, i, a) => `<li><div class="bar" style="width:${Math.round((c.widen ? 52 + (i * 48) / (a.length - 1) : 100 - (i * 48) / (a.length - 1)))}%" data-box="${i ? 'ink' : 'c1'}" data-box-fill="${i ? 'soft' : 'wash1'}">${w('strong', `lab ${i ? '' : 'c1'}`, l.label)}</div>${w('p', '', l.text)}</li>`).join('')}</ol>`,

  timeline: (c) => `<ol class="tl" data-side="ink">${c.events.map((e) => `<li${e.turn ? ' class="turn"' : ''}><i class="pt" ></i><div class="wh">${w('strong', `lab ${e.turn ? 'c2' : 'c1'}`, e.when, e.turn ? 'data-ring="c2"' : '')}</div><div>${w('p', '', e.text, '', e.turn ? 'p' : 'y')}</div>${dood(e.doodle, 2.6)}</li>`).join('')}</ol>`,

  map: (c) => {
    const b = c.branches.map((x, i) => `<section class="${i % 2 ? 'rt' : 'lf'}">${w('strong', 'lab', x.label, `data-box="${['c1', 'c2', 'c3'][i % 3]}" data-link="hub" data-link-c="${['c1', 'c2', 'c3'][i % 3]}"`)}${x.items ? items(x.items) : w('p', '', x.text)}</section>`);
    const half = Math.ceil(b.length / 4) * 2;
    return `<div class="map"><div class="g">${b.slice(0, half).join('')}</div><div class="hub" data-node="hub">${dood(c.doodle, 3)}${w('strong', 'big', c.center, 'data-ring="ink" data-pad="13" data-thick="1"')}</div><div class="g">${b.slice(half).join('')}</div></div>`;
  },

  formula: (c) => `<div class="fm"><div class="eq">${c.parts.map((p, i) => `${i ? `<span class="op" data-w>${esc(p.op || '×')}</span>` : ''}<div class="pt" data-box="ink" data-box-fill="soft">${dood(p.doodle, 2.6)}${w('strong', 'lab c1', p.label)}</div>`).join('')}</div>
    <div class="res"><span class="op" data-w>＝</span>${w('strong', 'big c2', c.result, 'data-ring="c2" data-pad="14"')}</div>
    <ul class="ex">${c.parts.filter((p) => p.text).map((p) => `<li>${w('strong', 'lab c1', p.label)}${w('p', '', p.text)}</li>`).join('')}</ul>
    ${c.example ? `<div class="say">${w('strong', 'tag', '넣어 보면', 'data-ul="c1"')}${w('p', '', c.example)}</div>` : ''}</div>`,

  myth: (c) => `<ol class="my">${c.pairs.map((p) => `<li><div class="wr"><i class="cross"></i><p class="" data-w><span ${p.wrong.length <= 22 ? 'data-strike="c2"' : ''}>${ink(p.wrong)}</span></p></div><div class="ri"><i class="tick"></i>${w('p', '', p.right, '', 'g')}</div>${w('p', 'why', p.why)}</li>`).join('')}</ol>`,

  number: (c, look) => {
    const max = Math.max(1, ...(c.bars || []).map((b) => Number(b.value)));
    return `<div class="nu"><div class="fig">${w('span', 'huge c2', c.value, look === 'marker' ? 'data-disc="c2" data-pad="12"' : look === 'pen' ? 'data-ring="c2" data-pad="12" data-thick="1"' : '')}${w('span', 'unit', c.unit)}</div>${w('p', 'big', c.label)}</div>
      ${c.bars ? `<ul class="bars">${c.bars.map((b) => `<li>${w('span', '', b.label)}<div class="trk"><i class="b" data-box="${b.pick ? 'c2' : 'ink'}" data-box-fill="${b.pick ? 'wash2' : 'soft'}" style="width:${Math.max(3, (Number(b.value) / max) * 76)}%"></i>${w('strong', b.pick ? 'c2' : '', b.show)}</div></li>`).join('')}</ul>` : ''}`;
  },

  case: (c) => `<div class="cs"><div class="who">${dood(c.doodle || 'person', 3.6)}${w('strong', 'lab', c.who, 'data-ul="ink"')}</div>
    <section>${w('strong', 'tag c2', '전에는')}${w('p', '', c.before, '', 'p')}</section>
    <section>${w('strong', 'tag c1', '한 일')}<ul class="it">${c.did.map((t, i) => `<li><b class="n" data-w>${i + 1}.</b>${w('span', '', t)}</li>`).join('')}</ul></section>
    <section class="af" data-box="c3" data-box-fill="wash3">${w('strong', 'tag c3', '결과')}${w('p', '', c.after, '', 'g')}</section>
    <section class="ls">${w('strong', 'tag c1', '배울 점')}${w('p', '', c.lesson)}</section></div>`,

  quote: (c, look) => `<div class="qt" ${look === 'marker' ? 'data-bubble="ink" data-box-fill="soft"' : ''}><div class="qm" data-w>“</div><p class="huge" data-w>${clauses(c.text)}</p>${w('p', 'by', `—— ${c.by}`)}${c.original ? w('p', 'orig', c.original) : ''}${dood(c.doodle, 4.4)}</div>
    <div class="say">${w('strong', 'tag', '적어 둔 이유', 'data-ul="c2"')}${w('p', '', c.why)}</div>`,

  template: (c) => `<div class="tp" data-box="ink" data-dash><strong class="tag c1" data-w>그대로 복사</strong><p data-w>${ink(c.text).replace(/【[^】]*】/g, (m) => `<b data-hl="p">${m}</b>`)}</p></div>${c.tips ? items(c.tips) : ''}`,
};

const photo = (img, dir, cls = '') => {
  if (!img) return '';
  const file = pictureFile(img.src, dir);
  const mime = { '.png': 'image/png', '.webp': 'image/webp' }[path.extname(file).toLowerCase()] || 'image/jpeg';
  return `<figure class="photo ${cls}"><i class="tape"></i><img src="data:${mime};base64,${fs.readFileSync(file).toString('base64')}" alt="${esc(img.alt || '')}">${img.caption ? w('figcaption', '', img.caption) : ''}</figure>`;
};

/** Print cards that stand on the theme's loud ground: one short thing to take in, or a sheet lying on a desk. */
const LOUD = new Set(['number', 'quote', 'checklist', 'template']);
const openerCss = () => fs.readFileSync(new URL('layouts/openers.css', ENGINE), 'utf8');
const KO = 'U+1100-11FF,U+3130-318F,U+AC00-D7A3'; // 한글만 한글 손글씨 글꼴로
export function buildCardsPage(d, { dir, ratio = '3:4', look, paper, themeCss = '', brand = {} }) {
  const css = fs.readFileSync(new URL('layouts/cards.css', ENGINE), 'utf8');
  const font = (f) => new URL(`assets/card-fonts/${f}`, ENGINE).href;
  const faces = look === 'print' ? '' : [['Pen', 'Yozai-Regular-gb.woff2', 400], ['Pen', 'Yozai-Medium-gb.woff2', 700], ['Marker', 'LXGWMarkerGothic-gb.woff2', 400], ['Pen', 'Gaegu-Regular-ko.woff2', 400, KO], ['Pen', 'Gaegu-Bold-ko.woff2', 700, KO], ['Marker', 'Jua-ko.woff2', 400, KO]]
    .map(([n, f, weight, range]) => `@font-face{font-family:'Card ${n}';font-weight:${weight};src:url('${font(f)}') format('woff2')${range ? `;unicode-range:${range}` : ''}}`).join('\n');
  const H = ratioHeight(ratio), total = d.cards.length;
  const sign = brand.handle || brand.name || '';
  const foot = (right) => `<footer><span class="cr">${md(d.credit)}</span><span>${sign ? `${esc(sign)}　` : ''}${right}</span></footer>`;
  const out = d.cards.map((c, i) => {
    if (c.type === 'notes') return `<article data-card="${i + 1}" data-kind="notes" class="nt${c.big ? ' nt1' : ''}"><div class="c-body"><div class="nb">
      <div class="dt"><span data-w>${esc(d.title)}</span><span data-w>${esc([d.date, total > 1 ? `P${i + 1}` : ''].filter(Boolean).join('　'))}</span></div>
      <h1><span data-w>${notebookTitle(c)}</span></h1>
      ${notebookBody(c)}</div></div>${foot(`${i + 1} / ${total}`)}</article>`;
    if (look === 'print') return `<article data-card="${i + 1}" data-kind="${c.type}" class="pr pr-${c.type}${LOUD.has(c.type) ? ' ld-g' : ''}">${printCard(c, { kick: d.title, photo: photo(c.image, dir), foot: foot(`${i + 1} / ${total}`) })}</article>`;
    const extra = (c.details || []).map((g) => `<section>${w('strong', 'lab', g.heading, 'data-ul="ink"')}${items(g.items, '<i class="dash"></i>')}</section>`).join('');
    const f = frame(look, c.type, i, { w, clauses, dood });
    return `<article data-card="${i + 1}" data-kind="${c.type}" class="dr">${f.extra}<div class="c-body">
      ${f.head(d.title, c.title)}
      ${w('p', 'lead', c.lead)}
      <div class="main t-${c.type}">${BODY[c.type](c, look)}</div>
      ${photo(c.image, dir)}
      ${extra ? `<div class="more">${extra}</div>` : ''}
      ${c.margin ? `<div class="mg">${arrow('up', 'data-c="c2" data-head="6"')}${w('p', 'c2', c.margin)}</div>` : ''}
      ${c.takeaway ? f.take(c.takeaway) : ''}
    </div>${foot(`${i + 1} / ${total}`)}</article>`;
  });
  if (d.cover?.opener && look === 'print') {
    const v = d.cover;
    out.unshift(`<article class="cover opn" data-card="0" data-kind="cover"><div class="c-body">${openerHtml({ ...v.opener, title: v.title, lead: v.subtitle, top: `<span>${esc(v.kicker || sign || '카드뉴스')}</span><span>총 ${total}장</span>` })}</div></article>`);
  } else if (d.cover !== false && look === 'print' && !d.cover.image) {
    out.unshift(`<article class="pr pr-cover ld-g" data-card="0" data-kind="cover">${printCover(d.cover, { kick: d.cover.kicker || d.credit, foot: `<footer><span>${sign ? esc(sign) : '카드뉴스'}</span><span>총 ${total}장</span></footer>` })}</article>`);
  } else if (d.cover !== false && look !== 'print' && !d.cover.image && !d.cards.every((c) => c.type === 'notes')) {
    out.unshift(`<article class="cover dr" data-card="0" data-kind="cover">${drawnCover(look, d.cover, { w, ink, dood, total, sign, credit: d.credit })}</article>`);
  } else if (d.cover !== false) {
    const v = d.cover;
    out.unshift(`<article class="cover" data-card="0" data-kind="cover"><div class="c-body">
      ${w('p', 'kick', v.kicker || d.credit)}
      <h1 data-w>${clauses(v.title)}</h1>
      ${v.image ? photo(v.image, dir, 'hero') : `<div class="hero">${[].concat(v.doodle || 'idea').slice(0, 3).map((x, i, a) => dood(x, a.length === 1 ? 10 : [9, 5.4, 5.4][i], i ? 'data-fill="hl-p"' : '')).join('')}</div>`}
      ${w('p', 'sub', v.subtitle)}
      ${v.points ? `<ul class="pts">${v.points.map((t) => `<li><i class="tick"></i>${w('span', '', t)}</li>`).join('')}</ul>` : ''}
    </div><footer><span>${sign ? esc(sign) : `카드뉴스`}</span><span>총 ${total}장</span></footer></article>`);
  }
  const cfg = { ...PEN[look], seed: d.title, doodles: DOODLES };
  // Low-frequency displacement bends every character by where it sits, so two of the same character never match; the
  // finer one roughens the edge of the ink.
  const filters = look === 'print' ? '' : `<svg width="0" height="0" style="position:absolute"><defs>
    <filter id="ink" x="-2%" y="-2%" width="104%" height="104%"><feTurbulence type="fractalNoise" baseFrequency="${look === 'chalk' ? '.03' : '.035'}" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${look === 'marker' ? 3.2 : 3.4}" xChannelSelector="R" yChannelSelector="G" result="d"/>
      <feTurbulence type="fractalNoise" baseFrequency="${look === 'chalk' ? '.8' : '.5'}" numOctaves="2" seed="3" result="g"/>${look === 'chalk'
    ? '<feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3.4 2.85" result="m"/>'
    : '<feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.2 1.72" result="m"/>'}<feComposite in="d" in2="m" operator="in"/></filter>
    <filter id="felt" x="-2%" y="-10%" width="104%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".012 .35" numOctaves="2" seed="5" result="g"/><feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.65" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>
    <filter id="fiber" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".7 .5" numOctaves="4" seed="11"/><feColorMatrix type="matrix" values="0 0 0 0 .35  0 0 0 0 .3  0 0 0 0 .22  0 0 0 -.4 .235"/></filter>
    <filter id="cloud" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".006 .009" numOctaves="3" seed="4"/><feColorMatrix type="matrix" values="0 0 0 0 ${look === 'chalk' ? '1' : '.45'}  0 0 0 0 ${look === 'chalk' ? '1' : '.36'}  0 0 0 0 ${look === 'chalk' ? '1' : '.2'}  0 0 0 ${look === 'chalk' ? '.3' : '.42'} ${look === 'chalk' ? '-.1' : '-.21'}"/></filter></defs></svg>`;
  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${esc(d.title)}</title>${look === 'print' ? `<style>${openerCss()}</style>` : ''}<style>${look === 'print' ? themeCss : ''}\n${faces}\n${css}\n${fs.readFileSync(new URL(`layouts/cards-${look === 'print' ? 'print' : 'drawn'}.css`, ENGINE), 'utf8')}\narticle{height:${H}px}</style></head>
<body class="k-${look} p-${paper} r-${ratio.replace(':', 'x')}">${filters}<main>${out.join('\n')}</main>
<script>${HAND_JS}</script><script>window.__cfg=${JSON.stringify(cfg).replaceAll('<', '\\u003c')}</script></body></html>`;
  return { html, count: out.length, first: d.cover === false ? 1 : 0 };
}
export { TYPES };
