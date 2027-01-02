// Openers: the first screen of a piece, shared by the illustrated manual, long images and the print cover of a card
// set. One opener = one lead object that already says what the piece is (a book, a poster line, a number, a labelled
// drawing, a window, two sides, a stack, a route). Every word is HTML; every size is in cqw, so the same markup works
// at 540 and 940 px. Colours come from --op-* variables that a manual look or a long-image theme sets.
import { esc } from './markup.mjs';
import { ICONS } from './guide/icons.mjs';

const str = (v) => typeof v === 'string' && !!v.trim();
const flat = (s) => String(s ?? '').replace(/\*\*/g, ''); // a title has one voice: no bold inside it
/** kind → [name, when it fits, fields it needs]. */
export const OPENERS = {
  book: ['一本书', '整套方法、合集、指南：读者拿到的是一本能翻的东西', 'tabs? 2–6 个章节名'],
  poster: ['一张海报', '一句判断就是全部价值，标题本身最有力量', 'mark? 一个图标'],
  number: ['一个大数', '有一个让人停下来的数字，或者"N 步、N 条"', 'value（≤ 5 个字符）, unit?'],
  specimen: ['一件标本', '讲清一个东西由什么组成、看哪几处', 'icon, parts 2–4 项 {t, s?, at?: [x, y]}'],
  screen: ['一块屏幕', '工具、提示词、代码：读者要在屏幕上照做', 'lines 2–5 行，bar? 窗口名'],
  versus: ['两边对照', '二选一、前后对比、误区和正解', 'left, right {t, s?, icon?}, pick? left|right'],
  stack: ['一叠卡片', '几样并列的东西：工具、技巧、角色', 'cards 3–5 项 {t, icon?}'],
  path: ['一条路线', '有先后的过程、从起点到终点', 'stops 3–6 项 {t, s?}'],
};

