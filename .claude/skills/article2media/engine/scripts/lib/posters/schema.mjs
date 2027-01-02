// posters.json: the 14 poster types, what each needs, and the checks against the article.
import fs from 'node:fs';
import path from 'node:path';
import { unsourcedNumbers, verbatimKey } from '../source-check.mjs';
import { validatePublishTitles } from '../workdir.mjs';
import { ICONS } from '../guide/icons.mjs';
import { CHARACTERS, IDEAS, PARTS } from './figures.mjs';
import { PALETTES } from './palettes.mjs';
import { canDown, LEADS, leadsOf, PHOTO_EXT } from './photo.mjs';
import { redlineOriginal, redlineParts, redlineResult } from './layout.mjs';

// key: [name, when to use it, what the reader does with it, fields]
export const TYPES = {
  tier: ['锐评榜', '一组同类的东西，你有明确的高低判断', '让人想争论', 'title, tiers[3–5]{name?, items[]（文字或 {t, s 一句理由}）}'],
  data: ['数据故事', '3–9 个可以比大小的数，差距本身就是新闻', '让人引用', 'title, lead?, bars[3–9]{name, value, label?}, hot?（第几根标红，从 0 数）, note?, source?'],
  quiz: ['对号入座', '能把读者分成几种人，每种都不得罪人', '让人在评论里认领', 'title, cells[4 或 6]{name, text, figure}, x?[左, 右], y?[上, 下]（四格时可加坐标）'],
  redline: ['改稿现场', '有一段真实的原稿，改动能讲出道理', '让人对照自己', 'title, text（[-删-](旁批) [+加+]）, after?'],
  idea: ['一图一理', '一句话就能站住的道理，有大小、多少、远近的关系', '让人转给朋友', 'title, figure, a, b, mid?（overlap 用）'],
  receipt: ['账单', '一笔能算清的账，结果出人意料', '让人转给同类', 'title, groups[1–3][[名目, 数]…], total{label, value, unit?}, note?'],
  life: ['人物志', '一个人的一生里，有一样东西能用数量出来', '让人看完并记住', 'name, lead, points[4–10]{year, value, place, event?, hot?}, axis{label "北纬 {v}°", ticks[], down?}, quote?, note?'],
  dialogue: ['对话实录', '原话本身就好看，不用解释', '让人截图转发', 'title, lines[2–8]{who, text, lead?}, dir?（down 竖排 / across 横排）, source'],
  atlas: ['图鉴', '同类的小东西，每样一个样子、一句话', '让人存下来查', 'title, sub?, items[4/6/8/9/12/16]{mark 或 icon, name, text?}'],
  anatomy: ['拆解图', '一样东西由几层或几个零件组成', '让人存下来看懂', 'title, parts[4–8]{name, text, shape 或 draw}, note?'],
  metro: ['路线图', '几条线并行推进，中间会合', '让人照着走', 'title, stops[]{name, at[列, 行], text?, big?}, lines[1–4]{name, stops[站名]}'],
  calendar: ['年历', '跟日期绑在一起的安排：全年一张，或一个月每天一件事', '让人设成壁纸', '全年：year, off[]{name, from, to?}, work?[]；单月：year, month, title, days[], hot?[]'],
  frontpage: ['头版', '每周、每月、年终的固定栏目，几条消息一起发', '让人记住这个栏目', 'paper, date, issue?, title, art{kind: cards / number / image, caption}, stories[2–3]{title, text}, source'],
  photo: ['照片海报', '新品、活动、封面：有一张好照片，或能生成一张无字底图', '让人停下来看，记住一个名字、一个日期或一句话', 'title, src, keep[1–8]{name, points 或 box}, line?, number?{value, label?, pre?, unit?, after?}, facts?[≤ 3], brand?, tag?, lead?（title / number / line）, dir?（down 竖排 / across 横排）, face?（serif / sans）, focus?, field?, prompt?'],
};
/** A picture inside the work directory, or ''. */
export const pictureIn = (dir, src) => { const base = path.resolve(dir || '.'), f = str(src) ? path.resolve(base, src) : '', rel = f && path.relative(base, f); return f && rel && !rel.startsWith('..') && !path.isAbsolute(rel) && PHOTO_EXT.test(f) ? f : ''; };
const str = (v) => typeof v === 'string' && v.trim().length > 0;
const len = (s) => [...String(s ?? '').replace(/\s/g, '')].length;
const DATE = /^\d{4}-\d{2}-\d{2}$/, real = (s) => DATE.test(s) && !Number.isNaN(Date.parse(s)) && new Date(Date.parse(s)).toISOString().startsWith(s);

