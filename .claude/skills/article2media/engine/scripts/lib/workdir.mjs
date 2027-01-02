// What a work directory (article2media-out/<slug>/) holds, read back from disk: the outputs that were rendered
// (form, theme, ratio, files, QA errors), the titles and captions that go with them, the publish.json record of
// where they were posted, and the publish.md checklist. Shared by stats.mjs and batch.mjs; nothing here renders.
import fs from 'node:fs';
import path from 'node:path';
import { groupPosts, parseStripName, X_STRIP } from './x-strips.mjs';
import { readClean, splitFrontMatter } from './text.mjs';

export const PLATFORMS = { xhs: '小红书', wechat: '公众号', x: 'X', douyin: '抖音', channels: '视频号', weibo: '微博', other: '其他' };
const PLATFORM_ALIASES = {
  小红书: 'xhs', xiaohongshu: 'xhs', red: 'xhs', rednote: 'xhs', 公众号: 'wechat', 微信: 'wechat', gzh: 'wechat', mp: 'wechat', weixin: 'wechat',
  twitter: 'x', 推特: 'x', 抖音: 'douyin', tiktok: 'douyin', 视频号: 'channels', 微博: 'weibo', 其他: 'other',
};
export const platformId = (v) => {
  const k = String(v || '').trim().toLowerCase();
  return PLATFORMS[k] ? k : PLATFORM_ALIASES[k] || null;
};

// Metric keys are neutral; every platform has its own word for them.
export const METRICS = [
  { key: 'views', zh: '阅读/曝光' },
  { key: 'likes', zh: '点赞' },
  { key: 'saves', zh: '收藏' },
  { key: 'comments', zh: '评论' },
  { key: 'shares', zh: '转发' },
  { key: 'follows', zh: '涨粉' },
];
export const FORMS = {
  'knowledge-cards': '知识卡片', long: '手机长图', 'long-x-split': 'X 分屏版', 'long-x': 'X 文字版', guide: '图解手册', posters: '图文海报',
  // Made before 3.0. Kept so that old folders and publish.json records still read correctly.
  cards: '总结卡片', notes: '手写图解笔记', 'long-x-full': 'X 完整版', 'cards-original': '原文卡片', 'long-original': '原文长图',
  wechat: '公众号排版', video: '口播视频', whiteboard: '白板', comic: '漫画',
};
// Which forms a platform usually takes, most likely first (used to guess what a post was).
const CARD_FORMS = ['knowledge-cards', 'notes', 'cards', 'cards-original'];
const OWN_TEXT = ['knowledge-cards', 'guide', 'posters']; // drafts that carry their own caption and titles
const STRIP_FORMS = ['long-x-split', 'long-x', 'long-x-full'];
const PLATFORM_FORMS = {
  xhs: [...CARD_FORMS, 'posters'],
  wechat: ['long', 'guide', ...CARD_FORMS, 'posters'],
  x: [...STRIP_FORMS, 'guide', ...CARD_FORMS, 'posters', 'long', 'long-original'],
  douyin: [...CARD_FORMS, 'posters'],
  channels: [...CARD_FORMS, 'posters'],
  weibo: ['long', 'guide', ...CARD_FORMS, 'posters', 'long-original'],
  other: Object.keys(FORMS),
};
export const LIMITS = { xhsTitle: 20, xhsBody: 1000, xhsImages: 18, wechatTitle: 64, xImages: 20 };

export const readJson = (f) => { try { return JSON.parse(readClean(f)); } catch { return null; } };
export const readText = (f) => { try { return readClean(f); } catch { return ''; } };
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s)) && !Number.isNaN(new Date(s).getTime());
/** Length the way 小红书 counts a title: every code point is one, letters and spaces included. */
const cpLen = (t) => [...String(t ?? '')].length;
/** Inline marks and forced line breaks removed: "一个人\n指挥**AI 剧组**" → "一个人指挥AI 剧组". */
const plainTitle = (t) => String(t ?? '').replace(/\*\*|==|__/g, '').replace(/\s*\n\s*/g, (m, i, s) => (/[A-Za-z0-9]/.test(s[i - 1] || '') || /[A-Za-z0-9]/.test(s[i + m.length] || '') ? ' ' : '')).trim();

