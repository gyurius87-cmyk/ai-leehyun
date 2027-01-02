#!/usr/bin/env node
// Posters: posters.json (next to article.md) → <dir>/posters/poster-01.png …, overview.jpg, caption.md, alt.md.
//   node posters.mjs <dir | posters.json> [--only 1,3] [--palette NAME] [--scale 1|2] [--out DIR] [--check] [--types] [--palettes] [--figures]
// Every poster is 1080 × 1440 (3:4), one idea a picture. Each of the 14 types has a layout of its own.
// For the photo poster, in the order they are used:
//   --paint      make the pictures that have a prompt and no file yet (lib/imagegen.mjs)
//   --grid       posters/grid-01.jpg: the picture under a ruler, with what keep marks, to write or check its coordinates
//   --versions   posters/versions/: one version per lead (name, number, line), and a sheet with close-ups and phone sizes
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { loadBrand, resolveBrand } from './lib/brand.mjs';
import { findSource } from './lib/source-check.mjs';
import { launchBrowser } from './lib/chrome.mjs';
import { ICONS } from './lib/guide/icons.mjs';
import { lookIssues, measureLook } from './lib/aesthetics.mjs';
import { CHARACTERS, IDEAS, PARTS } from './lib/posters/figures.mjs';
import { generateImage, pickImageProvider } from './lib/imagegen.mjs';
import { buildPosters, redlineResult, settle, SIZE } from './lib/posters/layout.mjs';
import { PALETTES } from './lib/posters/palettes.mjs';
import { LEADS, leadsOf, photoSpec, placePhotos } from './lib/posters/photo.mjs';
import { pictureIn, TYPES, validatePosters } from './lib/posters/schema.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = process.env.A2M_CLI || 'posters.mjs';
const die = (m, code = 2) => { console.error(`✗ ${m}`); process.exit(code); };
let opt, positionals;
try {
  ({ values: opt, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      only: { type: 'string' }, palette: { type: 'string', short: 'p' }, scale: { type: 'string' }, out: { type: 'string', short: 'o' }, brand: { type: 'string' },
      check: { type: 'boolean' }, types: { type: 'boolean' }, palettes: { type: 'boolean' }, figures: { type: 'boolean' }, paint: { type: 'boolean' }, grid: { type: 'boolean' }, versions: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
    },
  }));
} catch (e) { die(e.message); }
if (opt.types) { for (const [k, [zh, use, why, f]] of Object.entries(TYPES)) console.log(`  ${k.padEnd(10)} ${zh}：${use}（${why}）\n${' '.repeat(13)}字段：${f}`); process.exit(0); }
if (opt.palettes) { for (const [k, v] of Object.entries(PALETTES)) console.log(`  ${k.padEnd(10)} ${Object.entries(v).map(([n, p]) => `${n} ${p.zh}`).join('、')}`); process.exit(0); }
if (opt.figures) {
  console.log(`对号入座的角色（figure）：\n  ${Object.entries(CHARACTERS).map(([k, v]) => `${k} ${v[0]}`).join('\n  ')}`);
  console.log(`一图一理的图形（figure）：\n  ${Object.entries(IDEAS).map(([k, v]) => `${k} ${v[0]}。${v[1]}`).join('\n  ')}`);
  console.log(`拆解图的零件（shape）：\n  ${Object.entries(PARTS).map(([k, v]) => `${k} ${v[0]}`).join('\n  ')}`);
  console.log(`图鉴的图标（icon）：\n  ${Object.entries(ICONS).map(([k, v]) => `${k} ${v.zh}`).join('、')}`);
  process.exit(0);
}
if (opt.help || !positionals[0]) { console.error(`用法：node ${CLI} <工作目录 | posters.json> [--only 1,3] [--palette 配色] [--scale 2] [--out 目录] [--check] [--types] [--palettes] [--figures]\n照片海报：[--paint 生成底图] [--grid 看坐标] [--versions 每个主角出一版]`); process.exit(opt.help ? 0 : 2); }
const S = Number(opt.scale || 1);
if (![1, 2].includes(S)) die('--scale 只能是 1（发布用）或 2（打印、放大看）');

