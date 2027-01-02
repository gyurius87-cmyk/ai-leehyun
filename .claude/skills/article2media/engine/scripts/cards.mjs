#!/usr/bin/env node
// Knowledge cards: cards.json (next to article.md) → <dir>/cards-<look>-<ratio>/card-00.png …, overview.jpg, caption.md.
//   node cards.mjs <dir | cards.json> [--look pen|marker|chalk|print] [--theme 名称] [--paper leaf|dot|grid|line|plain|kraft]
//                  [--ratio 3:4|4:5|1:1|9:16] [--only 1,3] [--out DIR] [--check] [--types]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { plain } from './lib/markup.mjs';
import { loadBrand, resolveBrand, brandCss } from './lib/brand.mjs';
import { findSource } from './lib/source-check.mjs';
import { launchBrowser } from './lib/chrome.mjs';
import { measureLook } from './lib/aesthetics.mjs';
import { LOOKS, PAPERS, RATIO_NAMES, TYPES, ratioHeight, validateCards } from './lib/cards/schema.mjs';
import { DOODLES } from './lib/cards/doodles.mjs';
import { bare } from './lib/cards/notebook.mjs';
import { buildCardsPage } from './lib/cards/layout.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = process.env.A2M_CLI || 'cards.mjs';
const die = (m, code = 2) => { console.error(`✗ ${m}`); process.exit(code); };
let opt, positionals;
try {
  ({ values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    look: { type: 'string', short: 'l' }, theme: { type: 'string', short: 't' }, paper: { type: 'string' }, ratio: { type: 'string', short: 'r' },
    only: { type: 'string' }, out: { type: 'string', short: 'o' }, brand: { type: 'string' }, check: { type: 'boolean' }, types: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
  },
  }));
} catch (e) { die(e.message); }

if (opt.types) {
  console.log('卡型（type）：');
  for (const [k, t] of Object.entries(TYPES)) console.log(`  ${k.padEnd(10)} ${t.zh}：${t.use}${t.keep ? ' ★' : ''}`);
  console.log('  ★ 读者会回来查、会照着用\n\n外观（--look）：');
  for (const [k, t] of Object.entries(LOOKS)) console.log(`  ${k.padEnd(10)} ${t}`);
  console.log(`\n小图（doodle）：\n  ${Object.entries(DOODLES).map(([k, d]) => `${k} ${d.zh}`).join('、')}`);
  process.exit(0);
}
if (opt.help || !positionals[0]) {
  console.error(`用法：node ${CLI} <工作目录 | cards.json> [--look ${Object.keys(LOOKS).join('|')}] [--theme 主题] [--paper ${PAPERS.join('|')}] [--ratio ${RATIO_NAMES.join('|')}] [--only 1,3] [--out 目录] [--check] [--types]`);
  process.exit(opt.help ? 0 : 2);
}