/** Front matter of an article file as a flat object (values are JSON strings as fetch.mjs writes them, or bare). */
const frontMatter = (file) => splitFrontMatter(readText(file)).meta;

// ---------- outputs ----------

const numbered = (files, stem) => files.filter((f) => new RegExp(`^${stem}-\\d+\\.(png|jpe?g)$`).test(f)).sort();

function classify(dir, name) {
  let files;
  try { files = fs.readdirSync(dir); } catch { return null; }
  const qaFile = files.includes('qa.json') ? 'qa.json' : files.includes('review.json') ? 'review.json' : null;
  const qa = qaFile ? readJson(path.join(dir, qaFile)) : null;
  const first = Array.isArray(qa) ? qa[0] : qa;
  const guide = first?.form === 'guide', posters = first?.form === 'posters', knowledge = first?.form === 'knowledge-cards' || guide || posters; // their qa.json lists plain warnings and is written only when nothing failed
  const issues = (Array.isArray(qa) ? qa.flatMap((x) => x?.issues || []) : qa?.issues) || [];
  const cards = numbered(files, 'card');
  const pages = numbered(files, 'page');
  const fulls = files.filter((f) => /^full(-\d+)?\.png$/.test(f)).sort();
  // X strips: x-<page>-<k>.png, in upload order. x.html is the text version; the rest are phone pages cut up.
  const strips = files.filter((f) => parseStripName(f)).sort((a, b) => { const x = parseStripName(a), y = parseStripName(b); return x.page - y.page || x.k - y.k; });
  const base = path.basename(name);
  const ratio = base.match(/(?:^|-)(\d+)x(\d+)(?:-|$)/);
  const o = {
    name, path: dir, form: null, theme: first?.theme || first?.look || null, ratio: ratio ? `${ratio[1]}:${ratio[2]}` : null, files: [], cover: null,
    qa: qaFile ? (qa ? qaFile : 'unreadable') : null,
    errors: issues.filter((x) => x.level === 'error').length,
    warnings: knowledge ? first.warnings.length : issues.filter((x) => x.level !== 'error').length,
    mtime: fs.statSync(dir).mtimeMs,
  };
  const prefix = (re) => base.replace(re, '') || null;
  if (strips.length) Object.assign(o, { form: files.includes('x.html') ? 'long-x' : /-x-split$/.test(base) ? 'long-x-split' : 'long-x-full', theme: o.theme || prefix(/-x(-full|-split)?$/), files: strips, cover: strips[0] });
  else if (posters) { const f = numbered(files, 'poster'); Object.assign(o, { form: 'posters', ratio: '3:4', files: f, cover: f[0] || null }); }
  else if (cards.length) {
    const original = (qa && !Array.isArray(qa) && 'verify' in qa) || files.includes('ledger.json');
    Object.assign(o, { form: knowledge ? 'knowledge-cards' : original ? 'cards-original' : o.theme === 'notes' ? 'notes' : 'cards', theme: original ? prefix(/-?full.*$/) : o.theme || prefix(/-\d+x\d+.*$/), files: cards, cover: cards[0] });
  } else if (guide) Object.assign(o, { form: 'guide', files: pages, cover: pages[0] || null });
  else if (pages.length) Object.assign(o, { form: 'long', theme: o.theme || base, files: pages, cover: pages[0] });
  else if (fulls.length) Object.assign(o, { form: 'long-original', theme: prefix(/-?full$/), files: fulls, cover: fulls[0] });
  else return null;
  if (qaFile && !qa) o.errors = 1; // an unreadable QA file is not a pass
  o.count = o.files.length;
  return o;
}

