#!/usr/bin/env node
// Illustrated manual: guide.json (next to article.md) → <dir>/guide/page-01.png …, overview.jpg, caption.md.
//   node guide.mjs <dir | guide.json> [--look NAME] [--only 1,3] [--scale 1|2] [--out DIR] [--check] [--looks] [--openers] [--blocks] [--icons]
// Every sheet is 940 × 4096: X keeps a long side of 4096 px, so the picture arrives as it was made.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { loadBrand, resolveBrand } from './lib/brand.mjs';
import { findSource } from './lib/source-check.mjs';
import { launchBrowser } from './lib/chrome.mjs';
import { BLOCKS, LOOKS, PAGE, validateGuide } from './lib/guide/schema.mjs';
import { ICONS } from './lib/guide/icons.mjs';
import { buildGuide, draw } from './lib/guide/layout.mjs';
import { lookIssues, measureLook } from './lib/aesthetics.mjs';
import { OPENERS } from './lib/openers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = process.env.A2M_CLI || 'guide.mjs';
const die = (m, code = 2) => { console.error(`✗ ${m}`); process.exit(code); };
let opt, positionals;
try {
  ({ values: opt, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      only: { type: 'string' }, scale: { type: 'string' }, out: { type: 'string', short: 'o' }, brand: { type: 'string' },
      look: { type: 'string', short: 'l' }, looks: { type: 'boolean' }, openers: { type: 'boolean' },
      check: { type: 'boolean' }, blocks: { type: 'boolean' }, icons: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
    },
  }));
} catch (e) { die(e.message); }
if (opt.blocks) { for (const [k, [h, use]] of Object.entries(BLOCKS)) console.log(`  ${k.padEnd(9)} ${use}${h ? `（缺省小标题「${h}」）` : ''}`); process.exit(0); }
if (opt.looks) { for (const [k, v] of Object.entries(LOOKS)) console.log(`  ${k.padEnd(10)} ${v}`); process.exit(0); }
if (opt.openers) { for (const [k, [n, use, f]] of Object.entries(OPENERS)) console.log(`  ${k.padEnd(9)} ${n}：${use}\n${' '.repeat(12)}字段：${f}`); process.exit(0); }
if (opt.icons) { console.log(Object.entries(ICONS).map(([k, d]) => `${k} ${d.zh}`).join('、')); process.exit(0); }
if (opt.help || !positionals[0]) { console.error(`用法：node ${CLI} <工作目录 | guide.json> [--look 样式] [--only 1,3] [--scale 2] [--out 目录] [--check] [--looks] [--openers] [--blocks] [--icons]`); process.exit(opt.help ? 0 : 2); }
const S = Number(opt.scale || 1);
if (![1, 2].includes(S)) die('--scale 只能是 1（发 X）或 2（自己存、打印）');

