// cards.json: a set of knowledge cards. Each card has a `type` — the shape of the knowledge, not a decoration — and
// the fields that shape cannot do without. Validation is per type, so a missing half (a comparison with one side, a
// myth without the correction) stops the render instead of leaving a hole on the card.
import { validatePublishTitles } from '../workdir.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { plain, vlen } from '../markup.mjs';
import { unsourcedNumbers, verbatimKey } from '../source-check.mjs';
import { checkOpener } from '../openers.mjs';
import { DOODLES } from './doodles.mjs';
import { bare, checkNotebook } from './notebook.mjs';

const str = (v) => typeof v === 'string' && !!v.trim();

/** What each type is for (zh) and its data fields. `keep`: readers come back to look this up or copy it. */
export const TYPES = {
  notes: { zh: '수업 노트', use: '像学生听课记下的一页：正文、荧光笔、几种颜色的批注、随手画的图', keep: true },
  concept: { zh: '개념', use: '一个陌生的词：是什么、像什么、别和什么弄混' },
  steps: { zh: '순서', use: '有先后的做法或机制；会重复的写 loop', keep: true },
  compare: { zh: '비교', use: '两样东西按同一组维度比，最后说怎么选' },
  checklist: { zh: '체크리스트', use: '照着做、照着查的条目，可分组', keep: true },
  table: { zh: '한눈표', use: '同类条目多，每条两三个属性', keep: true },
  tree: { zh: '고르기', use: '遇到什么情况就怎么办', keep: true },
  matrix: { zh: '네 칸', use: '两个变量切出四种情况，各自怎么办', keep: true },
  layers: { zh: '단계', use: '有排序依据的几层，从上到下' },
  timeline: { zh: '연표', use: '人物、事件、演变的先后和转折' },
  map: { zh: '전체 그림', use: '一个中心、几条分支，先看全貌', keep: true },
  formula: { zh: '공식', use: '几个因素相加、相乘得到一个结果', keep: true },
  myth: { zh: '오해', use: '很多人信、但不对的说法，配上正确的' },
  number: { zh: '숫자', use: '一个数字立住一个判断，可带柱状对比' },
  case: { zh: '사례', use: '谁、原来怎样、做了什么、结果如何、能学什么' },
  quote: { zh: '명언', use: '原文里一句值得单独记住的话' },
  template: { zh: '양식', use: '可以直接抄走的提示词、话术、文案', keep: true },
};
export const LOOKS = {
  pen: '手写笔记：签字笔写在笔记本上，荧光笔划重点，红笔批注',
  marker: '马克笔：白纸上的粗笔大字和彩色色块，像现场图解',
  chalk: '黑板：深色板面、粉笔字和粉笔线',
  print: '精排：印刷体，配色和字体取自长图的主题，和手机长图是一套',
};
export const PAPERS = ['dot', 'grid', 'line', 'plain', 'kraft', 'leaf'];
const RATIOS = { '3:4': 720, '4:5': 675, '1:1': 540, '9:16': 960 };
export const ratioHeight = (r) => RATIOS[r];
export const RATIO_NAMES = Object.keys(RATIOS);

