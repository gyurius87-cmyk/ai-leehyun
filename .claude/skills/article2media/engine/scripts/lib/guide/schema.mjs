// guide.json: an illustrated manual (图解手册) — a numbered set of tall pages, one topic each, built from blocks.
// The skeleton is fixed (number, title, intro, the recurring parts of the method, a flow, blocks, footnotes);
// what the blocks say comes from the article.
import { validatePublishTitles } from '../workdir.mjs';
import { vlen } from '../markup.mjs';
import { unsourcedNumbers, verbatimKey } from '../source-check.mjs';
import { ICONS } from './icons.mjs';
import { checkOpener } from '../openers.mjs';

export const PAGE = { w: 940, h: 4096 }; // X keeps a long side of 4096 px, so the file arrives as it was made
/** The looks of a manual. Each one is a skeleton of its own, not a recolour. */
export const LOOKS = {
  poster: '大字报：钴蓝底黄色主角，粗黑分割线，巨大的步骤数字；观点、规则、避坑',
  atlas: '图鉴：墨绿与赭黄，小标题退到左侧页边，双线图框；讲清一个东西由什么组成',
  blueprint: '蓝图：深蓝方格纸、白线、橙色标注，图签式页脚；工具、代码、架构',
  blocks: '色块：每一节一整条色带，黑色粗描边；清单、速查、给新手的教程',
  mono: '白册：纯白纸、荧光笔标题、只用黑白和一种黄；提示词、写作、学习方法',
  classic: '原版：米白底、宋体、红色编号（旧稿缺省）',
};
const COLORS = ['ink', 'green', 'purple', 'blue', 'gold', 'red'];
/** Block kind → [default heading, what it is for]. */
export const BLOCKS = {
  flow: ['', '流程图：入口 → 框里几行节点 → 出口。每页一张'],
  roles: ['各管什么', '左边一张名片，右边一句说明，2–5 项'],
  steps: ['怎么做', '编号步骤，2–7 步'],
  fit: ['什么时候用 · 什么时候别用', 'yes / no 各 2–5 条'],
  uses: ['适合拿来做', '小格子，2–8 个 {t, s}'],
  tradeoff: ['', '一句好处 plus，一句代价 minus'],
  facts: ['', '2–4 个 {k, v}：一眼要看到的数字或结论'],
  table: ['对照着看', 'head 2–4 列，rows 2–8 行'],
  bars: ['数字对比', '2–6 条 {label, value, show, pick?}'],
  rule: ['记住这条', '一句规则'],
  copy: ['直接复制', '能抄走的提示词、句式、模板；照抄原文时写 "verbatim": true'],
};
const str = (v) => typeof v === 'string' && !!v.trim();
export const kindOf = (b) => Object.keys(BLOCKS).filter((k) => b?.[k] !== undefined);
export const nodesOf = (row) => (Array.isArray(row) ? row : row?.nodes || []);