const input = path.resolve(positionals[0]);
const file = fs.statSync(input, { throwIfNoEntry: false })?.isDirectory() ? path.join(input, 'cards.json') : input;
if (!fs.existsSync(file)) die(`找不到 ${file}。先按 knowledge-cards 的 references/cards-schema.md 从 article.md 写 cards.json`, 1);
if (!file.endsWith('.json')) die('输入要用 cards.json 或它所在的目录');
const dir = path.dirname(file);
let draft;
try { draft = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { die(`读不了 ${file}：${e.message}`, 1); }

const look = opt.look || draft.look || 'pen';
const paper = opt.paper || (look === 'pen' ? draft.paper || (draft.cards?.some?.((c) => c?.type === 'notes') ? 'leaf' : 'dot') : 'plain');
const ratio = String(opt.ratio || draft.ratio || '3:4').replace(/[x×/]/i, ':');
if (!LOOKS[look]) die(`没有外观 "${look}"，可用：${Object.keys(LOOKS).join('、')}`);
if (!PAPERS.includes(paper)) die(`没有纸张 "${paper}"，可用：${PAPERS.join('、')}`);
if (!ratioHeight(ratio)) die(`没有比例 "${ratio}"，可用：${RATIO_NAMES.join('、')}`);
const theme = opt.theme || draft.theme || 'editorial';
if (look === 'print' && !/^[\w-]+$/.test(theme)) die(`主题名不对：${theme}`);
const themeFile = path.join(ROOT, 'themes', `${theme}.css`);
if (look === 'print' && !fs.existsSync(themeFile)) die(`没有主题 "${theme}"（long.mjs --list 能看全部主题）`);
if (opt.theme && look !== 'print') console.log('⚠ --theme 只对 --look print 起作用');

const source = findSource(dir);
const { errors, warnings } = validateCards(draft, { source, dir, ratio, look });
if (warnings.length) { console.log(`⚠ 内容提示（${warnings.length}）：`); for (const m of warnings) console.log(`  - ${m}`); }
if (errors.length) {
  console.log(`✗ 内容错误（${errors.length}），请修正 ${path.basename(file)}：`);
  for (const m of errors) console.log(`  - ${m}`);
  console.log(`\n内容检查：${errors.length} 个错误，${warnings.length} 个提示。`);
  process.exit(1);
}
console.log(`✓ ${path.basename(file)} 校验通过：${draft.cards.length} 张卡（${[...new Set(draft.cards.map((c) => TYPES[c.type].zh))].join('、')}）${draft.cover === false ? '' : '，另有封面'}`);
if (opt.check) { console.log(`\n内容检查：0 个错误，${warnings.length} 个提示。`); process.exit(0); }

const brand = resolveBrand({ ...loadBrand({ file: opt.brand, dir }), ...(draft.brand || {}) });
const name = `cards-${look === 'print' ? `print-${theme}` : look}-${ratio.replace(':', 'x')}`;
const outDir = path.resolve(opt.out || path.join(dir, name));
fs.mkdirSync(outDir, { recursive: true });
const themeCss = look === 'print' ? fs.readFileSync(themeFile, 'utf8') + brandCss(brand) : '';
const { html, count, first } = buildCardsPage(draft, { dir, ratio, look, paper, themeCss, brand });
// Built next to the result and renamed only when the check passes: a failed run leaves the last good set alone.
const work = path.join(outDir, '.cards.html');
fs.writeFileSync(work, html);
const pick = opt.only ? new Set(opt.only.split(',').map(Number)) : null;
const S = 2, W = 540, H = ratioHeight(ratio);
const issues = [];
const files = [];
const browser = await launchBrowser();
try {
  const page = await browser.newPage();
  await page.setViewport(2300, 1200, S);
  await page.goto(pathToFileURL(work).href);
  if (await page.settle(25000) === 'timeout') issues.push(['warn', '等字体超时，部分文字可能用了系统字体']);
  const cards = await page.evaluate(() => {
    window.__hand(window.__cfg);
    return [...document.querySelectorAll('[data-card]')].map((c) => {
      const r = c.getBoundingClientRect();
      const lone = [...c.querySelectorAll('h1,.lab,aside p')].filter((e) => { const t = [...e.querySelectorAll('.tk')]; if (t.length < 5) return false; const y = t.at(-1).offsetTop; return Math.abs(t.at(-2).offsetTop - y) > 8; }).map((e) => e.textContent.slice(0, 14));
      for (const e of c.querySelectorAll('.nk > span[data-w]:not(.tg):not(.sd), .li > span[data-w]:not(.mk)')) { const t = [...e.querySelectorAll('.tk')], y = t.at(-1)?.offsetTop, last = t.filter((x) => Math.abs(x.offsetTop - y) < 8); if (t.length > 6 && last.length <= 2) lone.push(e.textContent.slice(0, 14)); }
      return { idx: Number(c.dataset.card), k: Number(c.dataset.k), over: Number(c.dataset.over), used: Number(c.dataset.used), x: r.left, y: r.top, lone };
    });
  });
  for (const c of cards) {
    if (pick && !pick.has(c.idx)) continue;
    const at = c.idx ? `第 ${c.idx} 张` : '封面';
    if (c.over) issues.push(['error', `${at}：字缩到最小仍放不下（超出 ${c.over}px）。拆成两张，或删掉次要的条目`]);
    else if (c.idx && c.k < 0.88) issues.push(['warn', `${at}：内容太密，正文只有 ${(16 * c.k * 2).toFixed(0)}px（1080 宽），手机上费眼。精简或拆开`]);
    else if (c.idx && c.used < 0.72) issues.push(['warn', `${at}：内容只占 ${Math.round(c.used * 100)}% 的高度，偏空。补上例子、details 或批注`]);
    for (const t of c.lone) issues.push(['warn', `${at}：「${t}…」末行只剩一两个字，增减两三个字`]);
  }
  if (look === 'print') { // the drawn looks have fixed colours; here they come from a theme
    const bad = await page.evaluate(`[...document.querySelectorAll('article.pr')].flatMap((a) => (${measureLook})({ root: a, width: ${W} }).contrast.map((x) => ({ ...x, n: Number(a.dataset.card) })))`);
    for (const x of bad.filter((b) => !pick || pick.has(b.n)).sort((a, b) => a.ratio - b.ratio).slice(0, 4)) issues.push(['warn', `观感：${x.n ? `第 ${x.n} 张` : '封面'}「${x.text}」和底色太接近（对比度 ${x.ratio}，正文要 4.5，大字要 3）`]);
  }
  const fonts = look === 'print' ? {} : await page.usedFonts({ 标题: 'article:last-child h1 .tk', 正文: 'article:last-child .c-body .tk' });
  if (look !== 'print' && !Object.values(fonts).every((f) => /yozai|LXGW|gaegu|jua|BM.?JUA/i.test(f[0]?.familyName + f[0]?.postScriptName))) issues.push(['error', `内置手写字体没有生效：${JSON.stringify(Object.values(fonts).map((f) => f[0]?.familyName))}`]);
  if (!issues.some(([l]) => l === 'error')) {
    const bounds = await page.evaluate(() => { const r = document.querySelector('main').getBoundingClientRect(); return { w: Math.ceil(r.width), h: Math.ceil(r.height) }; });
    await page.setViewport(bounds.w, bounds.h, S);
    for (const c of cards) {
      if (pick && !pick.has(c.idx)) continue;
      const f = `card-${String(c.idx).padStart(2, '0')}.png`;
      fs.writeFileSync(path.join(outDir, f), await page.screenshot({ clip: { x: c.x, y: c.y, width: W, height: H } }));
      files.push(f);
    }
    if (!pick) {
      const cols = Math.min(4, count);
      fs.writeFileSync(path.join(outDir, 'overview.jpg'), await page.screenshot({ clip: { x: 0, y: 0, width: cols * W + (cols - 1) * 14, height: bounds.h, scale: 0.35 }, format: 'jpeg', quality: 88 }));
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
  fs.renameSync(work, path.join(outDir, 'cards.html'));
  if (!pick) {
    for (const f of fs.readdirSync(outDir)) if (/^card-\d+\.png$/.test(f) && !files.includes(f)) fs.rmSync(path.join(outDir, f)); // cards a longer earlier run left behind
    fs.writeFileSync(path.join(outDir, 'caption.md'), `# 标题\n\n${plain(draft.title)}\n\n# 正文\n\n${draft.recommendation.trim()}\n${(draft.tags || []).length ? `\n${draft.tags.map((t) => '#' + t.replace(/^#/, '').replace(/\s+/g, '')).join(' ')}\n` : ''}`);
    fs.writeFileSync(path.join(outDir, 'alt.md'), draft.cards.map((c, i) => `${i + 1}. ${bare(c.title)}。${plain(c.takeaway || c.lead || '')}`).join('\n') + '\n');
  }
  fs.writeFileSync(path.join(outDir, 'qa.json'), JSON.stringify({ form: 'knowledge-cards', look, theme: look === 'print' ? theme : null, ratio, size: `${W * S}×${H * S}`, count, errors: 0, warnings: issues.map(([, m]) => m) }, null, 2) + '\n');
  console.log(`✓ ${files.length} 张 ${W * S}×${H * S}：${path.join(outDir, files[0])} …${pick ? '' : `\n  总览：${path.join(outDir, 'overview.jpg')}\n  发帖文案：${path.join(outDir, 'caption.md')}`}`);
}
console.log(`\n版面检查：${bad} 个错误，${issues.length - bad} 个提示。`);
process.exitCode = bad ? 1 : 0;