const input = path.resolve(positionals[0]);
const file = fs.statSync(input, { throwIfNoEntry: false })?.isDirectory() ? path.join(input, 'posters.json') : input;
if (!fs.existsSync(file)) die(`找不到 ${file}。先按 social-posters 的 references/posters-schema.md 从 article.md 写 posters.json`, 1);
const dir = path.dirname(file);
let d;
try { d = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { die(`读不了 ${file}：${e.message}`, 1); }

const outDir = path.resolve(opt.out || path.join(dir, 'posters'));
const pick = opt.only ? new Set(opt.only.split(',').map(Number)) : null;
const photos = (Array.isArray(d.posters) ? d.posters : []).map((c, i) => ({ c, n: i + 1 })).filter(({ c, n }) => c?.type === 'photo' && (!pick || pick.has(n)));
const dataUri = (f) => `data:image/${{ '.png': 'png', '.webp': 'webp' }[path.extname(f).toLowerCase()] || 'jpeg'};base64,${fs.readFileSync(f).toString('base64')}`;
if ((opt.paint || opt.grid || opt.versions) && !photos.length) die('--paint、--grid、--versions 只用于照片海报（type 为 photo）', 1);
if (opt.paint) await paint();
if (opt.grid) { await grid(); process.exit(0); }
if (opt.paint) process.exit(0);

const { errors, warnings } = validatePosters(d, { source: findSource(dir), dir });
if (warnings.length) { console.log(`⚠ 内容提示（${warnings.length}）：`); for (const m of warnings) console.log(`  - ${m}`); }
if (errors.length) {
  console.log(`✗ 内容错误（${errors.length}），请修正 ${path.basename(file)}：`);
  for (const m of errors) console.log(`  - ${m}`);
  console.log(`\n内容检查：${errors.length} 个错误，${warnings.length} 个提示。`);
  process.exit(1);
}
console.log(`✓ ${path.basename(file)} 校验通过：${d.posters.length} 张`);
if (opt.check) { console.log(`\n内容检查：0 个错误，${warnings.length} 个提示。`); process.exit(0); }
if (pick && ![...pick].every((n) => d.posters[n - 1])) die(`--only 只能写 1–${d.posters.length}`);
const shown = d.posters.map((c, i) => ({ c, n: i + 1, f: `poster-${String(i + 1).padStart(2, '0')}.png` })).filter(({ n }) => !pick || pick.has(n));
if (opt.palette) for (const { c, n } of shown) { if (!PALETTES[c.type][opt.palette]) die(`第 ${n} 张（${TYPES[c.type][0]}）没有配色 "${opt.palette}"，可用：${Object.keys(PALETTES[c.type]).join('、')}`); c.palette = opt.palette; }
for (const { c } of shown) {
  if (c.art?.kind === 'image') c.art.href = pathToFileURL(path.resolve(dir, c.art.src)).href;
  if (c.type === 'photo') c.art = { href: dataUri(pictureIn(dir, c.src)) }; // inline: the page has to read its pixels
}

if (opt.versions) await versions();
fs.mkdirSync(outDir, { recursive: true });
const brand = resolveBrand(loadBrand({ file: opt.brand, dir })), handle = brand.handle || brand.name || '';
// Renamed only when the check passes: a failed run leaves the last good set alone.
const work = path.join(outDir, '.posters.html');
fs.writeFileSync(work, buildPosters(shown.map(({ c }) => c), { css: fs.readFileSync(path.join(ROOT, 'layouts', 'posters.css'), 'utf8'), handle }));
const issues = [], files = [], photo = shown.some(({ c }) => c.type === 'photo');
const browser = await launchBrowser();
try {
  const page = await browser.newPage();
  await page.setViewport(SIZE.w, SIZE.h, S);
  await page.goto(pathToFileURL(work).href);
  if (await page.settle(25000) === 'timeout') issues.push(['warn', '等字体超时，部分文字可能用了系统字体']);
  if (photo) {
    const set = await page.evaluate(placePhotos, shown.map(({ c }) => (c.type === 'photo' ? { ...specOf(c, handle), src: '' } : null)));
    for (const [i, { c, n }] of shown.entries()) if (set[i]) {
      const r = set[i], at = `第 ${n} 张：`;
      issues.push(...r.bad.map((m) => ['error', at + m]), ...r.warn.map((m) => ['warn', at + m]));
      if (!r.bad.length) console.log(`  ${at}${LEADS[c.lead || leadsOf(c)[0]]}最大，${r.size} px${r.down ? '，竖排' : ''}，离「${r.near}」${r.gap} px`);
    }
  }
  const seen = await page.evaluate(settle);
  for (const [i, { n }] of shown.entries()) {
    const r = seen[i], at = `第 ${n} 张：`;
    for (const t of r.over) issues.push(['error', `${at}「${t}」放不下，缩短文字或减少条目`]);
    for (const t of r.tight) issues.push(['error', `${at}「${t}」超出了自己的格子，缩短文字`]);
    for (const t of r.hits) issues.push(['error', `${at}「${t}」叠在一起了，缩短其中一处${shown[i].c.type === 'metro' ? '，或把站挪开' : ''}`]);
    for (const t of r.cross) issues.push(['warn', `${at}「${t}」压到线或别的点，${shown[i].c.type === 'metro' ? '调整 at，给它留一边空位' : '删掉一个相邻的点'}`]);
    if (shown[i].c.type === 'photo') continue; // measured against its own pixels while it was placed
    const m = await page.evaluate(`(${measureLook})({ root: document.querySelectorAll('.poster')[${i}], width: ${SIZE.w}, skip: '[data-on]' })`);
    for (const t of lookIssues(m)) issues.push(['warn', at + t]);
  }
  if (!issues.some(([l]) => l === 'error')) {
    for (const [i, { f }] of shown.entries()) {
      fs.writeFileSync(path.join(outDir, f), await page.screenshot({ clip: { x: 0, y: i * SIZE.h, width: SIZE.w, height: SIZE.h } }));
      files.push(f);
    }
    if (photo && !pick) fs.writeFileSync(work, await page.evaluate(`'<!doctype html>' + document.documentElement.outerHTML`)); // photo posters exist only after they are placed
    if (!pick) {
      const cols = Math.min(5, shown.length), rows = Math.ceil(shown.length / cols), w = cols * SIZE.w + (cols - 1) * 48, h = rows * SIZE.h + (rows - 1) * 48;
      await page.evaluate(`document.body.style.cssText = 'display:grid;grid-template-columns:repeat(${cols},1080px);gap:48px;width:max-content;background:#fff'`);
      await page.setViewport(w, 1440, 1);
      fs.writeFileSync(path.join(outDir, 'overview.jpg'), await page.screenshot({ clip: { x: 0, y: 0, width: w, height: h, scale: 0.4 }, format: 'jpeg', quality: 88 }));
    }
  }
  await page.close();
} finally { await browser.close(); }

/** One line a screen reader can say: the type, the headline and what the picture shows. */
const alt = (c) => {
  const t = String(c.title || c.name || `${c.year} 年历`).replace(/\n/g, ''), b = {
    tier: () => c.tiers.map((x, i) => `${x.name || `第 ${i + 1} 档`}：${x.items.map((v) => v.t || v).join('、')}`).join('；'), data: () => c.bars.map((x) => `${x.name} ${x.label ?? x.value}`).join('，'),
    quiz: () => c.cells.map((x) => `${x.name}：${x.text}`).join('；'), redline: () => `改完：${redlineResult(c.text)}`, idea: () => `${c.a}，${c.b}`, receipt: () => `${c.total.label} ${c.total.value}${c.total.unit || ''}`,
    life: () => `${c.lead}。${c.points.map((x) => `${x.year} ${x.place}`).join('，')}`, dialogue: () => c.lines.map((x) => `${x.who}：${x.text}`).join(' '), atlas: () => c.items.map((x) => x.name).join('、'), anatomy: () => c.parts.map((x) => `${x.name}：${x.text}`).join('；'),
    metro: () => c.lines.map((x) => `${x.name}：${x.stops.join(' → ')}`).join('；'), calendar: () => (c.month ? c.days.map((x, i) => `${i + 1} 日 ${x}`).join('，') : c.off.map((x) => `${x.name} ${x.from}${x.to ? ` 至 ${x.to}` : ''}`).join('；')), frontpage: () => c.stories.map((x) => x.title).join('；'), photo: () => `${[c.line, c.number && [c.number.label, `${c.number.pre || ''}${c.number.value}${c.number.unit || ''}`, c.number.after].filter(Boolean).join(' '), ...(c.facts || [])].filter(Boolean).join('，')}。画面里有${c.keep.map((k) => k.name).join('、')}`,
  }[c.type]();
  return `${TYPES[c.type][0]}《${t}》。${b.replace(/\n/g, '')}`;
};
const bad = issues.filter(([l]) => l === 'error').length;
for (const [l, m] of issues) console.log(`${l === 'error' ? '✗' : '⚠'} ${m}`);
if (bad) {
  fs.rmSync(work, { force: true });
  if (!fs.readdirSync(outDir).length) fs.rmdirSync(outDir);
} else {
  if (pick) fs.rmSync(work, { force: true }); // the page of a full run stays as it is
  else {
    fs.renameSync(work, path.join(outDir, 'posters.html'));
    for (const f of fs.readdirSync(outDir)) if (/^poster-\d+\.png$/.test(f) && !files.includes(f)) fs.rmSync(path.join(outDir, f)); // posters a longer earlier run left behind
    fs.writeFileSync(path.join(outDir, 'caption.md'), `# 标题\n\n${d.title}\n\n# 正文\n\n${d.recommendation.trim()}\n${(d.tags || []).length ? `\n${d.tags.map((t) => '#' + t.replace(/^#/, '').replace(/\s+/g, '')).join(' ')}\n` : ''}`);
    fs.writeFileSync(path.join(outDir, 'alt.md'), d.posters.map((c, i) => `${i + 1}. ${alt(c)}`).join('\n') + '\n');
    fs.writeFileSync(path.join(outDir, 'qa.json'), JSON.stringify({ form: 'posters', size: `${SIZE.w * S}×${SIZE.h * S}`, count: files.length, types: d.posters.map((c) => c.type), errors: 0, warnings: issues.map(([, m]) => m) }, null, 2) + '\n');
  }
  console.log(`✓ ${files.length} 张 ${SIZE.w * S}×${SIZE.h * S}：${path.join(outDir, files[0])}${files.length > 1 ? ' …' : ''}${pick ? '' : `\n  总览：${path.join(outDir, 'overview.jpg')}\n  发帖文案：${path.join(outDir, 'caption.md')}`}`);
}
console.log(`\n版面检查：${bad} 个错误，${issues.length - bad} 个提示。`);
process.exitCode = bad ? 1 : 0;

function specOf(c, by) { const pal = PALETTES.photo; return photoSpec(c, pal[c.palette] || Object.values(pal)[0], { handle: by }); }

/** Pictures that are asked for in words and are not there yet. */
async function paint() {
  const todo = photos.filter(({ c }) => c.prompt && !fs.existsSync(pictureIn(dir, c.src) || die(`第 ${photos.find((p) => p.c === c).n} 张：src 要写工作目录内的 png / jpg / webp`, 1)));
  if (!todo.length) { console.log('没有要生成的底图：写了 prompt、src 文件还不存在的才会生成。要重画就换一个 src 文件名'); return; }
  let provider; try { provider = pickImageProvider(); } catch (e) { die(e.message, 1); }
  if (!provider) die('没有可用的图像服务：登录 Codex CLI（codex login），或设置 OPENAI_API_KEY / GEMINI_API_KEY。也可以直接放一张自己的照片', 1);
  for (const { c, n } of todo) {
    const f = pictureIn(dir, c.src);
    try {
      const r = await generateImage(provider, `${c.prompt.trim()} ${c.field ? '' : 'Vertical 3:4 picture. '}Leave a large, smooth, evenly lit empty area for a headline. No text, no letters, no numbers, no logos, no watermark.`, c.field ? '4:3' : '3:4');
      fs.mkdirSync(path.dirname(f), { recursive: true });
      const real = f.replace(/\.[^.]+$/, `.${r.ext}`); // the service decides the format
      fs.writeFileSync(real, r.buf);
      if (real !== f) { c.src = path.relative(dir, real).split(path.sep).join('/'); fs.writeFileSync(file, JSON.stringify(d, null, 2) + '\n'); }
      console.log(`✓ 第 ${n} 张的底图（${r.provider}）：${real}`);
    } catch (e) { die(`第 ${n} 张的底图没有生成：${e.message}`, 1); }
  }
}

/** The whole picture under a ruler in percent, with every keep area drawn on it. */
async function grid() {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    for (const { c, n } of photos) {
      const f = pictureIn(dir, c.src); if (!f || !fs.existsSync(f)) die(`第 ${n} 张的 src 找不到：${c.src}`, 1);
      const size = await page.evaluate(async (u) => { const i = new Image(); i.src = u; await i.decode(); return [i.naturalWidth, i.naturalHeight]; }, dataUri(f));
      const W = 1200, H = Math.round((W * size[1]) / size[0]), X = (v) => (v / 100) * W, Y = (v) => (v / 100) * H, t = [...Array(21).keys()].map((k) => k * 5), num = (v) => typeof v === 'number' && Number.isFinite(v), esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
      const line = (x1, y1, x2, y2, big) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#000" stroke-width="${big ? 3 : 2}" opacity=".35"/><path d="M${x1} ${y1}L${x2} ${y2}" stroke="#fff" stroke-width="1" opacity="${big ? 0.9 : 0.4}"/>`;
      const word = (x, y, s, w) => `<text x="${x}" y="${y}" font-size="22" font-weight="700" fill="#fff" stroke="#000" stroke-width="5" paint-order="stroke" ${w || ''}>${s}</text>`;
      const areas = (Array.isArray(c.keep) ? c.keep : []).map((k) => ({ name: k?.name, p: k?.points || (k?.box?.length === 4 ? [[k.box[0], k.box[1]], [k.box[2], k.box[1]], [k.box[2], k.box[3]], [k.box[0], k.box[3]]] : []) })).filter((k) => Array.isArray(k.p) && k.p.length > 2 && k.p.every((q) => Array.isArray(q) && q.length === 2 && q.every(num)));
      await page.setViewport(W, H, 1);
      await page.evaluate((h) => { document.body.style.margin = 0; document.body.innerHTML = h; return document.querySelector('image') && new Promise((r) => { const i = new Image(); i.onload = () => setTimeout(r, 60); i.src = document.querySelector('image').getAttribute('href'); }); }, `<svg width="${W}" height="${H}" style="display:block;font-family:sans-serif"><image href="${dataUri(f)}" width="${W}" height="${H}"/>${t.map((v) => line(X(v), 0, X(v), H, v % 10 === 0) + line(0, Y(v), W, Y(v), v % 10 === 0)).join('')}${areas.map((k) => `<polygon points="${k.p.map(([a, b]) => `${X(a)},${Y(b)}`).join(' ')}" fill="#FF2E63" fill-opacity=".28" stroke="#FF2E63" stroke-width="4"/>`).join('')}${areas.map((k) => word(X(k.p.reduce((a, q) => a + q[0], 0) / k.p.length), Y(k.p.reduce((a, q) => a + q[1], 0) / k.p.length), esc(k.name), 'text-anchor="middle"')).join('')}${t.filter((v) => v % 10 === 0 && v && v < 100).map((v) => word(X(v) + 4, 24, v) + word(4, Y(v) - 6, v)).join('')}</svg>`);
      const o = path.join(outDir, `grid-${String(n).padStart(2, '0')}.jpg`);
      fs.writeFileSync(o, await page.screenshot({ clip: { x: 0, y: 0, width: W, height: H }, format: 'jpeg', quality: 86 }));
      console.log(`✓ 第 ${n} 张的坐标图：${o}\n  横竖都是占整张底图的百分比；红色是现在的 keep（${areas.length} 处）`);
    }
  } finally { await browser.close(); }
}

/** One version per lead: which words are largest decides what the poster is for, so they are compared side by side. */
async function versions() {
  const to = path.join(outDir, 'versions'), by = resolveBrand(loadBrand({ file: opt.brand, dir })), who = by.handle || by.name || '', browser = await launchBrowser(); let bad = 0, warn = 0;
  fs.mkdirSync(to, { recursive: true });
  try {
    for (const { c, n } of photos) {
      if (opt.palette) c.palette = opt.palette;
      const set = leadsOf(c).map((lead) => ({ ...c, lead, art: { href: dataUri(pictureIn(dir, c.src)) } })), id = String(n).padStart(2, '0'), tmp = path.join(to, '.versions.html');
      fs.writeFileSync(tmp, buildPosters(set, { css: fs.readFileSync(path.join(ROOT, 'layouts', 'posters.css'), 'utf8'), handle: who }));
      const page = await browser.newPage(); await page.setViewport(SIZE.w, SIZE.h, 1); await page.goto(pathToFileURL(tmp).href);
      if (await page.settle(25000) === 'timeout') { warn++; console.log('⚠ 等字体超时，部分文字可能用了系统字体'); }
      const got = await page.evaluate(placePhotos, set.map((q) => ({ ...specOf(q, who), src: '' }))), cols = [];
      for (const [i, q] of set.entries()) {
        const r = got[i], at = `第 ${n} 张 · ${LEADS[q.lead]}最大：`; warn += r.warn.length; for (const m of r.warn) console.log(`⚠ ${at}${m}`);
        if (r.bad.length) { bad += r.bad.length; for (const m of r.bad) console.log(`✗ ${at}${m}`); continue; }
        const f = `poster-${id}-${q.lead}.png`, png = await page.screenshot({ clip: { x: 0, y: i * SIZE.h, width: SIZE.w, height: SIZE.h } });
        fs.writeFileSync(path.join(to, f), png); console.log(`✓ ${at}${r.size} px，离「${r.near}」${r.gap} px　${path.join(to, f)}`); cols.push({ q, r, png });
      }
      if (cols.length) { // the sheet: whole, the place where the lead comes closest at full size, and the size in a phone's feed
        const w = 640, near = ({ r, png }) => { const x = Math.max(0, Math.min(SIZE.w - 480, r.at[0] - 240)), y = Math.max(0, Math.min(SIZE.h - 300, r.at[1] - 150)); return `<div style="width:480px;height:300px;overflow:hidden;position:relative"><img src="data:image/png;base64,${png.toString('base64')}" style="position:absolute;left:${-x}px;top:${-y}px"></div>`; };
        const h = `<div style="display:grid;grid-template-columns:repeat(${cols.length},${w}px);gap:28px;padding:28px;width:max-content;background:#fff;font:600 24px/1.5 'Noto Sans SC','PingFang SC',sans-serif;color:#111">${cols.map((k) => `<div><p style="margin:0 0 12px">${LEADS[k.q.lead]}最大　${k.r.size} px</p><img src="data:image/png;base64,${k.png.toString('base64')}" style="width:${w}px;display:block"><div style="display:flex;gap:16px;margin-top:16px;align-items:flex-start">${near(k)}<img src="data:image/png;base64,${k.png.toString('base64')}" style="width:144px"></div><p style="margin:8px 0 0;font-size:20px;font-weight:500">左：原大，离「${k.r.near.replace(/</g, '&lt;')}」最近处 ${k.r.gap} px　右：缩小看</p></div>`).join('')}</div>`;
        const W = cols.length * w + (cols.length - 1) * 28 + 56, H = Math.ceil(28 * 2 + 48 + (w * 4) / 3 + 16 + 300 + 40);
        await page.setViewport(W, H, 1); await page.evaluate(async (x) => { document.body.innerHTML = x; await Promise.all([...document.images].map((i) => i.decode())); }, h);
        const o = path.join(to, `versions-${id}.jpg`); fs.writeFileSync(o, await page.screenshot({ clip: { x: 0, y: 0, width: W, height: H }, format: 'jpeg', quality: 88 }));
        console.log(`  对照图：${o}\n  选定以后把 lead 写进第 ${n} 张，再正常出图`);
      }
      await page.close(); fs.rmSync(tmp, { force: true });
    }
  } finally { await browser.close(); }
  console.log(`\n版面检查：${bad} 个错误，${warn} 个提示。`);
  process.exit(bad ? 1 : 0);
}