/** Width of a line in em: CJK 1, digits and capitals wider than lower case. */
export const emWidth = (s) => [...s].reduce((n, c) => n + (/[⺀-鿿豈-﫿＀-￯　-〿“”‘’…—]/.test(c) ? 1 : /[A-Z0-9%@&]/.test(c) ? 0.68 : c === ' ' ? 0.28 : 0.6), 0);
const words = new Intl.Segmenter('zh', { granularity: 'word' });
/** Break a title into at most n lines without cutting a word: forced \n first, then punctuation, then the most even split. */
export function breakLines(title, n, per, punct = 1.5) { // punct: how much a break after punctuation is worth, in em
  const forced = title.split('\n').map((x) => x.trim()).filter(Boolean);
  if (forced.length > 1 || n < 2 || emWidth(title) <= per) return forced;
  const segs = [];
  for (const { segment, isWordLike } of words.segment(title)) if (segs.length && (/^[（《“「]+$/.test(segs.at(-1)) || (!isWordLike && !/[（《“「\s]/.test(segment)))) segs[segs.length - 1] += segment; else segs.push(segment);
  const want = Math.min(n, Math.max(2, Math.ceil(emWidth(title) / per)));
  let best = null;
  const walk = (i, left, lines) => {
    if (left === 1) {
      const all = [...lines, segs.slice(i).join('')].map((x) => x.trim());
      if (all.some((x) => !x)) return;
      const w = all.map(emWidth), cost = Math.max(...w) - all.slice(0, -1).filter((x) => /[，。！？、：；,:]$/.test(x)).length * punct + (Math.max(...w) - Math.min(...w)) * 0.3 + (w[0] < w.at(-1) ? 0.1 : 0);
      if (!best || cost < best.cost) best = { cost, all };
      return;
    }
    for (let j = i + 1; j <= segs.length - left + 1; j++) walk(j, left - 1, [...lines, segs.slice(i, j).join('')]);
  };
  walk(0, want, []);
  return best ? best.all : forced;
}
/** Lines and the size (cqw) at which the longest one fills `width`, at most `max`. */
const fit = (text, { n = 2, per = 7, width = 88, max = 16 }) => { const l = breakLines(text, n, per); return { l, s: Math.min(max, width / Math.max(...l.map(emWidth), 1)) }; };
const inline = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([\s\S]+?)\*\*/g, '<b>$1</b>');
const title = (o, f, cls = '') => `<h1 class="op-t ${cls}" data-qa-text style="font-size:${f.s.toFixed(2)}cqw">${f.l.map((x) => `<span>${inline(x)}</span>`).join('')}</h1>`;
// The lead breaks between words too; one with **bold** or `code` in it is left to the browser.
const lead = (o) => (str(o.lead) ? `<p class="op-l" data-qa-text>${/[*`]/.test(o.lead) ? inline(o.lead) : breakLines(o.lead, 3, 20, 5).map((x) => `<span>${esc(x)}</span>`).join('')}</p>` : '');
const draw = (name, cls = '') => { const d = ICONS[name] || ICONS.spark; return `<svg class="op-d ${cls}" viewBox="0 0 48 48" aria-hidden="true">${d.fill ? `<path class="f" d="${d.fill}"/>` : ''}${d.d.map((p) => `<path d="${p}"/>`).join('')}</svg>`; };

const KIND = {
  book(o) {
    const f = fit(o.title, { n: 2, per: 8, max: 11.5 }), c = fit(o.book || o.title, { n: 4, per: 4.4, width: 34, max: 9.6 });
    const tabs = (o.tabs || []).slice(0, 6);
    return `<div class="op-art"><div class="op-bk"><div class="op-bk-back"></div><div class="op-bk-pages"></div>
      ${tabs.length ? `<div class="op-bk-tabs">${tabs.map((t, i) => `<i${i === (o.at || 0) ? ' class="on"' : ''}>${esc(t)}</i>`).join('')}</div>` : ''}
      <div class="op-bk-cover"><small>${esc(o.kicker || '')}</small><strong style="font-size:${c.s.toFixed(2)}cqw">${c.l.map((x) => `<span>${esc(x)}</span>`).join('')}</strong><em>${esc(o.by || '')}</em></div></div></div>
      <div class="op-h">${title(o, f)}${lead(o)}</div>`;
  },
  poster(o) {
    const f = fit(o.title, { n: 4, per: 4.6, width: 89, max: 25 });
    return `${o.mark ? `<div class="op-po-m">${draw(o.mark)}</div>` : '<i class="op-po-dot"></i>'}<div class="op-h">${title(o, f)}${lead(o)}</div>`;
  },
  number(o) {
    // The unit follows the figure ("70 条技巧"). A wide figure whose unit is a name ("通过率 96.3%") gets it on top instead.
    const v = String(o.value), w = Math.max(emWidth(v), 1.1), u = o.unit ? emWidth(o.unit) * 9 + 3 : 0, full = Math.min(66, 74 / w), f = fit(o.title, { n: 2, per: 8, max: 11.5 });
    const up = full * w + u > 90 && !/^[条个种步招件张天年月周次倍人位字分秒元万亿项页篇款类]/.test(o.unit), s = up ? full : Math.min(full, (90 - u) / w);
    return `<div class="op-nu${up ? ' up' : ''}" style="height:${(s * 0.76 + (up ? 22 : 12)).toFixed(1)}cqw"><b style="font-size:${s.toFixed(2)}cqw">${esc(v)}</b>${o.unit ? `<span>${esc(o.unit)}</span>` : ''}</div><div class="op-h">${title(o, f)}${lead(o)}</div>`;
  },
  specimen(o) {
    const f = fit(o.title, { n: 2, per: 8, max: 12 }), slot = [[4, 6], [68, 3], [4, 42], [68, 45]], ps = (o.parts || []).slice(0, 4);
    // Art box: 92 × 58 cqw, the drawing 44 × 44 in its middle; a leader runs from each label to the part it names.
    const line = ps.map((p, i) => { const [x, y] = slot[i], a = p.at || [[14, 12], [34, 12], [14, 36], [34, 36]][i], tx = 24 + (a[0] / 48) * 44, ty = 7 + (a[1] / 48) * 44, sx = i % 2 ? x - 1 : x + 21, sy = y + 2.6; return `<path d="M${sx} ${sy}H${i % 2 ? sx - 2 : sx + 2}L${tx.toFixed(1)} ${ty.toFixed(1)}"/><circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r=".95"/>`; }).join('');
    return `<div class="op-h">${title(o, f)}${lead(o)}</div><div class="op-sp"><div class="op-sp-d">${draw(o.icon)}</div><svg class="op-sp-l" viewBox="0 0 92 58">${line}</svg>${ps.map((p, i) => `<div class="op-sp-p${i % 2 ? ' r' : ''}" style="left:${slot[i][0]}cqw;top:${slot[i][1]}cqw"><b>${esc(p.t)}</b>${p.s ? `<span>${esc(p.s)}</span>` : ''}</div>`).join('')}</div>`;
  },
  screen(o) {
    const f = fit(o.title, { n: 2, per: 8, max: 12 });
    return `<div class="op-h">${title(o, f)}${lead(o)}</div><div class="op-sc"><div class="op-sc-b"><i></i><i></i><i></i><span>${esc(o.bar || '')}</span></div><div class="op-sc-c">${(o.lines || []).map((x, i, a) => `<p${i === a.length - 1 ? ' class="on"' : ''}>${inline(x)}</p>`).join('')}</div></div>`;
  },
  versus(o) {
    const f = fit(o.title, { n: 2, per: 9, max: 10.5 }), names = [o.left?.t || '', o.right?.t || ''].map((x) => breakLines(x, 2, 3.4)), s = Math.min(11, 37 / Math.max(...names.flat().map(emWidth), 1));
    const side = (v, k, i) => `<div class="op-vs-${k}${o.pick === (i ? 'right' : 'left') ? ' on' : ''}">${v?.icon ? draw(v.icon) : ''}<b style="font-size:${s.toFixed(2)}cqw">${names[i].map((x) => `<span>${esc(x)}</span>`).join('')}</b>${v?.s ? `<p>${inline(v.s)}</p>` : ''}</div>`;
    return `<div class="op-vs">${side(o.left, 'a', 0)}${side(o.right, 'b', 1)}</div><div class="op-h">${title(o, f)}${lead(o)}</div>`;
  },
  stack(o) {
    const f = fit(o.title, { n: 2, per: 8, max: 11.5 }), cs = (o.cards || []).slice(0, 5), n = cs.length, step = n > 4 ? 14.6 : n > 3 ? 18 : 23;
    // The next card covers the right part of this one: the name is sized to the strip that stays visible.
    const names = cs.map((c) => breakLines(c.t, 3, 3.6)), size = (l, i) => Math.min(5.8, ((i === n - 1 ? 24 : step) - 5) / Math.max(...l.map(emWidth), 1));
    return `<div class="op-st">${cs.map((c, i) => { const m = i - (n - 1) / 2; return `<div class="op-st-c k${i % 4}" style="left:${(35 + m * step).toFixed(1)}cqw;top:${(5 + m * m * 1.4).toFixed(1)}cqw;rotate:${(m * 4.5).toFixed(1)}deg">${draw(c.icon || 'note')}<b style="font-size:${size(names[i], i).toFixed(2)}cqw">${names[i].map((x) => `<span>${esc(x)}</span>`).join('')}</b></div>`; }).join('')}</div><div class="op-h">${title(o, f)}${lead(o)}</div>`;
  },
  path(o) {
    const f = fit(o.title, { n: 2, per: 8, max: 12 }), ps = (o.stops || []).slice(0, 6), n = ps.length, step = 11.4, H = 6 + step * (n - 1) + 8;
    const at = (i) => [i % 2 ? 58 : 34, 6 + i * step];
    let d = `M${at(0)}`;
    for (let i = 1; i < n; i++) { const [x0, y0] = at(i - 1), [x1, y1] = at(i), m = (y0 + y1) / 2, r = 2.8, q = x1 > x0 ? r : -r; d += `V${m - r}Q${x0} ${m} ${x0 + q} ${m}H${x1 - q}Q${x1} ${m} ${x1} ${m + r}V${y1}`; }
    return `<div class="op-h">${title(o, f)}${lead(o)}</div><div class="op-pa" style="height:${H}cqw"><svg viewBox="0 0 92 ${H}"><path d="${d}"/>${ps.map((_, i) => `<circle cx="${at(i)[0]}" cy="${at(i)[1]}" r="2.5"${i === n - 1 ? ' class="end"' : ''}/>`).join('')}</svg>${ps.map((p, i) => { const [x, y] = at(i); return `<div class="${i % 2 ? 'r' : 'l'}" style="top:${y - 3}cqw;${i % 2 ? `left:${x + 4.6}cqw` : `right:${92 - x + 4.6}cqw`}"><b>${esc(p.t)}</b>${p.s ? `<span>${esc(p.s)}</span>` : ''}</div>`; }).join('')}</div>`;
  },
};

/** o: the opener with title, lead and (optionally) top — the running line above the object. */
export function openerHtml(raw) {
  const o = { ...raw, title: flat(raw.title) };
  return `<section class="opener op-${o.kind}" data-op="${o.kind}"><div class="op-in">${o.top ? `<div class="op-top">${o.top}</div>` : ''}${KIND[o.kind](o)}</div></section>`;
}

/** Problems of an opener as written in guide.json, content.json or cards.json. */
export function checkOpener(o) {
  const bad = [];
  if (!o || typeof o !== 'object') return ['opener 应为对象'];
  if (!OPENERS[o.kind]) return [`opener.kind 应为 ${Object.keys(OPENERS).join(' / ')}`];
  const list = (k, min, max, w) => { const v = o[k]; if (!Array.isArray(v) || v.length < min || v.length > max) bad.push(`opener.${k} 要 ${min}–${max} 项`); else v.forEach((x, i) => { const t = typeof x === 'string' ? x : x?.t; if (!str(t)) bad.push(`opener.${k}[${i}] 缺少文字`); else if (emWidth(t) > w) bad.push(`opener.${k}[${i}]「${t}」超过 ${w} 字，放不下`); if (x?.icon && !ICONS[x.icon]) bad.push(`opener.${k}[${i}] 没有图标「${x.icon}」`); if (x?.s && emWidth(x.s) > 14) bad.push(`opener.${k}[${i}].s 超过 14 字`); }); };
  if (o.kind === 'book' && o.tabs) list('tabs', 2, 6, 7);
  if (o.kind === 'poster' && o.mark && !ICONS[o.mark]) bad.push(`opener.mark 没有图标「${o.mark}」`);
  if (o.kind === 'number' && (!String(o.value ?? '').trim() || [...String(o.value)].length > 5)) bad.push('opener.value 要 1–5 个字符');
  if (o.kind === 'specimen') { if (!ICONS[o.icon]) bad.push(`opener.icon 没有图标「${o.icon}」`); list('parts', 2, 4, 6); for (const p of o.parts || []) if (p?.at && !(Array.isArray(p.at) && p.at.length === 2 && p.at.every((n) => n >= 0 && n <= 48))) bad.push('opener.parts[].at 是图标上的位置 [x, y]，0–48'); }
  if (o.kind === 'screen') list('lines', 2, 5, 40);
  if (o.kind === 'versus') for (const k of ['left', 'right']) { if (!str(o[k]?.t)) bad.push(`opener.${k}.t 缺少文字`); else if (emWidth(o[k].t) > 8) bad.push(`opener.${k}.t 超过 8 字`); if (o[k]?.icon && !ICONS[o[k].icon]) bad.push(`opener.${k} 没有图标「${o[k].icon}」`); }
  if (o.kind === 'stack') list('cards', 3, 5, 8);
  if (o.kind === 'path') list('stops', 3, 6, 6);
  return bad;
}