export function validateGuide(d, { source } = {}) {
  const errors = [], warnings = [];
  if (!d || typeof d !== 'object' || Array.isArray(d)) return { errors: ['guide.json 应为对象'], warnings };
  const need = (o, ks, at, err) => ks.forEach((k) => { if (!str(o?.[k])) err(`${at}缺少 ${k}`); });
  const top = (m) => errors.push(m);
  if (d.version !== 1) top('version 应为 1');
  need(d, ['title', 'tagline', 'series', 'credit', 'recommendation'], '', top);
  if (d.tags !== undefined && (!Array.isArray(d.tags) || !d.tags.every(str))) top('tags 应为文字数组');
  if (d.notes !== undefined && (!Array.isArray(d.notes) || d.notes.length > 5 || !d.notes.every(str))) top('notes（页脚小注）应为最多 5 条文字');
  { const t = validatePublishTitles(d); errors.push(...t.errors); warnings.push(...t.warnings); }
  if (d.look !== undefined && !LOOKS[d.look]) top(`look 应为 ${Object.keys(LOOKS).join(' / ')}`);
  const plain = (d.look || 'classic') === 'classic';
  if (d.look === undefined) warnings.push('没有写 look，按原版样式出图。新手册先按 references/guide-schema.md 第 2 节选一套样式');
  const look = (o, at, err) => {
    if (o?.icon !== undefined && !ICONS[o.icon]) err(`${at}没有图标「${o.icon}」（guide.mjs --icons 能看全部）`);
    if (o?.color !== undefined && !COLORS.includes(o.color)) err(`${at}color 应为 ${COLORS.join(' / ')}`);
  };
  const cast = d.cast || [];
  if (!Array.isArray(cast) || (cast.length && (cast.length < 3 || cast.length > 6))) top('cast 要 3–6 项（贯穿全套的几个部件），不需要就不写');
  else {
    cast.forEach((c, i) => { need(c, ['id', 'name'], `cast[${i}] `, top); look(c, `cast[${i}] `, top); });
    if (new Set(cast.map((c) => c?.id)).size !== cast.length) top('cast 的 id 不能重复');
  }
  if (!Array.isArray(d.pages) || !d.pages.length) { top('pages 至少要有一张'); return { errors, warnings }; }
  if (d.pages.length > 20) top(`一共 ${d.pages.length} 张，超过 X 单帖 20 张的上限`);

  const article = source ? verbatimKey(source.text) : null;
  if (!source) warnings.push('同目录没有 article.md，摘录和数字没法和原文核对');
  d.pages.forEach((p, i) => {
    const at = `第 ${i + 1} 张：`, err = (m) => errors.push(at + m), warn = (m) => warnings.push(at + m);
    need(p, ['title', 'lead', 'intro'], '', err);
    if (str(p?.title) && vlen(p.title) > 12) warn(`标题约 ${vlen(p.title)} 字，超过 12 字会换行`);
    if (p?.opener !== undefined) for (const m of checkOpener(p.opener)) err(m);
    if (p?.opener && plain) warn('原版样式没有开场，opener 不会画出来：换一套 look');
    if (!plain && !p?.opener) warn('没有写 opener，用缺省的开场。按这一张的内容选一种（guide.mjs --openers）');
    if (source) {
      if (!str(p?.excerpt)) err('缺少 excerpt（这一张依据的原文连续片段，只用来核对，不印出来）');
      else if (!article.includes(verbatimKey(p.excerpt))) err('excerpt 在 article.md 里找不到');
    }
    if (!Array.isArray(p?.points) || p.points.length < 2 || p.points.length > 4) err('points（编号旁边的要点条）要 2–4 条');
    else p.points.forEach((x, j) => { need(x, ['t'], `points[${j}] `, err); look(x, `points[${j}] `, err); if (vlen(x?.t || '') > 20) warn(`points[${j}] 超过 20 字，一行放不下`); });
    for (const id of p?.focus || []) if (!cast.some((c) => c?.id === id)) err(`focus 里的「${id}」不在 cast 里`);
    if (!Array.isArray(p?.blocks) || !p.blocks.length) { err('blocks 是空的'); return; }
    p.blocks.forEach((b, j) => {
      const w = `blocks[${j}]`, kinds = kindOf(b);
      if (kinds.length !== 1) { err(`${w} 要正好有一种内容：${Object.keys(BLOCKS).join(' / ')}`); return; }
      const k = kinds[0], v = b[k];
      const list = (a, min, max, name, keys) => {
        if (!Array.isArray(a) || a.length < min || a.length > max) { err(`${w}.${name} 要 ${min}–${max} 项`); return; }
        a.forEach((x, n) => { if (keys) { need(x, keys, `${w}.${name}[${n}] `, err); look(x, `${w}.${name}[${n}] `, err); } else if (!str(x)) err(`${w}.${name}[${n}] 应为文字`); });
      };
      if (k === 'flow') {
        for (const s of ['in', 'out']) if (v?.[s]) { need(v[s], ['t'], `${w}.flow.${s} `, err); look(v[s], `${w}.flow.${s} `, err); }
        need(v, ['frame'], `${w}.flow `, err);
        if (!Array.isArray(v?.rows) || v.rows.length < 2 || v.rows.length > 5) { err(`${w}.flow.rows 要 2–5 行`); return; }
        v.rows.forEach((r, n) => {
          if (str(r?.code)) return;
          const ns = nodesOf(r);
          if (ns.length < 1 || ns.length > 4) { err(`${w}.flow.rows[${n}] 要 1–4 个节点，或 {"code": "…"}`); return; }
          ns.forEach((x, m) => { need(x, ['t'], `${w}.flow.rows[${n}][${m}] `, err); look(x, `${w}.flow.rows[${n}][${m}] `, err); });
          if (r.edges && r.edges.length !== ns.length) err(`${w}.flow.rows[${n}].edges 的个数要和节点一样`);
        });
      } else if (k === 'roles') list(v, 2, 5, k, ['t', 'text']);
      else if (k === 'steps') list(v, 2, 7, k);
      else if (k === 'fit') { list(v?.yes, 2, 5, 'fit.yes'); list(v?.no, 2, 5, 'fit.no'); } else if (k === 'uses') list(v, 2, 8, k, ['t']);
      else if (k === 'tradeoff') need(v, ['plus', 'minus'], `${w}.tradeoff `, err);
      else if (k === 'facts') list(v, 2, 4, k, ['k', 'v']);
      else if (k === 'table') {
        if (!Array.isArray(v?.head) || v.head.length < 2 || v.head.length > 4 || !v.head.every(str)) err(`${w}.table.head 要 2–4 列`);
        else if (!Array.isArray(v.rows) || v.rows.length < 2 || v.rows.length > 8 || v.rows.some((r) => !Array.isArray(r) || r.length !== v.head.length || !r.every(str))) err(`${w}.table.rows 要 2–8 行，每行的格数和 head 一样`);
      } else if (k === 'bars') { list(v, 2, 6, k, ['label', 'show']); if (Array.isArray(v)) v.forEach((x, n) => { if (!(Number(x?.value) >= 0)) err(`${w}.bars[${n}].value 应为非负数字`); }); } else if (k === 'rule' && !str(v)) err(`${w}.rule 应为文字`);
      else if (k === 'copy') {
        const ps = [].concat(v);
        if (!ps.length || !ps.every(str)) err(`${w}.copy 应为文字或文字数组`);
        else if (b.verbatim && source) for (const t of ps) if (!article.includes(verbatimKey(t))) err(`${w}.copy 写了 verbatim，但原文里找不到「${t.slice(0, 14)}…」`);
      }
    });
    const kinds = p.blocks.flatMap(kindOf);
    if (kinds.filter((k) => k === 'flow').length > 1) err('一张只放一个流程图');
    if (!kinds.some((k) => ['steps', 'copy', 'table'].includes(k))) warn('没有能照着做的内容：加 steps、table 或 copy');
    if (source) {
      const lost = unsourcedNumbers({ ...p, excerpt: '', blocks: p.blocks.map((b) => (b.bars ? { ...b, bars: b.bars.map((x) => ({ label: x.label, show: x.show })) } : b)) }, source.text).map((x) => x.value);
      if (lost.length) warn(`这些数字在原文里没找到：${lost.join('、')}。核对一遍；是换算或相加得来的可以保留`);
    }
  });
  const shapes = d.pages.map((p) => (p?.blocks || []).flatMap(kindOf).join());
  if (d.pages.length >= 4 && new Set(shapes).size === 1) warnings.push('每一张的积木完全一样：按内容增减，有数据的放 bars，要对照的放 table');
  const kinds = d.pages.map((p) => p?.opener?.kind).filter(Boolean);
  for (let i = 1; i < kinds.length; i++) if (kinds.length === d.pages.length && kinds[i] === kinds[i - 1]) warnings.push(`第 ${i} 张和第 ${i + 1} 张的开场都是 ${kinds[i]}：滑过去像同一张，换一种`);
  return { errors, warnings };
}