/** Every rendered output under a work directory, newest first. */
export function scanOutputs(dir) {
  let subs;
  try { subs = fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith('.')); } catch { return []; }
  return subs.map((d) => classify(path.join(dir, d.name), d.name)).filter(Boolean).sort((a, b) => b.mtime - a.mtime);
}

export const contentTheme = (content, form) => {
  const t = content?.theme;
  if (!t) return null;
  if (typeof t === 'string') return t;
  return (form === 'long' || STRIP_FORMS.includes(form) ? t.long : form === 'cards' ? t.cards : null) || null;
};

/**
 * The output a post on `platform` most likely used. Explicit form / theme / ratio narrow it; among equals the
 * theme written in content.json wins, then the newest. Returns { output, others } — others are same-form alternates.
 */
export function pickOutput(outputs, { platform = 'other', form, theme, ratio, content } = {}) {
  const forms = form ? [form] : PLATFORM_FORMS[platform] || PLATFORM_FORMS.other;
  for (const f of forms) {
    let pool = outputs.filter((o) => o.form === f && (!theme || o.theme === theme) && (!ratio || o.ratio === ratio));
    if (!pool.length) continue;
    if (platform === 'xhs' && !ratio && pool.some((o) => o.ratio === '3:4')) pool = pool.filter((o) => o.ratio === '3:4');
    const want = contentTheme(content, f);
    const output = pool.find((o) => o.theme === want) || pool[0];
    return { output, others: pool.filter((o) => o !== output) };
  }
  return { output: null, others: [] };
}

// ---------- titles, captions ----------

// No `m` flag: `$` must mean the end of the text, or a section would stop at its first line.
const mdSection = (text, heading) => text.match(new RegExp(`(?:^|\\n)#{1,2} ${heading}[^\\n]*\\n+([\\s\\S]*?)(?=\\n#{1,2} |\\n---\\n|$)`))?.[1]?.trim() || '';