export function validatePosters(d, { source, dir } = {}) {
  const errors = [], warnings = [], top = (m) => errors.push(m);
  if (!d || typeof d !== 'object' || Array.isArray(d)) return { errors: ['posters.json 应为对象'], warnings };
  if (d.version !== 1) top('version 应为 1');
  if (!str(d.title)) top('缺少 title（这组图的名字，用作文案标题）');
  if (!str(d.recommendation)) top('缺少 recommendation（发帖时用的推荐文字）');
  if (d.tags !== undefined && (!Array.isArray(d.tags) || !d.tags.every(str))) top('tags 应为文字数组');
  { const t = validatePublishTitles(d); errors.push(...t.errors); warnings.push(...t.warnings); }
  if (!Array.isArray(d.posters) || !d.posters.length) { top('posters 至少要有一张'); return { errors, warnings }; }
  if (!source) warnings.push('同目录没有 article.md，摘录、原话和数字没法和原文核对');
  const article = source ? verbatimKey(source.text) : '';

  d.posters.forEach((c, i) => {
    const at = `第 ${i + 1} 张${TYPES[c?.type] ? `（${TYPES[c.type][0]}）` : ''}：`, err = (m) => errors.push(at + m), warn = (m) => warnings.push(at + m);
    if (!TYPES[c?.type]) { err(`type 应为 ${Object.keys(TYPES).join(' / ')}`); return; }
    if (c.palette !== undefined && !PALETTES[c.type][c.palette]) err(`没有配色 "${c.palette}"，可用：${Object.keys(PALETTES[c.type]).join('、')}`);
    const need = (o, ks, w = '') => ks.forEach((k) => { if (!str(o?.[k])) err(`缺少 ${w}${k}`); });
    const max = (s, n, w) => { if (str(s) && len(s) > n) err(`${w}「${String(s).slice(0, 10)}…」有 ${len(s)} 字，最多 ${n} 字`); };
    const list = (k, lo, hi, w = k) => { const v = k.split('.').reduce((o, q) => o?.[q], c); if (!Array.isArray(v) || v.length < lo || v.length > hi) { err(`${w} 要 ${lo}–${hi} 项`); return []; } return v; };
    const known = (name, set, w, flag) => { if (!Object.hasOwn(set, name ?? '')) err(`${w} 没有「${name}」，用 ${flag} 查看`); };
    const quoted = (s, w) => { if (source) for (const p of String(s).split(/……|…/)) { const k = verbatimKey(p); if (k && !article.includes(k)) err(`${w}「${p.trim().slice(0, 14)}」和 article.md 对不上。原话要逐字；省略写“……”`); } };
    if (!['life', 'calendar', 'frontpage'].includes(c.type) || (c.type === 'calendar' && c.month)) need(c, ['title']);
    max(c.title, 26, 'title');
    for (const k of ['note', 'source']) max(c[k], 80, k);
    if (source) {
      const ex = [].concat(c.excerpt ?? []);
      if (!ex.length || !ex.every(str)) err('缺少 excerpt（这张图依据的原文连续片段，只用来核对，不印出来）');
      else for (const e of ex) if (!article.includes(verbatimKey(e))) err(`excerpt「${e.slice(0, 14)}…」在 article.md 里找不到`);
    }

    switch (c.type) {
      case 'tier':
        for (const [j, t] of list('tiers', 3, 5).entries()) {
          if (!Array.isArray(t?.items) || !t.items.length || t.items.length > 8) { err(`tiers[${j}].items 要 1–8 项`); continue; }
          max(t.name, 5, `tiers[${j}].name`);
          for (const v of t.items) { const s = typeof v === 'string' ? v : v?.t; if (!str(s)) err(`tiers[${j}] 有空的条目`); max(s, 16, '条目'); max(v?.s, 20, '理由'); }
        }
        break;
      case 'data': {
        const b = list('bars', 3, 9);
        b.forEach((v, j) => { need(v, ['name'], `bars[${j}].`); if (!(typeof v?.value === 'number' && v.value >= 0)) err(`bars[${j}].value 应为不小于 0 的数字`); max(v?.name, 6, `bars[${j}].name`); });
        if (b.length && !b.some((v) => v?.value > 0)) err('bars 至少要有一个大于 0 的数');
        if (c.hot !== undefined && !b[c.hot]) err('hot 是第几根柱子，从 0 数');
        max(c.lead, 60, 'lead');
        if (!str(c.source)) warn('没写 source。数据图不写来源，别人不敢引用');
        break;
      }
      case 'quiz': {
        const v = list('cells', 4, 6);
        if (v.length === 5) err('cells 要 4 个或 6 个');
        v.forEach((q, j) => { need(q, ['name', 'text'], `cells[${j}].`); max(q?.name, 6, `cells[${j}].name`); max(q?.text, 14, `cells[${j}].text`); known(q?.figure, CHARACTERS, `cells[${j}].figure`, '--figures'); });
        if (new Set(v.map((q) => q?.figure)).size !== v.length) err('同一个角色用了两次，每格换一个');
        for (const k of ['x', 'y']) if (c[k] !== undefined && !(Array.isArray(c[k]) && c[k].length === 2 && c[k].every(str))) err(`${k} 要写两端的名字，例如 ["存了不看", "存了会用"]`);
        if (!!c.x !== !!c.y) err('x 和 y 要一起写');
        if (c.x && v.length !== 4) err('有坐标时 cells 只能是 4 个（左上、右上、左下、右下）');
        break;
      }
      case 'redline': {
        need(c, ['text']); if (!str(c.text)) break;
        const p = redlineParts(c.text), notes = p.filter((x) => x.note);
        if (!p.some((x) => x.k === 'del')) err('text 里没有删改。删写 [-…-]，加写 [+…+]，旁批紧跟在后面写 (…)');
        if (p.some((x) => x.k === 'keep' && /\[[-+]|[-+]\]/.test(x.t))) err('text 里有没配对的 [- 或 [+');
        if (notes.length > 4) err('旁批最多 4 条'); for (const n of notes) max(n.note, 14, '旁批');
        max(redlineResult(c.text), 100, '改完的稿子');
        const o = redlineOriginal(c.text); max(o, 150, '原稿');
        if (source && !article.includes(verbatimKey(o))) err('去掉批改以后，原稿和 article.md 里的那一段对不上（要逐字）');
        break;
      }
      case 'idea': known(c.figure, IDEAS, 'figure', '--figures'); need(c, ['a', 'b']); for (const k of ['a', 'b', 'mid']) max(c[k], 12, k); if (c.figure === 'overlap' && !str(c.mid)) err('overlap 要写 mid（交集是什么）'); break;
      case 'receipt': {
        const g = list('groups', 1, 3); let n = 0;
        g.forEach((q, j) => (Array.isArray(q) ? q : []).forEach((r) => { n++; if (!(Array.isArray(r) && r.length === 2 && r.every(str))) err(`groups[${j}] 每行写成 ["名目", "数"]`); else if (len(r[0]) + len(r[1]) > 17) err(`「${r[0]}」这一行太长，名目加数最多 17 字`); }));
        if (n < 2 || n > 12) err('groups 一共要 2–12 行');
        need(c.total, ['label'], 'total.'); if (!str(String(c.total?.value ?? ''))) err('缺少 total.value'); max(String(c.total?.value ?? ''), 7, 'total.value'); max(c.total?.unit, 4, 'total.unit');
        break;
      }
      case 'life': {
        need(c, ['name', 'lead']); max(c.name, 5, 'name'); max(c.lead, 30, 'lead'); max(c.quote, 24, 'quote'); if (str(c.quote)) quoted(c.quote, 'quote');
        const p = list('points', 4, 10);
        p.forEach((q, j) => { if (!Number.isInteger(q?.year)) err(`points[${j}].year 应为整数`); if (typeof q?.value !== 'number') err(`points[${j}].value 应为数字`); need(q, ['place'], `points[${j}].`); max(q?.place, 6, `points[${j}].place`); max(q?.event, 6, `points[${j}].event`); });
        if (p.some((q, j) => j && q?.year < p[j - 1]?.year)) err('points 要按年份从早到晚排');
        if (new Set(p.map((q) => q?.year)).size < 2) err('points 至少要跨两个年份');
        if (!c.axis || !Array.isArray(c.axis.ticks) || c.axis.ticks.length < 2 || !c.axis.ticks.every((t) => typeof t === 'number') || !String(c.axis.label || '').includes('{v}')) err('axis 要写 label（带 {v}，例如 "北纬 {v}°"）和 2 个以上的 ticks');
        if (!str(c.note)) warn('没写 note。用一句话说清横轴、纵轴是什么');
        break;
      }
      case 'dialogue': {
        const l = list('lines', 2, 8);
        l.forEach((q, j) => { need(q, ['who', 'text'], `lines[${j}].`); max(q?.who, 8, `lines[${j}].who`); max(q?.text, q?.lead ? 40 : 60, `lines[${j}].text`); if (str(q?.text)) quoted(q.text, `lines[${j}]`); });
        if (l.filter((q) => q?.lead).length !== 1) err('选一句标 "lead": true，这是整张图的主角');
        if (c.dir !== undefined && !['down', 'across'].includes(c.dir)) err('dir 应为 down 或 across');
        if (!str(c.source)) err('缺少 source（这段话出自哪里，有删节也写上）');
        break;
      }
      case 'atlas': {
        const v = list('items', 4, 16); if (v.length && ![4, 6, 8, 9, 12, 16].includes(v.length)) err(`items 有 ${v.length} 项，要 4、6、8、9、12 或 16 项才排得满`);
        v.forEach((q, j) => { need(q, ['name'], `items[${j}].`); max(q?.name, 7, `items[${j}].name`); max(q?.text, 16, `items[${j}].text`); if (q?.icon) known(q.icon, ICONS, `items[${j}].icon`, '--figures'); else if (!str(q?.mark)) err(`items[${j}] 要有 mark（一个字或符号）或 icon`); else max(q.mark, 4, `items[${j}].mark`); });
        break;
      }
      case 'anatomy':
        list('parts', 4, 8).forEach((q, j) => {
          need(q, ['name', 'text'], `parts[${j}].`); max(q?.name, 7, `parts[${j}].name`); max(q?.text, 20, `parts[${j}].text`);
          if (q?.draw) { if (!Array.isArray(q.draw) || !q.draw.length || !q.draw.every((k) => str(k?.d) && /^[MmLlHhVvCcSsQqTtAaZz\d\s.,-]+$/.test(k.d) && (k.fill === undefined || /^[A-E]$/.test(k.fill)))) err(`parts[${j}].draw 每项写 { "d": 路径, "fill": "A"–"E" }，画在 ±120 × ±52 里`); } else known(q?.shape, PARTS, `parts[${j}].shape`, '--figures');
        });
        break;
      case 'metro': {
        const s = list('stops', 3, 16), names = new Set(s.map((q) => q?.name)), l = list('lines', 1, 4);
        s.forEach((q, j) => { need(q, ['name'], `stops[${j}].`); max(q?.name, 8, `stops[${j}].name`); max(q?.text, 10, `stops[${j}].text`); if (!(Array.isArray(q?.at) && q.at.length === 2 && q.at.every(Number.isFinite))) err(`stops[${j}].at 写成 [列, 行]`); });
        if (names.size !== s.length) err('站名有重复');
        const used = new Set(), edges = new Set();
        l.forEach((q, j) => { need(q, ['name'], `lines[${j}].`); max(q?.name, 6, `lines[${j}].name`); if (!Array.isArray(q?.stops) || q.stops.length < 2) { err(`lines[${j}].stops 至少两站`); return; } q.stops.forEach((n, k) => { if (!names.has(n)) err(`lines[${j}] 的「${n}」不在 stops 里`); used.add(n); if (k) { const e = [q.stops[k - 1], n].sort().join('→'); if (edges.has(e)) err(`「${e}」这一段画了两次，两条线会盖在一起。中间加一站或挪开`); edges.add(e); } }); });
        for (const n of names) if (l.length && !used.has(n)) err(`「${n}」不在任何一条线上`);
        for (let a = 0; a < s.length; a++) for (let b = a + 1; b < s.length; b++) if (s[a]?.at && s[b]?.at && Math.hypot(s[a].at[0] - s[b].at[0], s[a].at[1] - s[b].at[1]) < 1) err(`「${s[a].name}」和「${s[b].name}」离得太近，至少隔 1 格`);
        break;
      }
      case 'calendar': {
        if (!Number.isInteger(c.year) || c.year < 1900 || c.year > 2200) { err('year 应为年份'); break; }
        if (c.month !== undefined) {
          if (!Number.isInteger(c.month) || c.month < 1 || c.month > 12) { err('month 应为 1–12'); break; }
          const n = new Date(Date.UTC(c.year, c.month, 0)).getUTCDate();
          if (!Array.isArray(c.days) || c.days.length !== n) err(`${c.month} 月有 ${n} 天，days 要写 ${n} 项（没有内容的那天写 ""）`); else c.days.forEach((s, j) => { if (typeof s !== 'string') err(`days[${j}] 应为文字`); else max(s, 8, `${j + 1} 日`); });
          if (c.hot && !(Array.isArray(c.hot) && c.hot.every((h) => Number.isInteger(h) && h >= 1 && h <= n))) err('hot 写要突出的日期数字');
        } else {
          list('off', 1, 24).forEach((h, j) => { need(h, ['name'], `off[${j}].`); max(h?.name, 5, `off[${j}].name`); if (!real(h?.from ?? '') || (h.to !== undefined && !real(h.to))) err(`off[${j}] 的日期写成 2027-01-31`); else if (h.to && h.to < h.from) err(`off[${j}] 的 to 早于 from`); else if (![h.from, h.to || h.from].some((s) => s.startsWith(String(c.year)))) err(`off[${j}] 不在 ${c.year} 年`); });
          for (const w of c.work || []) if (!real(w) || !w.startsWith(String(c.year))) err(`work「${w}」写成 ${c.year}-01-31`);
          max(c.offText, 14, 'offText'); max(c.workText, 14, 'workText');
          if (!str(c.note) && !str(c.source)) warn('没写依据。放假安排要写明出自哪份通知');
          warn('日期请对着原文逐条再看一遍，脚本不核对日期');
        }
        break;
      }
      case 'frontpage': {
        need(c, ['paper', 'date', 'title']); max(c.paper, 8, 'paper'); max(c.date, 14, 'date'); max(c.issue, 12, 'issue');
        list('stories', 2, 3).forEach((q, j) => { need(q, ['title', 'text'], `stories[${j}].`); max(q?.title, 14, `stories[${j}].title`); max(q?.text, c.stories.length === 2 ? 70 : 48, `stories[${j}].text`); });
        const a = c.art || {};
        if (a.kind === 'cards') list('art.cards', 3, 8).forEach((q, j) => { need(q, ['name'], `art.cards[${j}].`); if (!(q?.value > 0)) err(`art.cards[${j}].value 应为大于 0 的数字`); max(q?.name, 5, `art.cards[${j}].name`); });
        else if (a.kind === 'number') { if (!str(String(a.value ?? ''))) err('缺少 art.value'); max(String(a.value ?? ''), 8, 'art.value'); }
        else if (a.kind === 'image') { const f = pictureIn(dir, a.src); if (!f || !fs.existsSync(f)) err(`art.src 找不到：${a.src}（要用工作目录内的 png / jpg / webp）`); }
        else err('art.kind 应为 cards / number / image');
        max(a.caption, 34, 'art.caption');
        if (!str(c.source)) warn('没写 source。头版的消息要能查到出处');
        break;
      }
      case 'photo': {
        const f = pictureIn(dir, c.src), pt = (q) => Array.isArray(q) && q.length === 2 && q.every((v) => typeof v === 'number' && v >= 0 && v <= 100);
        if (!f) err('src 要写工作目录内的 png / jpg / webp'); else if (!fs.existsSync(f)) err(`src 找不到：${c.src}${str(c.prompt) ? '。已写 prompt，先用 --paint 生成底图' : '。放一张照片，或写 prompt 再用 --paint 生成'}`);
        list('keep', 1, 8, 'keep（不能挡的地方）').forEach((q, j) => {
          need(q, ['name'], `keep[${j}].`);
          if (q?.points !== undefined ? !(Array.isArray(q.points) && q.points.length >= 3 && q.points.every(pt)) : !(Array.isArray(q?.box) && q.box.length === 4 && q.box.every((v) => typeof v === 'number' && v >= 0 && v <= 100) && q.box[0] < q.box[2] && q.box[1] < q.box[3])) err(`keep[${j}] 写 points: [[x, y], …]（3 点以上）或 box: [左, 上, 右, 下]，都是占整张底图的百分比 0–100，用 --grid 看坐标`);
        });
        max(c.title, 12, 'title'); max(c.line, 22, 'line'); max(c.brand, 12, 'brand'); max(c.tag, 10, 'tag');
        if (c.number !== undefined) { if (!str(String(c.number?.value ?? ''))) err('缺少 number.value'); for (const [k, n] of [['value', 7], ['label', 6], ['pre', 2], ['unit', 4], ['after', 6]]) max(String(c.number?.[k] ?? ''), n, `number.${k}`); }
        if (c.facts !== undefined) list('facts', 0, 3).forEach((s, j) => { if (!str(s)) err(`facts[${j}] 应为文字`); max(s, 16, `facts[${j}]`); });
        if (c.lead !== undefined && !Object.hasOwn(LEADS, c.lead)) err(`lead 应为 ${Object.keys(LEADS).join(' / ')}`); else if (c.lead && !leadsOf(c).includes(c.lead)) err(`lead 是 ${c.lead}，但没写 ${c.lead}`);
        if (c.dir !== undefined && !['down', 'across'].includes(c.dir)) err('dir 应为 down 或 across'); else if (c.dir === 'down' && !canDown(c.title)) err('竖排的 title 要 2–7 个汉字，不带标点、数字和英文');
        if (c.face !== undefined && !['serif', 'sans'].includes(c.face)) err('face 应为 serif 或 sans');
        if (c.focus !== undefined && !pt(c.focus)) err('focus 写 [x, y]，0–100');
        if (c.field !== undefined && !/^#[0-9a-f]{6}$/i.test(c.field)) err('field 写 6 位颜色，例如 "#1037E8"');
        break;
      }
    }
    if (source && !errors.some((e) => e.startsWith(at))) {
      // Numbers typed as numbers count too; dates of a calendar and grid positions do not.
      const say = structuredClone(c); for (const k of ['excerpt', 'derived', 'type', 'palette', 'keep', 'focus', 'off', 'work', 'year', 'month', 'axis', 'stops', 'lines']) if (c.type !== 'dialogue' || k !== 'lines') delete say[k];
      const flat = []; (function walk(v, k) { if (typeof v === 'number') { if (k === 'value' || k === 'year') flat.push(String(v)); } else if (typeof v === 'string') { if (!['figure', 'shape', 'icon', 'src', 'd', 'kind', 'source', 'prompt', 'field'].includes(k)) flat.push(v); } else if (v && typeof v === 'object') for (const [q, w] of Object.entries(v)) walk(w, Array.isArray(v) ? k : q); })(say, '');
      if (c.type === 'metro') for (const s of c.stops) flat.push(s.name, s.text || '');
      const own = [].concat(c.derived || []).join(' ').replace(/[,，]/g, '');
      const miss = unsourcedNumbers({ t: flat }, source.text).map((n) => n.value).filter((n) => !own.includes(n.replace(/[,，]/g, '')));
      if (miss.length) warn(`原文没有这些数字：${miss.join('、')}。是算出来的就在 derived 写算式，否则改掉`);
    }
  });
  return { errors, warnings };
}