const input = path.resolve(positionals[0]);
const file = fs.statSync(input, { throwIfNoEntry: false })?.isDirectory() ? path.join(input, 'guide.json') : input;
if (!fs.existsSync(file)) die(`找不到 ${file}。先按 long-image 的 references/guide-schema.md 从 article.md 写 guide.json`, 1);
const dir = path.dirname(file);
let d;
try { d = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { die(`读不了 ${file}：${e.message}`, 1); }

if (opt.look) d.look = opt.look;
const look = d.look || 'classic';
const { errors, warnings } = validateGuide(d, { source: findSource(dir) });
if (warnings.length) { console.log(`⚠ 内容提示（${warnings.length}）：`); for (const m of warnings) console.log(`  - ${m}`); }
if (errors.length) {
  console.log(`✗ 内容错误（${errors.length}），请修正 ${path.basename(file)}：`);
  for (const m of errors) console.log(`  - ${m}`);
  console.log(`\n内容检查：${errors.length} 个错误，${warnings.length} 个提示。`);
  process.exit(1);
}
console.log(`✓ ${path.basename(file)} 校验通过：${d.pages.length} 张`);
if (opt.check) { console.log(`\n内容检查：0 个错误，${warnings.length} 个提示。`); process.exit(0); }
const pick = opt.only ? new Set(opt.only.split(',').map(Number)) : null;
if (pick && ![...pick].every((n) => d.pages[n - 1])) die(`--only 只能写 1–${d.pages.length}`);

const outDir = path.resolve(opt.out || path.join(dir, 'guide'));
fs.mkdirSync(outDir, { recursive: true });
const html = buildGuide(d, { look, css: ['guide.css', ...(look === 'classic' ? [] : ['openers.css', 'guide-looks.css'])].map((f) => fs.readFileSync(path.join(ROOT, 'layouts', f), 'utf8')).join('\n'), brand: resolveBrand(loadBrand({ file: opt.brand, dir })) });
// Renamed only when the check passes: a failed run leaves the last good set alone.
const work = path.join(outDir, '.guide.html');
fs.writeFileSync(work, html);
const issues = [], files = [];
const browser = await launchBrowser();
try {
  const page = await browser.newPage();
  await page.setViewport(PAGE.w, 1200, S);
  await page.goto(pathToFileURL(work).href);
  if (await page.settle(25000) === 'timeout') issues.push(['warn', '等字体超时，部分文字可能用了系统字体']);
  const sheets = await page.evaluate(draw);
  for (const s of sheets) {
    if (pick && !pick.has(s.page)) continue;
    const at = `第 ${s.page} 张：`;
    if (s.over) issues.push(['error', `${at}放不下，多出约 ${s.over}px（一行正文约 37px）。删掉次要的条目，或拆成两张`]);
    else if (s.used < 0.9) issues.push(['warn', `${at}内容只占 ${Math.round(s.used * 100)}% 的高度，偏空。加一块有用的内容`]);
    for (const t of s.bad) issues.push(['error', `${at}「${t}」超出了自己的框，缩短文字`]);
    for (const t of s.lone) issues.push(['warn', `${at}「${t}…」末行只剩一个字，增减两三个字`]);
  }
  if (look !== 'classic') for (const s of sheets) {
    if (pick && !pick.has(s.page)) continue;
    const m = await page.evaluate(`(${measureLook})({ root: document.querySelector('article[data-page="${s.page}"]'), width: ${PAGE.w} })`);
    for (const t of lookIssues(m, { first: true })) issues.push(['warn', `第 ${s.page} 张：${t}`]);
  }
  if (!issues.some(([l]) => l === 'error')) {
    for (const s of sheets) {
      if (pick && !pick.has(s.page)) continue;
      const f = `page-${String(s.page).padStart(2, '0')}.png`;
      fs.writeFileSync(path.join(outDir, f), await page.screenshot({ clip: { x: 0, y: (s.page - 1) * PAGE.h, width: PAGE.w, height: PAGE.h } }));
      files.push(f);
    }
    if (!pick) {
      await page.evaluate(() => { document.body.style.cssText = 'display:grid;grid-template-columns:repeat(4,940px);gap:40px;width:max-content;background:#d8d2c6'; });
      const cols = Math.min(4, d.pages.length), rows = Math.ceil(d.pages.length / 4);
      await page.setViewport(cols * PAGE.w + (cols - 1) * 40, 1200, 1);
      fs.writeFileSync(path.join(outDir, 'overview.jpg'), await page.screenshot({ clip: { x: 0, y: 0, width: cols * PAGE.w + (cols - 1) * 40, height: rows * PAGE.h + (rows - 1) * 40, scale: 0.4 }, format: 'jpeg', quality: 86 }));
    }
  }
  await page.close();
} finally { await browser.close(); }

const bad = issues.filter(([l]) => l === 'error').length;
for (const [l, m] of issues) console.log(`${l === 'error' ? '✗' : '⚠'} ${m}`);
if (bad) {
  fs.rmSync(work, { force: true });
  if (!fs.readdirSync(outDir).length) fs.rmdirSync(outDir);
} else {
  fs.renameSync(work, path.join(outDir, 'guide.html'));
  if (!pick) {
    for (const f of fs.readdirSync(outDir)) if (/^page-\d+\.png$/.test(f) && !files.includes(f)) fs.rmSync(path.join(outDir, f)); // sheets a longer earlier run left behind
    fs.writeFileSync(path.join(outDir, 'caption.md'), `# 标题\n\n${d.title}\n\n# 正文\n\n${d.recommendation.trim()}\n${(d.tags || []).length ? `\n${d.tags.map((t) => '#' + t.replace(/^#/, '').replace(/\s+/g, '')).join(' ')}\n` : ''}`);
  }
  fs.writeFileSync(path.join(outDir, 'qa.json'), JSON.stringify({ form: 'guide', look, size: `${PAGE.w * S}×${PAGE.h * S}`, count: d.pages.length, errors: 0, warnings: issues.map(([, m]) => m) }, null, 2) + '\n');
  console.log(`✓ ${files.length} 张 ${PAGE.w * S}×${PAGE.h * S}：${path.join(outDir, files[0])} …${pick ? '' : `\n  总览：${path.join(outDir, 'overview.jpg')}\n  发帖文案：${path.join(outDir, 'caption.md')}`}`);
}
console.log(`\n版面检查：${bad} 个错误，${issues.length - bad} 个提示。`);
process.exitCode = bad ? 1 : 0;
