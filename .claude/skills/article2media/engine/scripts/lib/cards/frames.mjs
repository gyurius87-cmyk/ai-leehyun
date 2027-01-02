// What surrounds the body of a hand-drawn structured card. The three media have habits of their own, so they do not share
// a frame: a whiteboard has a title written white on a slab of marker and a figure who says the conclusion; a blackboard
// has a wooden edge, centred lettering and coloured chalk instead of a highlighter; a journal has washi tape, an index
// tab that names the kind of page, and a sticky note. Lecture notes do not come through here.
import { esc } from '../markup.mjs';
import { breakLines, emWidth } from '../openers.mjs';
import { TYPES } from './schema.mjs';

// The colour of a card says what it is for: pages you come back to and use, or pages that make you understand.
const toneOf = (type) => (type === 'cover' ? 'c2' : TYPES[type]?.keep ? 'c1' : 'c3');
const flourish = `<i class="fl" data-draw='${JSON.stringify([{ p: [[0, 0.5], [0.42, 0.5]], c: 'c1', w: 0.9 }, { p: [[0.58, 0.5], [1, 0.5]], c: 'c1', w: 0.9 }, { p: [[0.5, 0], [0.53, 0.5], [0.5, 1], [0.47, 0.5], [0.5, 0]], c: 'c1', w: 1 }])}'></i>`;
const wood = '<i class="wood"></i><i class="ledge"><b></b><b></b><b></b></i>';

export function frame(look, type, i, { w, clauses, dood, tape }) {
  const tone = toneOf(type), fill = { c1: 'wash1', c2: 'wash2', c3: 'wash3' }[tone];
  const kick = (s) => w('span', 'kick', s), h1 = (s) => `<h1 data-w>${clauses(s)}</h1>`;
  if (look === 'marker') return {
    head: (k, t) => `${kick(k)}<header data-band="${tone}" data-bleed>${h1(t)}</header>`,
    take: (t) => `<div class="tell">${dood('person', 3.5)}<aside data-bubble="ink" data-box-fill="wash1">${w('p', '', t, '', 'b')}</aside></div>`, extra: '',
  };
  if (look === 'chalk') return {
    head: (k, t) => `<header>${kick(k)}${h1(t)}${flourish}</header>`,
    take: (t) => `<aside data-box="c1" data-double>${w('p', '', t)}</aside>`, extra: wood,
  };
  return {
    head: (k, t) => `<header data-rule="ink"><div class="washi w-${tone}">${kick(k)}</div>${h1(t)}</header>`,
    take: (t) => `<aside class="sticky s-${{ c1: 'b', c2: 'p', c3: 'g' }[tone]}"><i class="tape"></i>${w('p', '', t, '', 'y')}</aside>`,
    extra: `<i class="idx w-${tone}" style="top:${14 + (i % 6) * 13}%"><span data-w>${TYPES[type].zh}</span></i>`, fill,
  };
}

/** Covers: strips of marker, a framed blackboard, the front of a notebook. */
export function drawnCover(look, v, { w, ink, dood, total, sign, credit }) {
  const plain = String(v.title).replace(/\*\*/g, ''), lines = breakLines(plain, 4, 6), loud = [...String(v.title).matchAll(/\*\*([\s\S]+?)\*\*/g)].map((m) => m[1]);
  const room = { marker: 440, chalk: 420, pen: 384 }[look], size = Math.min({ marker: 88, chalk: 84, pen: 74 }[look], room / Math.max(...lines.map(emWidth), 1));
  const mark = (l) => { let s = esc(l); for (const x of loud) s = s.replace(esc(x), `<b data-hl="y">${esc(x)}</b>`); return s; };
  const title = `<h1 style="font-size:calc(${size.toFixed(1)}px * min(1, var(--k, 1)))">${lines.map((l) => { const hot = loud.some((x) => l.includes(x) || x.includes(l)); return `<span class="ln" data-w ${look === 'marker' ? `data-band="${hot ? 'c2' : 'ink'}"` : ''}>${look === 'marker' ? esc(l) : mark(l)}</span>`; }).join('')}</h1>`;
  const d = [].concat(v.doodle || 'idea').slice(0, 3), pics = (big, small, attr = '') => `<div class="hero">${d.map((x, i) => `<span class="pc">${dood(x, d.length === 1 ? big * 1.2 : i ? small : big, i ? 'data-fill="hl-p"' : attr)}</span>`).join('')}</div>`;
  const kick = w('p', 'kick', v.kicker || credit), sub = w('p', 'sub', v.subtitle);
  const pts = (m) => (v.points ? `<ul class="pts">${v.points.map((t) => `<li>${m}${w('span', '', t)}</li>`).join('')}</ul>` : '');
  const foot = `<footer><span>${esc(sign || '카드뉴스')}</span><span>총 ${total}장</span></footer>`;
  if (look === 'marker') return `<div class="c-body">${kick}${title}${sub}${pics(9.5, 5.6)}${pts('<i class="tick" data-c="c1"></i>')}</div>${foot}`;
  if (look === 'chalk') return `<div class="c-body">${kick}${flourish}${title}${flourish}${sub}${pics(7.4, 7.4)}${pts('<i class="dot"></i>')}</div>${foot}${wood}`;
  return `<i class="spine"></i><i class="band"></i><div class="c-body"><div class="label">${kick}${title}${sub}</div>${pics(5.6, 5.6)}${v.points ? `<div class="slipn">${pts('<i class="tick"></i>')}</div>` : ''}</div>${foot}`;
}
