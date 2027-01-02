// guide.json → one HTML page holding every sheet. Connectors in the flow are drawn by draw() in the page, after the
// type has been fitted, from where the nodes really are.
import { esc, pad2 } from '../markup.mjs';
import { BLOCKS, PAGE, kindOf, nodesOf } from './schema.mjs';
import { icon } from './icons.mjs';
import { emWidth, openerHtml } from '../openers.mjs';

const t = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([\s\S]+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
const badge = (o, fallback = 'spark') => `<i class="bg c-${o.color || 'ink'}">${icon(o.icon || fallback)}</i>`;
const node = (n) => `<div class="nd t-${n.color || 'none'}"><div class="nt">${badge(n, 'note')}<b>${t(n.t)}</b></div>${n.s ? `<p>${t(n.s)}</p>` : ''}</div>`;
const term = (n) => `<div class="tm">${badge(n)}<div><b>${t(n.t)}</b>${n.s ? `<p>${t(n.s)}</p>` : ''}</div></div>`;

function flow(b, fig) {
  const f = b.flow;
  let no = 0;
  const num = () => `<em class="no">${++no}</em>`;
  const link = (mark, extra = '', fan = false) => `<div class="ln${extra ? ' tall' : ''}${mark && fan ? ' fan' : ''}">${extra}${mark ? num() : ''}</div>`;
  const enter = f.in ? `<div class="rw n1">${term(f.in)}</div>${link(true)}` : ''; // numbered in reading order
  let rows = '';
  f.rows.forEach((r, i) => {
    if (i) {
      const prev = f.rows[i - 1], wide = nodesOf(prev).length > 1 && nodesOf(r).length > 1;
      const note = prev.note ? `<span class="ln-note">${t(prev.note)}</span>` : '', edges = r.edges ? `<div class="ln-edges" style="--n:${r.edges.length}">${r.edges.map((e) => `<span>${t(e)}</span>`).join('')}</div>` : '';
      rows += link(r.step, note + edges + (wide ? '<i class="ln-wide"></i>' : ''), nodesOf(r).length > 1);
    }
    rows += r.code ? `<div class="rw n1"><pre class="nd">${esc(r.code).replace(/^([^\s:：]+[:：])/gm, '<b>$1</b>')}</pre></div>` : `<div class="rw n${nodesOf(r).length}">${nodesOf(r).map(node).join('')}</div>`;
  });
  return `<figure class="flow">${enter}
    <div class="fr"><div class="fr-t">${icon('spark')}${t(f.frame)}</div><div class="fr-b">${f.label ? `<div class="fr-l">${t(f.label)}</div>` : ''}${rows}</div></div>
    ${f.out ? `${link(true)}<div class="rw n1">${term(f.out)}</div>` : ''}
    ${b.caption ? `<figcaption><b>图 ${fig}.</b> ${t(b.caption)}</figcaption>` : ''}</figure>`;
}

const DRAW = {
  roles: (b) => `<div class="roles">${b.roles.map((r) => `<div class="card l-${r.color || 'ink'}">${badge(r)}<div class="who"><b>${t(r.t)}</b>${r.s ? `<p>${t(r.s)}</p>` : ''}</div>${r.tag ? `<span class="tag">${t(r.tag)}</span>` : ''}</div><p class="say">${t(r.text)}</p>`).join('')}</div>`,
  steps: (b) => `<ol class="steps">${b.steps.map((s, i) => `<li><i>${i + 1}</i><span>${t(s)}</span></li>`).join('')}</ol>`,
  fit: (b) => `<div class="two"><ul class="yes">${b.fit.yes.map((s) => `<li>${icon('check')}<span>${t(s)}</span></li>`).join('')}</ul><ul class="not">${b.fit.no.map((s) => `<li>${icon('cross')}<span>${t(s)}</span></li>`).join('')}</ul></div>`,
  uses: (b) => `<div class="two uses">${b.uses.map((u) => `<div><b>${t(u.t)}</b>${u.s ? `<p>${t(u.s)}</p>` : ''}</div>`).join('')}</div>`,
  tradeoff: (b) => `<div class="two trade"><p class="plus">${t(b.tradeoff.plus)}</p><p class="minus">${t(b.tradeoff.minus)}</p></div>`,
  facts: (b) => `<div class="facts">${b.facts.map((f) => `<div><span>${t(f.k)}</span><b>${t(f.v)}</b></div>`).join('')}</div>`,
  table: (b) => `<table><thead><tr>${b.table.head.map((h) => `<th>${t(h)}</th>`).join('')}</tr></thead><tbody>${b.table.rows.map((r) => `<tr>${r.map((c) => `<td>${t(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`,
  bars: (b) => { const max = Math.max(...b.bars.map((x) => Number(x.value)), 1e-9); return `<ul class="bars">${b.bars.map((x) => `<li${x.pick ? ' class="pick"' : ''}><span>${t(x.label)}</span><i><u style="width:${Math.max(0.6, (100 * x.value) / max).toFixed(2)}%"></u></i><b>${t(x.show)}</b></li>`).join('')}</ul>`; },
  rule: (b) => `<p class="rule">${t(b.rule)}</p>`,
  copy: (b) => `<div class="copy">${[].concat(b.copy).map((p) => `<p>${t(p)}</p>`).join('')}</div>`,
};

const classicHead = (d, p, i) => `<header><div><strong>${t(d.title)}</strong><em>${t(d.tagline)}</em></div><div class="r"><b>${t(d.series)} · ${pad2(i + 1)} / ${pad2(d.pages.length)}</b>${d.scope ? `<span>${t(d.scope)}</span>` : ''}</div></header>
<section class="hero"><div class="num">${pad2(i + 1)}</div><div class="pts">${p.points.map((x) => `<div class="pt t-${x.color || 'none'}"><i>${icon(x.icon || 'spark')}</i><b>${t(x.t)}</b></div>`).join('')}</div></section>
<section class="head"><h1>${t(p.title)}</h1><div class="lead">${t(p.lead)}</div><p>${t(p.intro)}</p></section>`;

/** The first screen of a sheet: what the page asks for, or a book for sheet 1 and the sheet's number for the rest. */
function openerOf(d, i) {
  const p = d.pages[i], tabs = d.pages.map((x) => x.tab || x.title), o = p.opener || (i || d.pages.length < 2 ? { kind: 'number', value: pad2(i + 1) } : { kind: 'book' });
  return { ...(o.kind === 'book' ? { book: d.title, by: d.tagline, kicker: d.series, at: i, ...(tabs.length > 1 && tabs.length < 7 && tabs.every((x) => emWidth(x) <= 7) ? { tabs } : {}) } : {}), title: p.title, lead: p.lead, ...o,
    top: `<span>${esc(d.title)}</span><span>${pad2(i + 1)} / ${pad2(d.pages.length)}</span>` };
}

export function buildGuide(d, { css, brand = {}, look = 'classic' }) {
  const n = d.pages.length;
  const sheet = (p, i) => {
    const focus = p.focus?.length ? p.focus : (d.cast || []).map((c) => c.id), all = focus.length === (d.cast || []).length;
    const cast = d.cast?.length ? `<section class="cast"><div class="cp"><span>${t(d.castTitle || '全套的几个部件')}</span><b>${all ? '本张全部用到' : `本张重点：${d.cast.filter((c) => focus.includes(c.id)).map((c) => t(c.name)).join(' + ')}`}</b></div>
      <div class="cs" style="--n:${d.cast.length}">${d.cast.map((c) => `<div class="${focus.includes(c.id) ? '' : 'off'}">${badge(c)}<b>${t(c.name)}</b>${c.note ? `<span>${t(c.note)}</span>` : ''}</div>`).join('')}</div></section>` : '';
    const blocks = p.blocks.map((b) => {
      const k = kindOf(b)[0];
      if (k === 'flow') return `<section>${flow(b, i + 1)}</section>`;
      const h = b.h ?? BLOCKS[k][0];
      return `<section class="s-${k}">${h ? `<h2>${t(h)}</h2>` : ''}${DRAW[k](b)}</section>`;
    }).join('\n');
    return `<article data-page="${i + 1}"><div class="fit">
${look === 'classic' ? classicHead(d, p, i) : `${openerHtml(openerOf(d, i))}
<section class="head"><p>${t(p.intro)}</p><ul class="pts">${p.points.map((x) => `<li class="pt">${icon(x.icon || 'spark')}<b>${t(x.t)}</b></li>`).join('')}</ul></section>`}
${cast}
${blocks}
<footer>${d.notes?.length ? `<div class="fn">${d.notes.map((x, j) => `<span>[${j + 1}] ${t(x)}</span>`).join('')}</div>` : ''}<div class="fc"><b>${t(d.credit)}${brand.name || brand.handle ? ` · ${esc([brand.name, brand.handle].filter(Boolean).join(' '))}` : ''}</b><b>${i + 1} / ${n}</b></div><div class="pg">${d.pages.map((_, j) => `<i${j === i ? ' class="on"' : ''}></i>`).join('')}</div></footer>
</div></article>`;
  };
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>${esc(d.title)}</title><style>${css}
article { width: ${PAGE.w}px; height: ${PAGE.h}px }</style></head><body class="g-${look}">${d.pages.map(sheet).join('\n')}</body></html>`;
}

/** Runs in the page: fit the type of each sheet to its height, then draw the connectors. Returns what the checks need. */
export function draw() {
  const NS = 'http://www.w3.org/2000/svg', out = [];
  for (const art of document.querySelectorAll('article')) {
    const fit = art.querySelector('.fit'), room = () => { const c = getComputedStyle(art); return art.clientHeight - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom); };
    const size = (k) => { art.style.fontSize = `${24 * k}px`; return fit.scrollHeight; };
    let k = 1.18;
    while (k > 0.92 && size(k) > room()) k -= 0.005;
    const used = size(k), over = Math.max(0, used - room());
    fit.style.height = `${room()}px`; // the rest of the height goes between the sections
    const box = (e, o) => { const r = e.getBoundingClientRect(); return { l: r.left - o.left, r: r.right - o.left, t: r.top - o.top, b: r.bottom - o.top, x: (r.left + r.right) / 2 - o.left }; };
    for (const ln of art.querySelectorAll('.ln')) {
      const o = ln.getBoundingClientRect(), svg = document.createElementNS(NS, 'svg'), W = o.width, H = o.height;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      const side = (e) => (e?.matches('.rw') ? [...e.children] : e ? [e] : []).map((x) => box(x, o).x);
      const A = side(ln.previousElementSibling), B = side(ln.nextElementSibling);
      const note = ln.querySelector('.ln-note'), edges = ln.querySelector('.ln-edges');
      const top = note ? box(note, o).b + 4 : 3, end = H - 3, tip = edges ? box(edges, o).t - 2 : end;
      const mid = W / 2, line = (d) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); svg.append(p); };
      const head = (x, y) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', `M${x - 7} ${y - 10}H${x + 7}L${x} ${y}Z`); p.setAttribute('class', 'hd'); svg.append(p); };
      const arrow = (x, y0, y1) => { line(`M${x} ${y0}V${y1 - 8}`); head(x, y1); };
      const joinY = A.length > 1 ? top + 16 : top, splitY = B.length > 1 ? tip - 26 : tip;
      if (A.length > 1) { for (const x of A) line(`M${x} ${top}V${joinY}`); line(`M${Math.min(...A, mid)} ${joinY}H${Math.max(...A, mid)}`); }
      if (B.length > 1) { line(`M${mid} ${joinY}V${splitY}`); line(`M${Math.min(...B, mid)} ${splitY}H${Math.max(...B, mid)}`); for (const x of B) arrow(x, splitY, tip); } else arrow(mid, joinY, tip);
      ln.append(svg);
      const no = ln.querySelector('.no');
      if (no) no.style.top = `${B.length > 1 ? (joinY + splitY) / 2 - 1 : (joinY + splitY) / 2}px`;
    }
    const bad = [];
    for (const e of art.querySelectorAll('.op-in, .op-t span, .op-bk-cover strong span, .op-sp-p, .op-st-c b, .op-vs > div, .nd, .tm, .pt, .cs > div, .card, .uses > div, .facts, .facts > div, .fr-t, header > div, td, h1, .fc')) if (e.scrollWidth > e.clientWidth + 2) bad.push(e.textContent.trim().slice(0, 16));
    const lone = [];
    for (const e of art.querySelectorAll('.head p, .steps span, .say, .rule, .copy p, figcaption, .lead, h1, .two span, .trade p, .uses p, td')) {
      const r = document.createRange(), rows = new Map();
      const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) for (let i = 0; i < w.currentNode.data.length; i++) { if (!w.currentNode.data[i].trim()) continue; r.setStart(w.currentNode, i); r.setEnd(w.currentNode, i + 1); const q = r.getBoundingClientRect(), y = Math.round((q.top + q.bottom) / 2 / 14); rows.set(y, (rows.get(y) || '') + w.currentNode.data[i]); }
      const lines = [...rows.values()];
      if (lines.length > 1 && lines.at(-1).replace(/[，。、；：？！）」”’.,!?]/g, '').length <= 1) lone.push(e.textContent.trim().slice(0, 14));
    }
    out.push({ page: Number(art.dataset.page), k, over: Math.round(over), used: used / room(), bad, lone });
  }
  return out;
}