/** 小红书 post text: content.json's xhs field when written, otherwise what the renderer put in caption.md. */
function xhsPost(content, output) {
  const cap = output ? readText(path.join(output.path, 'caption.md')) : '';
  const lines = mdSection(cap, '正文').split('\n');
  const tagLine = lines.findLast?.((l) => /^#\S+(\s+#\S+)*$/.test(l.trim())) || '';
  const capBody = lines.filter((l) => l !== tagLine).join('\n').trim();
  const x = ['notes', ...OWN_TEXT].includes(output?.form) ? {} : content?.xhs || {}; // those carry their own text
  const tags = x.tags?.length ? x.tags.map((t) => '#' + String(t).replace(/^#/, '').replace(/\s+/g, '')) : tagLine.trim().split(/\s+/).filter(Boolean);
  return { title: x.title || mdSection(cap, '标题').split('\n')[0] || '', body: x.caption?.trim() || capBody, tags, auto: !OWN_TEXT.includes(output?.form) && !x.caption };
}

/** The title a post on this platform went out with, as far as the files tell. */
export function titleFor(dir, content, platform, output) {
  const article = frontMatter(path.join(dir, 'article.md')).title || '';
  if (platform === 'xhs' || OWN_TEXT.includes(output?.form)) return xhsPost(content, output).title || plainTitle(content?.title) || article;
  return plainTitle(content?.title) || article;
}

/**
 * publish.titles: alternates per platform, written by the model in content.json. Returns { errors, warnings }.
 * (The same rule belongs in lib/validate.mjs; it is checked here so the checklist never depends on a render.)
 */
export function validatePublishTitles(content) {
  const errors = [], warnings = [];
  const p = content?.publish;
  if (p === undefined) return { errors, warnings };
  if (!p || typeof p !== 'object' || Array.isArray(p)) return { errors: ['publish 必须是对象，例如 {"titles": {"xhs": ["…", "…", "…"]}}'], warnings };
  const t = p.titles;
  if (t === undefined) return { errors, warnings };
  if (!t || typeof t !== 'object' || Array.isArray(t)) return { errors: ['publish.titles 必须是对象：{"xhs": ["…"], "wechat": ["…"], "x": ["…"]}'], warnings };
  for (const [k, list] of Object.entries(t)) {
    const where = `publish.titles.${k}`;
    if (!PLATFORMS[k] || k === 'other') { warnings.push(`${where}：未知平台，可用 ${Object.keys(PLATFORMS).filter((x) => x !== 'other').join(' / ')}`); continue; }
    if (!Array.isArray(list) || !list.length || list.some((s) => typeof s !== 'string' || !s.trim())) { errors.push(`${where} 必须是非空字符串数组`); continue; }
    if (list.length > 5) warnings.push(`${where}：${list.length} 个候选太多，留 3 个最不一样的`);
    if (new Set(list.map((s) => s.trim())).size !== list.length) errors.push(`${where} 里有重复的标题`);
    list.forEach((s, i) => {
      if (/\n/.test(s)) errors.push(`${where}[${i}] 不能换行`);
      if (k === 'xhs' && cpLen(s) > LIMITS.xhsTitle) errors.push(`${where}[${i}]：小红书标题最多 ${LIMITS.xhsTitle} 个字符（字母、空格也算），当前 ${cpLen(s)} 个：「${s}」`);
      if (k === 'wechat' && s.length > LIMITS.wechatTitle) errors.push(`${where}[${i}]：公众号标题最多 ${LIMITS.wechatTitle} 字，当前 ${s.length} 字`);
    });
    const current = k === 'xhs' ? content.xhs?.title : k === 'wechat' ? content.wechat?.title : null;
    if (current && list.some((s) => s.trim() === String(current).trim())) warnings.push(`${where} 里有一个和 ${k}.title 相同：候选是另外的写法，不用重复`);
  }
  return { errors, warnings };
}

// ---------- publish.json ----------

export const publishFile = (dir) => path.join(dir, 'publish.json');
/** publish.json or an empty record; throws on a file that exists but cannot be used (never silently overwrite it). */
export function readPublish(dir) {
  const f = publishFile(dir);
  if (!fs.existsSync(f)) return { version: 1, posts: [] };
  const j = readJson(f);
  if (!j || !Array.isArray(j.posts)) throw new Error(`${f} 不是合法的发布记录（需要 {"version": 1, "posts": [...]}）：先修好或挪走它`);
  return j;
}
export function writePublish(dir, rec) {
  fs.writeFileSync(publishFile(dir), JSON.stringify(rec, null, 2) + '\n');
}
/** Newest snapshot of a post (by date; ties keep file order). */
export const latestSnapshot = (post) => [...(post.snapshots || [])].sort((a, b) => String(a.date).localeCompare(String(b.date))).at(-1) || null;

// ---------- publish.md ----------

/** Width and height of a PNG or JPEG file, or null. */
function imageSize(file) {
  let b;
  try { b = fs.readFileSync(file); } catch { return null; }
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  if (b[0] === 0xff && b[1] === 0xd8) {
    for (let i = 2; i + 9 < b.length; ) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  return null;
}
/** X strip files → [{ page, n }] for groupPosts. */
const stripsByPage = (files) => {
  const out = [];
  for (const f of files) {
    const s = parseStripName(f);
    if (!s) continue;
    if (out.at(-1)?.page === s.page) out.at(-1).n++;
    else out.push({ page: s.page, n: 1 });
  }
  return out;
};
const stripUploads = (o, posts) => {
  let i = 0;
  return [
    `### 上传顺序（X 每帖最多 ${LIMITS.xImages} 张；超过时第 1 帖是主帖，之后每帖回复上一帖，接成线程）`, '', `目录：${o.path}`, '',
    ...posts.map((p, n) => `${n + 1}. ${n ? '回复' : '主帖'}：${p.map(() => o.files[i++]).join('、')}`), '',
  ];
};

/**
 * Build the publish checklist of one work directory. Pure: returns { md, checks, platforms } and writes nothing.
 * checks: [{ platform, level: 'ok' | 'warn' | 'error', text }]. `schedule` is the user's own plan ({ xhs: '周二 20:00' }).
 */
export function buildPublishKit(dir, { schedule = {}, statsCmd = 'stats.mjs' } = {}) {
  const content = readJson(path.join(dir, 'content.json'));
  const fm = frontMatter(path.join(dir, 'article.md'));
  const outputs = scanOutputs(dir);
  const draft = readJson(path.join(dir, 'cards.json'));
  const manual = readJson(path.join(dir, 'guide.json'));
  const posters = readJson(path.join(dir, 'posters.json'));
  const titles = { ...content?.publish?.titles, ...draft?.publish?.titles, ...(outputs.some((o) => o.form === 'guide') && !draft ? manual?.publish?.titles : {}) };
  const checks = [];
  const out = [];
  const platforms = [];
  const mark = { ok: '✓', warn: '⚠', error: '✗' };
  const section = (platform, heading, output, others, build) => {
    if (!platforms.includes(platform)) platforms.push(platform);
    const mine = [];
    const add = (level, text) => { mine.push({ platform, level, text }); };
    const limit = (label, n, max, unit = '字') => add(n <= max ? 'ok' : 'error', `${label} ${n} / ${max} ${unit}${n <= max ? '' : `：超出 ${n - max} ${unit}`}`);
    const body = build({ add, limit });
    if (output.qa === null) add('warn', '没有找到检查结果（qa.json），重新渲染一次确认');
    else add(output.errors ? 'error' : 'ok', `版面检查 ${output.errors} 个错误${output.warnings ? `，${output.warnings} 个提示` : ''}${output.errors ? `：先修完 ${path.join(output.path, output.qa)} 里的错误再发` : ''}`);
    checks.push(...mine);
    out.push(`## ${heading}`, '');
    if (schedule[platform]) out.push(`计划发布时间（你在批次里设定的）：${schedule[platform]}`, '');
    out.push('### 检查', '', ...mine.map((c) => `- ${mark[c.level]} ${c.text}`), '', ...body);
    if (others.length) out.push('### 备选版本', '', ...others.map((o) => `- ${o.name}（${o.count} 个文件）：${o.path}`), '');
    out.push('### 发布后', '', '把链接和数据告诉我，或自己记一笔：', '', '```bash', `node ${statsCmd} add "${dir}" --platform ${platform} --url <帖子链接> --views <阅读> --likes <点赞> --saves <收藏> --comments <评论> --shares <转发> --follows <涨粉>`, '```', '');
  };
  const candidates = (platform, current, len, max, own = titles[platform]) => {
    const list = [...new Set([current, ...(own || [])].map((s) => String(s || '').trim()).filter(Boolean))];
    return list.map((s, i) => `${i + 1}. ${s}（${len(s)}${max ? ` / ${max}` : ''} 字${max ? (len(s) <= max ? ' ✓' : ' ✗') : ''}）${s === String(current || '').trim() ? '〔当前〕' : ''}`);
  };
  const uploads = (o) => [
    '### 上传顺序', '', `目录：${o.path}`, '',
    ...(o.count > 6 ? [`1–${o.count}. ${o.files[0]} … ${o.files.at(-1)}（按文件名顺序）`] : o.files.map((f, i) => `${i + 1}. ${f}`)),
    '', ...(o.cover ? [`封面：${path.join(o.path, o.cover)}`, ''] : []),
  ];
  const noAlternates = (platform, add, own = titles[platform], file = 'cards.json 或 content.json') => { if (!(own || []).length) add('warn', `没有备选标题：在 ${file} 写 publish.titles.${platform}（3 个不同角度的写法）`); };

  // 小红书: fixed-ratio cards, and posters as a post of their own.
  let pick;
  for (const [forms, noun, file, own] of [[CARD_FORMS, '卡片', 'cards.json', titles.xhs], [['posters'], '海报', 'posters.json', posters?.publish?.titles?.xhs]]) {
    pick = pickOutput(outputs.filter((o) => forms.includes(o.form)), { platform: 'xhs', content });
    if (!pick.output) continue;
    const o = pick.output;
    const post = xhsPost(content, o);
    section('xhs', `小红书（${o.name}，${o.count} 张 ${o.ratio || ''} ${noun}）`, o, pick.others, ({ add, limit }) => {
      if (post.title) limit('标题', cpLen(post.title), LIMITS.xhsTitle, '字符'); else add('error', `没有标题：在 ${file} 写 title`);
      const withTags = cpLen(post.body) + (post.tags.length ? cpLen(post.tags.join(' ')) + 2 : 0);
      limit('正文', cpLen(post.body), LIMITS.xhsBody);
      if (cpLen(post.body) <= LIMITS.xhsBody && withTags > LIMITS.xhsBody) add('warn', `正文加上标签共 ${withTags} 字，超过 ${LIMITS.xhsBody}：标签也占正文字数，删几个标签或缩短正文`);
      limit('图片', o.count, LIMITS.xhsImages, '张');
      if (post.auto) add('warn', '正文是自动摘要：在 content.json 的 xhs.caption 里写一版');
      noAlternates('xhs', add, own, file === 'posters.json' ? file : undefined);
      return [
        '### 标题候选', '', ...candidates('xhs', post.title, cpLen, LIMITS.xhsTitle, own || []), '',
        '### 正文', '', '```text', post.body, '```', '',
        '### 标签', '', post.tags.join(' ') || '（没有标签）', '',
        ...uploads(o),
      ];
    });
  }

  // X: strips and knowledge cards are two ways to post there; each gets its own section. A tall long image is offered
  // only when nothing else was made, flagged when it is over X's 4096 px cap.
  const cardsX = pickOutput(outputs, { platform: 'x', form: 'knowledge-cards', content }), postersX = pickOutput(outputs, { platform: 'x', form: 'posters', content });
  for (const [pickX, noun, own, file] of [[cardsX, '知识卡片', titles.x], [postersX, '图文海报', posters?.publish?.titles?.x, 'posters.json']]) {
    const o = pickX.output;
    if (!o) continue;
    section('x', `X（${o.name}，${o.count} 张${noun}）`, o, pickX.others, ({ add }) => {
      add(o.count <= LIMITS.xImages ? 'ok' : 'error', `图片 ${o.count} / ${LIMITS.xImages} 张`);
      noAlternates('x', add, own, file);
      const post = xhsPost(content, o);
      return ['### 帖子文案候选', '', ...candidates('x', post.title, cpLen, 0, own || []), '', '### 推荐文字', '', '```text', post.body, '```', '', ...(fm.url ? ['原文链接（引用或放在回复里）：' + fm.url, ''] : []), ...uploads(o)];
    });
  }
  const guideX = pickOutput(outputs, { platform: 'x', form: 'guide', content });
  if (guideX.output) {
    const o = guideX.output, post = xhsPost(content, o), own = manual?.publish?.titles?.x || [];
    section('x', `X（${o.name}，${o.count} 张图解手册）`, o, guideX.others, ({ add }) => {
      const tall = o.files.filter((f) => { const d = imageSize(path.join(o.path, f)); return d && Math.max(d.w, d.h) > X_STRIP.maxPx; });
      add(tall.length ? 'error' : 'ok', tall.length ? `${tall.join('、')} 超过 ${X_STRIP.maxPx}px，X 会缩小：重新运行 guide.mjs，不加 --scale 2` : `${o.count} 张，长边都是 ${X_STRIP.maxPx}px，X 不会再缩小原图`);
      add(o.count <= LIMITS.xImages ? 'ok' : 'error', `图片 ${o.count} / ${LIMITS.xImages} 张`);
      if (!own.length) add('warn', '没有备选标题：在 guide.json 写 publish.titles.x（3 个不同角度的写法）');
      return ['### 帖子文案候选', '', ...[...new Set([post.title, ...own])].map((s, i) => `${i + 1}. ${s}`), '', '### 推荐文字', '', '```text', post.body, '```', '', ...(fm.url ? ['原文链接（引用或放在回复里）：' + fm.url, ''] : []), ...uploads(o)];
    });
  }
  const xForm = [...STRIP_FORMS, ...(cardsX.output || postersX.output || guideX.output ? [] : ['long', 'long-original'])].find((f) => outputs.some((o) => o.form === f));
  pick = xForm ? pickOutput(outputs, { platform: 'x', form: xForm, content }) : { output: null, others: [] };
  if (pick.output) {
    const o = pick.output;
    const title = plainTitle(content?.title) || fm.title || '';
    const isStrips = STRIP_FORMS.includes(o.form);
    const posts = isStrips ? groupPosts(stripsByPage(o.files)) : null;
    section('x', `X（${o.name}，${o.count} 张${isStrips ? ` ${FORMS[o.form]}` : '长图'}）`, o, pick.others, ({ add }) => {
      const sizes = o.files.map((f) => ({ f, d: imageSize(path.join(o.path, f)) })).filter((x) => x.d);
      const tall = sizes.filter((x) => Math.max(x.d.w, x.d.h) > X_STRIP.maxPx);
      if (isStrips) {
        add(tall.length ? 'error' : 'ok', tall.length ? `${tall.map((x) => x.f).join('、')} 超过 ${X_STRIP.maxPx}px：重新运行 long.mjs --x${o.form === 'long-x' ? ' text' : ''}` : `${o.count} 张，都在 X 的 ${X_STRIP.maxPx}px 以内，分 ${posts.length} 帖（每帖最多 ${LIMITS.xImages} 张）`);
      } else {
        if (tall.length) {
          const d = tall.reduce((m, x) => (Math.max(x.d.w, x.d.h) > Math.max(m.d.w, m.d.h) ? x : m)).d;
          add('error', `这是 ${d.w}×${d.h} 的长图：X 会把它压到约 ${Math.round((d.w * X_STRIP.maxPx) / Math.max(d.w, d.h))}px 宽，手机上看不清、电脑上发糊。发 X 先出分屏版：long.mjs content.json --x`);
        }
        add(o.count <= LIMITS.xImages ? 'ok' : 'warn', `图片 ${o.count} / ${LIMITS.xImages} 张${o.count <= LIMITS.xImages ? '' : '：单帖放不下，分成线程发'}`);
      }
      noAlternates('x', add);
      return [
        '### 帖子文案候选', '', ...candidates('x', title, cpLen, 0), '',
        ...(fm.url ? ['原文链接（引用或放在回复里）：' + fm.url, ''] : []),
        ...(isStrips ? stripUploads(o, posts) : uploads(o)),
      ];
    });
  }

  const pt = validatePublishTitles({ ...content, publish: Object.keys(titles).length ? { titles } : content?.publish });
  for (const e of pt.errors) checks.push({ platform: 'titles', level: 'error', text: e });
  for (const w of pt.warnings) checks.push({ platform: 'titles', level: 'warn', text: w });
  const nErr = checks.filter((c) => c.level === 'error').length;
  const nWarn = checks.filter((c) => c.level === 'warn').length;
  const head = [
    '# 发布清单', '',
    `- 标题：${plainTitle(content?.title || draft?.title || manual?.title || posters?.title) || fm.title || path.basename(dir)}`,
    `- 原文：${[fm.author, fm.platform, fm.date].filter(Boolean).join('，') || '—'}${fm.url ? `　${fm.url}` : ''}`,
    `- 工作目录：${dir}`,
    `- 发布检查：${nErr} 个错误，${nWarn} 个提示`, '',
    ...(pt.errors.length || pt.warnings.length ? ['## 备选标题（publish.titles）', '', ...pt.errors.map((e) => `- ✗ ${e}`), ...pt.warnings.map((w) => `- ⚠ ${w}`), ''] : []),
  ];
  if (!platforms.length) head.push('还没有可发布的产物：先出知识卡片、图文海报或长图。', '');
  return { md: [...head, ...out].join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n', checks, platforms, errors: nErr, warnings: nWarn };
}