const imageTypes = new Set(['.png', '.jpg', '.jpeg', '.webp']);
/** Local pictures only, inside the work folder. */
export function pictureFile(src, dir) {
  if (!str(src) || path.isAbsolute(src) || !imageTypes.has(path.extname(src).toLowerCase())) return null;
  const file = path.resolve(dir, src);
  if (!fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return null;
  const rel = path.relative(fs.realpathSync(dir), fs.realpathSync(file));
  return rel.startsWith('..') || path.isAbsolute(rel) ? null : file;
}

export function validateCards(d, { source, dir, ratio = '3:4', look } = {}) {
  const errors = [], warnings = [];
  if (!d || typeof d !== 'object' || Array.isArray(d)) return { errors: ['cards.json 应为对象'], warnings };
  const top = (m) => errors.push(m);
  if (d.version !== 3) top('version 应为 3（旧的 notes.json 是另一种格式，按 references/cards-schema.md 重写成 cards.json）');
  if (!str(d.title)) top('缺少 title（整组卡片的名字，印在每张卡的页眉）');
  if (!str(d.credit)) top('缺少 credit（来源署名，例如「据 Draven《…》整理」）');
  if (look && !LOOKS[look]) top(`没有外观 "${look}"，可用：${Object.keys(LOOKS).join('、')}`);
  if (d.paper !== undefined && !PAPERS.includes(d.paper)) top(`paper 应为 ${PAPERS.join(' / ')}`);
  if (d.cover !== false) {
    if (!d.cover || !str(d.cover.title)) top('缺少 cover.title；不要封面就写 "cover": false');
    else {
      if (!str(d.cover.subtitle)) top('缺少 cover.subtitle（一句话说清读者看完能得到什么）');
      if (d.cover.image && !pictureFile(d.cover.image.src, dir)) top(`cover.image 找不到：${d.cover.image.src}（要用工作目录内的 png / jpg / webp）`);
      for (const x of [].concat(d.cover.doodle || [])) if (!DOODLES[x]) top(`cover.doodle 没有「${x}」，可用：${Object.keys(DOODLES).join('、')}`);
      if (d.cover.opener) for (const m of checkOpener(d.cover.opener)) top(`cover.${m}`);
      if (d.cover.opener && look && look !== 'print') warnings.push('cover.opener 只用在精排外观（--look print）；手写外观仍用 doodle');
      if (d.cover.points && (!Array.isArray(d.cover.points) || !d.cover.points.every(str))) top('cover.points 应为文字数组');
    }
  }
  if (!str(d.recommendation)) top('缺少 recommendation（发帖时用的推荐文字）');
  if (d.tags !== undefined && (!Array.isArray(d.tags) || !d.tags.every(str))) top('tags 应为文字数组');
  { const t = validatePublishTitles(d); errors.push(...t.errors); warnings.push(...t.warnings); }
  if (!Array.isArray(d.cards) || !d.cards.length) { top('cards 至少要有一张'); return { errors, warnings }; }

  const article = source ? verbatimKey(source.text) : null;
  if (!source) warnings.push('同目录没有 article.md，摘录和数字没法和原文核对');

  d.cards.forEach((c, i) => {
    const at = `第 ${i + 1} 张${c && TYPES[c.type] ? `（${TYPES[c.type].zh}）` : ''}：`;
    const err = (m) => errors.push(at + m), warn = (m) => warnings.push(at + m);
    if (!TYPES[c?.type]) { err(`type 应为 ${Object.keys(TYPES).join(' / ')}`); return; }
    const need = (o, ks, where = '') => ks.forEach((k) => { if (!str(o?.[k])) err(`缺少 ${where}${k}`); });
    const list = (k, min, max, fields) => {
      const v = c[k];
      if (!Array.isArray(v) || v.length < min || v.length > max) { err(`${k} 要 ${min}–${max} 项`); return; }
      v.forEach((x, j) => { if (fields) need(x, fields, `${k}[${j}].`); else if (!str(x)) err(`${k}[${j}] 应为文字`); });
    };
    need(c, ['title']);
    if (str(c.title) && vlen(bare(c.title)) > 24) warn(`标题约 ${vlen(bare(c.title))} 字，超过 24 字在手机上会占三行`);
    if (source) {
      if (!str(c.excerpt)) err('缺少 excerpt（这张卡依据的原文连续片段，只用来核对，不印出来）');
      else if (!article.includes(verbatimKey(c.excerpt))) err('excerpt 在 article.md 里找不到');
    }
    switch (c.type) {
      case 'notes': if (look === 'print') err('课堂笔记只能手写：用 --look pen、marker 或 chalk'); checkNotebook(c, { err, warn, article, key: verbatimKey }); break;
      case 'concept': need(c, ['definition']); if (!str(c.analogy) && !str(c.example)) err('概念卡要有 analogy（打个比方）或 example（例子）'); break;
      case 'steps': list('steps', 2, 7, ['label']); if (c.loop !== undefined && !str(c.loop)) err('loop 写成文字：什么时候回到第一步'); break;
      case 'compare':
        for (const k of ['left', 'right']) need(c[k], ['label'], `${k}.`);
        if (Array.isArray(c.rows)) c.rows.forEach((r, j) => { if (!Array.isArray(r) || r.length !== 3 || !r.every(str)) err(`rows[${j}] 应为 [维度, 左, 右]`); });
        else for (const k of ['left', 'right']) if (!Array.isArray(c[k]?.items) || !c[k].items.length) err(`没有 rows 时，${k}.items 要有内容`);
        need(c, ['verdict']); break;
      case 'checklist': if (!Array.isArray(c.groups) || !c.groups.length || c.groups.length > 5) { err('groups 要 1–5 组'); break; } c.groups.forEach((g, j) => { if (!Array.isArray(g?.items) || !g.items.length || !g.items.every(str)) err(`groups[${j}].items 应为文字数组`); }); break;
      case 'table':
        if (!Array.isArray(c.head) || c.head.length < 2 || c.head.length > 4 || !c.head.every(str)) err('head 要 2–4 列');
        if (!Array.isArray(c.rows) || c.rows.length < 2 || c.rows.some((r) => !Array.isArray(r) || r.length !== c.head?.length || !r.every(str))) err('rows 至少 2 行，每行的格数和 head 一样'); break;
      case 'tree': need(c, ['question']); list('branches', 2, 6, ['if', 'then']); break;
      case 'matrix':
        for (const k of ['x', 'y']) if (!Array.isArray(c[k]) || c[k].length !== 2 || !c[k].every(str)) err(`${k} 应为 [低端, 高端]`);
        list('cells', 4, 4, ['label', 'text']);
        if (c.pick !== undefined && ![0, 1, 2, 3].includes(c.pick)) err('pick 应为 0–3（左上、右上、左下、右下）'); break;
      case 'layers': list('layers', 2, 6, ['label', 'text']); break;
      case 'timeline': list('events', 2, 8, ['when', 'text']); break;
      case 'map': need(c, ['center']); list('branches', 3, 8, ['label']); break;
      case 'formula': list('parts', 2, 4, ['label']); need(c, ['result']); break;
      case 'myth': list('pairs', 1, 5, ['wrong', 'right']); break;
      case 'number': need(c, ['value', 'label']); if (c.bars) { list('bars', 2, 7, ['label', 'show']); (c.bars || []).forEach((b, j) => { if (!(Number(b?.value) >= 0)) err(`bars[${j}].value 应为非负数字`); }); } break;
      case 'case': need(c, ['who', 'before', 'after', 'lesson']); list('did', 1, 5); break;
      case 'quote':
        need(c, ['text', 'by', 'why']);
        if (source && !str(c.original)) { if (str(c.text) && !article.includes(verbatimKey(c.text))) err('金句和原文对不上；译文请把原句写进 original'); }
        if (source && str(c.original) && !article.includes(verbatimKey(c.original))) err('original 在 article.md 里找不到');
        break;
      case 'template': need(c, ['text']); break;
    }
    if (c.details !== undefined && (!Array.isArray(c.details) || c.details.length > 2 || c.details.some((g) => !str(g?.heading) || !Array.isArray(g.items) || !g.items.length || !g.items.every(str)))) err('details 最多两组，每组要有 heading 和文字数组 items');
    if (c.margin !== undefined && !str(c.margin)) err('margin 应为文字（一句批注）');
    if (str(c.margin) && vlen(c.margin) > 44) warn(`批注约 ${vlen(c.margin)} 字：批注是旁边补的一句，44 字以内`);
    if (c.image && (!pictureFile(c.image.src, dir) || !str(c.image.alt))) err('image 要有 alt，src 是工作目录内的 png / jpg / webp');
    const doods = [c.doodle, ...['steps', 'branches', 'parts', 'cells', 'events', 'layers'].flatMap((k) => (Array.isArray(c[k]) ? c[k].map((x) => x?.doodle) : [])), c.left?.doodle, c.right?.doodle].filter(Boolean);
    for (const x of doods) if (!DOODLES[x]) err(`没有小图「${x}」，可用：${Object.keys(DOODLES).join('、')}`);
    if (source) {
      const lost = unsourcedNumbers({ ...c, excerpt: '', original: '', ...(c.type === 'notes' && Array.isArray(c.blocks) ? { blocks: c.blocks.map((b) => ({ ...b, original: '', lines: (b.lines || []).map((l) => l.text || ''), marks: (b.marks || []).map((m) => m.text), limit: b.limit?.text, rows: '', size: '' })) } : {}) }, source.text).map((x) => x.value);
      if (lost.length) warn(`这些数字在原文里没找到：${lost.join('、')}。核对一遍；是换算或相加得来的可以保留`);
    }
  });
  const n = d.cards.length + (d.cover === false ? 0 : 1);
  if (n > 20) errors.push(`一共 ${n} 张，超过 X 单帖和 Instagram 的 20 张上限：拆成两组`);
  else if (n > 18) warnings.push(`一共 ${n} 张，超过小红书单篇 18 张的上限`);
  if (d.cards.length >= 3 && !d.cards.some((c) => TYPES[c?.type]?.keep)) warnings.push(`整组没有一张能反复查、直接用的卡。读者收藏多半是为了以后用：看看内容里有没有能做成${Object.values(TYPES).filter((t) => t.keep).map((t) => t.zh).join('、')}的部分；确实没有就保持现状`);
  if (d.cards.length >= 5 && !d.cards.some((c) => c?.type === 'notes') && new Set(d.cards.map((c) => c?.type)).size <= 2) warnings.push('五张以上只用了一两种卡型：按每张要讲的关系重新选一遍');
  return { errors, warnings };
}
