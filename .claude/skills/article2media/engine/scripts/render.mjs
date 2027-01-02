#!/usr/bin/env node
// Long pages: content.json (改写稿) → phone-width pages, or strips that X shows at full width.
//
//   node render.mjs <content.json> [--theme 名称|a,b|all] [--x | --x text] [--page 1,2] [--out DIR] [--check]
//   node render.mjs --list            # list themes
//
//   （默认）    手机长图：单栏，1080 px 宽，页数由内容定      → <dir>/<theme>/page-01.png …
//   --x        X 分屏版：手机长图逐页切成 1080 宽、高不超过 2048 的分屏 → <dir>/<theme>-x-split/x-01-1.png …
//   --x text   X 文字版：content.json 的 "x"，以文字为主的一条      → <dir>/<theme>-x/x-01-1.png …
// 主题：--theme 优先；不传时用 content.json 的 "theme"；都没有时用 editorial。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { spawnSync } from 'node:child_process';
import { validate } from './lib/validate.mjs';
import { buildPage, buildX, X_KINDS } from './lib/layout-long.mjs';
import { loadBrand, resolveBrand, brandCss } from './lib/brand.mjs';
import { findSource, isShort, sourceChecks, xVerbatimChecks } from './lib/source-check.mjs';
import { resolveIllustrations, resolveImageFigures } from './lib/illustrations.mjs';
import { qaInPage } from './lib/qa.mjs';
import { lookIssues, measureLook } from './lib/aesthetics.mjs';
import { launchBrowser } from './lib/chrome.mjs';
import { X_SPLIT, X_STRIP, X_TEXT, measureCuts, planStrips, groupPosts, stripName, parseStripName } from './lib/x-strips.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const THEMES_DIR = path.join(ROOT, 'themes');
const readCss = (name) => fs.readFileSync(path.join(ROOT, 'layouts', name), 'utf8');
const COMPONENTS_CSS = readCss('components.css');

// `--x` = the phone pages as strips; `--x text` = the text-first draft. `--x full` was the strips' name before 3.0.
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const v = argv[i] === '--x' && ['text', 'full', 'split'].includes(argv[i + 1]) ? argv[i + 1] : argv[i].match(/^--x=(text|full|split)$/)?.[1];
  if (v) argv.splice(i, argv[i] === '--x' ? 2 : 1, v === 'text' ? '--x-text' : '--x');
}
let opt, positionals;
try {
  ({ values: opt, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      theme: { type: 'string', short: 't' },
      out: { type: 'string', short: 'o' },
      scale: { type: 'string', default: '2' },
      format: { type: 'string', default: 'png' },
      quality: { type: 'string', default: '90' },
      page: { type: 'string' },
      'max-height': { type: 'string' },
      x: { type: 'boolean', default: false },
      'x-text': { type: 'boolean', default: false },
      issue: { type: 'string' },
      brand: { type: 'string' },
      check: { type: 'boolean', default: false },
      'html-only': { type: 'boolean', default: false },
      list: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h' },
    },
  }));
} catch (e) {
  console.error(`[render] ${e.message}`);
  process.exit(2);
}

// themes/catalog.json splits the themes into the main set (listed, recommended, what "all" means) and
// legacy ones, which still render by name and point at the main theme that replaces them.
const CATALOG = JSON.parse(fs.readFileSync(path.join(THEMES_DIR, 'catalog.json'), 'utf8'));
function listThemes() {
  return fs
    .readdirSync(THEMES_DIR)
    .filter((f) => f.endsWith('.css'))
    .map((f) => {
      const css = fs.readFileSync(path.join(THEMES_DIR, f), 'utf8');
      const desc = css.match(/^\/\*\s*[\w-]+\s*\|\s*([\s\S]*?)\*\//)?.[1]?.trim() || '';
      const name = f.replace(/\.css$/, '');
      return { name, desc, legacy: CATALOG.legacy[name] || '' };
    })
    .sort((a, b) => !!a.legacy - !!b.legacy || CATALOG.main.indexOf(a.name) - CATALOG.main.indexOf(b.name) || a.name.localeCompare(b.name));
}

if (opt.list) {
  const all = listThemes();
  for (const t of all.filter((x) => !x.legacy)) console.log(`${t.name.padEnd(12)} ${t.desc}`);
  console.log(`\n经典主题（仍可按名字使用，不再主推）：`);
  for (const t of all.filter((x) => x.legacy)) console.log(`${t.name.padEnd(12)} ${t.desc.split('：')[0]}　→ 建议改用 ${t.legacy}`);
  process.exit(0);
}
const CLI = process.env.A2M_CLI || 'render.mjs';
if (opt.help || !positionals[0]) {
  console.error(`用法：node ${CLI} <content.json> [--x | --x text] [--theme 名称|a,b|all] [--page 1,2] [--out 目录] [--check] [--list]`);
  process.exit(opt.help ? 0 : 2);
}
if (opt.x && opt['x-text']) { console.error('[render] --x 和 --x text 分两次运行'); process.exit(2); }

const contentPath = path.resolve(positionals[0]);
if (!contentPath.endsWith('.json')) {
  console.error('[render] 长图的输入是 content.json：先用 article-rewrite 把文章改写成 content.json');
  process.exit(2);
}
let content;
try {
  content = JSON.parse(fs.readFileSync(contentPath, 'utf8'));
} catch (e) {
  console.error(`[render] 无法读取 ${contentPath}：${e.message}`);
  process.exit(1);
}
const brand = resolveBrand({ ...loadBrand({ file: opt.brand, dir: path.dirname(contentPath) }), ...(content?.brand || {}) }, { issue: opt.issue ?? content?.issue });

// ---- validate ----
// X versions (why and how: lib/x-strips.mjs). xPage: every phone page cut into strips. xText: the X draft as one column.
const xPage = opt.x, xText = opt['x-text'];
const source = findSource(path.dirname(contentPath));
const { errors, warnings, info } = validate(content, { x: xText, short: !!source && isShort(source.text) });
// Compared with the article it was written from (article.md next to content.json): numbers, voice, pictures.
if (source && (Array.isArray(content?.pages) || xText)) warnings.push(...sourceChecks(content, source.text, { brand, xOnly: !Array.isArray(content.pages) }));
// The X draft's excerpts are marked 原文: each must be in the article as written (cuts only).
if (content?.x?.blocks) {
  if (source) { const v = xVerbatimChecks(content, source.text); errors.push(...v.errors); warnings.push(...v.warnings); }
  else if (xText && content.x.blocks.some((b) => b && 'quote' in b)) warnings.push('x: 没找到同目录的 article.md，标「原文」的段落没法核对是否和原文一字不差');
}
for (const m of Array.isArray(content?.pages) || content?.x?.blocks ? resolveImageFigures(content, path.dirname(contentPath)) : []) errors.push(`${m.where}：找不到图片文件 ${m.src}（本地图片的路径相对 content.json 所在目录）`);
if (warnings.length) {
  console.log(`⚠ 内容提示（${warnings.length}）：`);
  for (const w of warnings) console.log('  - ' + w);
}
if (errors.length) {
  console.log(`✗ 内容错误（${errors.length}），请修正 ${path.basename(contentPath)}：`);
  for (const e of errors) console.log('  - ' + e);
  if (opt.check) console.log(`\n内容检查：${errors.length} 个错误，${warnings.length} 个提示。`);
  process.exit(1);
}
const nSec = (content.pages || []).reduce((a, p) => a + p.sections.length, 0);
const formDesc = xPage ? 'X 分屏版（手机长图逐页切成 1080 宽、高不超过 2048 的分屏）'
  : xText ? `X 文字版（${X_KINDS[content.x?.kind]?.zh || ''}，约 ${info.xChars ?? 0} 字）` : '手机长图（1080 宽）';
console.log(`✓ ${path.basename(contentPath)} 校验通过：${content.pages ? `${content.pages.length} 页，${nSec} 节` : '只有 X 稿'}，版式：${formDesc}`);
if (opt.check) {
  if (warnings.length) console.log(`还有 ${warnings.length} 条提示：逐条处理到 0，再出图。`);
  else console.log(`脚本查不了、要你自己看一遍的：
  - 每个 heading 是一个判断或动作，不是话题名；
  - 正文转述作者用"他说 / 她认为 / 作者说"（不确定性别就用名字或"作者"），你自己归纳的面板标题写"· 编者归纳"。`);
  if (!source) console.log('（没找到同目录的 article.md，跳过了和原文的比对：数字来源、配图、人称。）');
  console.log(`\n内容检查：0 个错误，${warnings.length} 个提示。`);
  process.exit(0);
}

// ---- themes ----
const available = listThemes().map((t) => t.name);
const contentTheme = typeof content.theme === 'object' && content.theme ? content.theme.long : content.theme;
const themeArg = opt.theme || contentTheme || 'editorial';
const themes = themeArg === 'all' ? CATALOG.main : themeArg === 'legacy' ? Object.keys(CATALOG.legacy) : themeArg.split(',').map((s) => s.trim()).filter(Boolean);
for (const t of themes) {
  if (!available.includes(t)) {
    console.error(`[render] 没有主题 "${t}"。可用：${available.join(', ')}`);
    process.exit(2);
  }
}
if (!opt.theme) console.log(`主题：${themes.join(', ')}${contentTheme ? '（content.json 指定）' : '（默认）'}`);

const scale = Math.max(1, Math.min(4, Number(opt.scale) || 2));
const format = opt.format === 'jpeg' || opt.format === 'jpg' ? 'jpeg' : 'png';
const ext = format === 'jpeg' ? 'jpg' : 'png';
const quality = Number(opt.quality);
if (xText && opt.page) { console.error('[render] X 文字版是一整条，不分页：--page 用于手机长图和 --x'); process.exit(2); }
const X_MB = 5;
const longW = 540;
const maxHeight = Number(opt['max-height']) || (xPage || xText ? 1e6 : 7600);
const pageFilter = opt.page ? new Set(opt.page.split(',').map((n) => Number(n.trim()))) : null;
const baseOut = path.resolve(opt.out || path.dirname(contentPath));
const outDirFor = (theme) => (themes.length > 1 || !opt.out ? path.join(baseOut, `${theme}${xText ? '-x' : xPage ? '-x-split' : ''}`) : baseOut);

async function renderLong(browser, theme, themeCss, nAcc, outDir, report) {
  const layoutCss = COMPONENTS_CSS + '\n' + readCss('long.css') + '\n' + readCss('long-mobile.css') + (content.opener ? '\n' + readCss('openers.css') : '');
  const first = report.length;
  const xCounts = []; // X: strips per rendered page
  for (let pi = 0; pi < content.pages.length; pi++) {
    if (pageFilter && !pageFilter.has(pi + 1)) continue;
    const name = `page-${String(pi + 1).padStart(2, '0')}`;
    const htmlPath = path.join(outDir, `${name}.html`);
    fs.writeFileSync(htmlPath, buildPage(pi, { content, brand, themeCss, layoutCss, nAcc }));
    const entry = { theme, label: `第 ${pi + 1} 页`, html: htmlPath };
    let entries = [entry];
    if (browser) {
      const page = await browser.newPage();
      try {
        await page.setViewport(longW, 1600, xPage ? X_STRIP.scale : scale);
        await page.goto(pathToFileURL(htmlPath).href);
        const fontStatus = await page.settle(25000);
        const qa = await page.evaluate(qaInPage, { maxHeight });
        const seen = await page.evaluate(`(${measureLook})({ root: document.querySelector('.page'), width: ${longW} })`);
        for (const msg of lookIssues(seen, { first: pi === 0 && !!content.opener })) qa.issues.push({ level: 'warn', where: '观感', msg });
        if (fontStatus === 'timeout') qa.issues.push({ level: 'warn', where: '字体', msg: '等待网络字体超时，部分文字可能使用了回退字体' });
        if (xPage) {
          entries = await renderStrips(page, qa, pi, entry, outDir, X_SPLIT);
          xCounts.push({ page: pi + 1, n: entries.length });
        } else {
          // Chrome cannot capture more than ~16000 device px in one image: a taller page is captured at a lower scale.
          const shot = Math.min(scale, Math.floor((16000 / qa.height) * 100) / 100);
          if (shot < scale) qa.issues.push({ level: 'warn', where: '整页', msg: `页面太高，按 ${shot} 倍输出（宽 ${Math.round(qa.width * shot)}px）：拆成两页可恢复 ${scale} 倍清晰度` });
          await page.setViewport(qa.width, qa.height, shot);
          const buf = await page.screenshot({ clip: { x: 0, y: 0, width: qa.width, height: qa.height }, format, quality });
          const imgPath = path.join(outDir, `${name}.${ext}`);
          fs.writeFileSync(imgPath, buf);
          Object.assign(entry, { image: imgPath, size: `${Math.round(qa.width * shot)}×${Math.round(qa.height * shot)}`, kb: Math.round(buf.length / 1024), issues: qa.issues });
        }
      } finally {
        await page.close();
      }
    }
    report.push(...entries);
  }
  if (xPage && xCounts.length && report.length > first) {
    report[report.length - 1].posts = groupPosts(xCounts).map((p, i) => `第 ${i + 1} 帖 ${p.length} 张：${p.map((s) => stripName(s.page, s.k).replace(/\.png$/, '')).join('、')}`);
  }
}

// X: capture the page strip by strip and save PNG-8 — X keeps PNG-8 as uploaded, other PNGs over 900 px become
// q85 JPEGs; over 5 MB → JPEG. A cut through a narrow gap gets a little more room above / below it. That band is
// captured from the page itself with everything hidden except the containers the cut runs through, so a textured
// or gradient background (paper grain, grid, a card's fill) simply continues.
const hasFfmpeg = (() => { try { return spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0; } catch { return false; } })();
const BAND_CSS = '.page *{visibility:hidden!important}.page [data-xa],.page [data-deco],.page [data-deco] *{visibility:visible!important}';
async function backgroundBand(page, pid, y, width, height) {
  await page.evaluate(({ pid, css }) => {
    const root = document.querySelector('.page') || document.body;
    for (let e = (pid && document.querySelector(`[data-xcut="${pid}"]`)) || root; e && e !== document.body; e = e.parentElement) e.setAttribute('data-xa', '');
    const st = document.createElement('style');
    st.id = 'x-band';
    st.textContent = css;
    document.head.appendChild(st);
  }, { pid, css: BAND_CSS });
  try {
    return await page.screenshot({ clip: { x: 0, y, width, height }, format: 'png' });
  } finally {
    await page.evaluate(() => { document.getElementById('x-band')?.remove(); for (const e of document.querySelectorAll('[data-xa]')) e.removeAttribute('data-xa'); });
  }
}
async function renderStrips(page, qa, pi, entry, outDir, cfg) {
  const S = cfg.scale, MB = X_MB * 1024 * 1024;
  const { cands } = await page.evaluate(measureCuts);
  const strips = planStrips(qa.height, cands, cfg);
  const out = [];
  for (let k = 0; k < strips.length; k++) {
    const s = strips[k];
    const e = { theme: entry.theme, label: `${entry.label} · ${k + 1}/${strips.length}`, html: entry.html, issues: k ? [] : [...qa.issues] };
    const clip = { x: 0, y: s.y0, width: qa.width, height: s.y1 - s.y0 };
    const top = Math.round(s.padTop * S), bot = Math.round(s.padBot * S);
    let imgPath = path.join(outDir, stripName(pi + 1, k + 1, ext));
    let buf = await page.screenshot({ clip, format: hasFfmpeg ? 'png' : format, quality: hasFfmpeg ? undefined : quality });
    if (hasFfmpeg) {
      const base = path.join(outDir, `.${path.basename(imgPath)}`);
      const parts = [];
      if (top) { fs.writeFileSync(`${base}.top.png`, await backgroundBand(page, s.pidTop, s.y0 - s.padTop, qa.width, s.padTop)); parts.push(`${base}.top.png`); }
      fs.writeFileSync(`${base}.mid.png`, buf);
      parts.push(`${base}.mid.png`);
      if (bot) { fs.writeFileSync(`${base}.bot.png`, await backgroundBand(page, s.pidBot, s.y1, qa.width, s.padBot)); parts.push(`${base}.bot.png`); }
      const graph = (parts.length > 1 ? `${parts.map((_, i) => `[${i}]`).join('')}vstack=${parts.length}` : '[0]null')
        + (format === 'png' ? ',split[a][b];[a]palettegen=max_colors=256:stats_mode=full[p];[b][p]paletteuse=dither=none' : '');
      const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...parts.flatMap((f) => ['-i', f]), '-filter_complex', graph, ...(format === 'jpeg' ? ['-q:v', '2'] : []), imgPath]);
      if (r.status === 0) buf = fs.readFileSync(imgPath);
      else e.issues.push({ level: 'warn', where: '格式', msg: `ffmpeg 处理失败，保留原截图：${String(r.stderr || '').trim().split('\n').pop()}` });
      for (const f of parts) fs.rmSync(f, { force: true });
    } else if (k === 0 && format === 'png') {
      e.issues.push({ level: 'warn', where: '格式', msg: '没有 ffmpeg：没转成 PNG-8（X 可能把它转成 JPEG，字边略糊），切口处也没补边距' });
    }
    if (buf.length > MB) {
      for (const q of [92, 86, 80]) {
        buf = await page.screenshot({ clip, format: 'jpeg', quality: q });
        if (buf.length <= MB) break;
      }
      if (imgPath.endsWith('.png')) { fs.rmSync(imgPath, { force: true }); imgPath = imgPath.replace(/\.png$/, '.jpg'); }
      e.issues.push({ level: buf.length > MB ? 'error' : 'warn', where: '大小', msg: `超过 X 的 ${X_MB} MB 上限，改存 JPEG（${Math.round(buf.length / 1024)} KB）` });
    }
    fs.writeFileSync(imgPath, buf);
    const isPng = buf.readUInt32BE(0) === 0x89504e47;
    const w = isPng ? buf.readUInt32BE(16) : Math.round(qa.width * S);
    const h = isPng ? buf.readUInt32BE(20) : Math.round(clip.height * S);
    if (h > cfg.maxPx) e.issues.push({ level: 'error', where: '尺寸', msg: `高 ${h}px，超过 X 的 ${cfg.maxPx}px：X 会把它压窄，字就糊了` });
    if (k < strips.length - 1 && s.level === 0) e.issues.push({ level: 'warn', where: '切口', msg: `底部从「${s.box}」中间切开（这一块比一张图还高，中间没有空隙）：把它拆短一些` });
    if (k < strips.length - 1 && s.level === -1) e.issues.push({ level: 'warn', where: '切口', msg: '底部是强行切开的，可能切到了文字：这一块太长，拆短一些' });
    Object.assign(e, { image: imgPath, size: `${w}×${h}`, kb: Math.round(buf.length / 1024) });
    out.push(e);
  }
  // Remove this page's strips left by an earlier run that cut it into more pieces (or saved one as JPEG),
  // so the folder and the posting order never offer an outdated strip.
  const written = new Set(out.map((e) => path.basename(e.image)));
  for (const f of fs.readdirSync(outDir)) {
    const p = parseStripName(f);
    if (p && p.page === pi + 1 && !written.has(f)) fs.rmSync(path.join(outDir, f));
  }
  return out;
}

// X text version: the X draft as one continuous page, cut into strips about a phone screen tall.
async function renderX(browser, theme, themeCss, nAcc, outDir, report) {
  const layoutCss = [COMPONENTS_CSS, readCss('long.css'), readCss('long-mobile.css'), readCss('long-x.css')].join('\n');
  const htmlPath = path.join(outDir, 'x.html');
  fs.writeFileSync(htmlPath, buildX({ content, brand, themeCss, layoutCss, nAcc }));
  const entry = { theme, label: 'X 文字版', html: htmlPath };
  let entries = [entry];
  if (browser) {
    const page = await browser.newPage();
    try {
      await page.setViewport(X_TEXT.width, 1600, X_TEXT.scale);
      await page.goto(pathToFileURL(htmlPath).href);
      const fontStatus = await page.settle(25000);
      await page.evaluate(() => { window.__xt?.(); window.__hug?.(); });
      const qa = await page.evaluate(qaInPage, { maxHeight });
      const seen = await page.evaluate(`(${measureLook})({ root: document.querySelector('.page'), width: ${X_TEXT.width} })`);
      for (const msg of lookIssues(seen)) qa.issues.push({ level: 'warn', where: '观感', msg });
      if (fontStatus === 'timeout') qa.issues.push({ level: 'warn', where: '字体', msg: '等待网络字体超时，部分文字可能使用了回退字体' });
      entries = await renderStrips(page, qa, 0, entry, outDir, X_TEXT);
      const figs = (content.x?.blocks || []).filter((b) => b && 'figure' in b).length;
      entries[0].note = `以文字为主：约 ${info.xChars ?? 0} 字，${entries.length} 张${figs ? `，用了 ${figs} 个图表` : '，没有图表'}`;
    } finally {
      await page.close();
    }
    // This folder may hold an earlier run's strips (or page-NN.html of a pre-3.0 run): only this run's stay.
    const written = new Set(entries.map((e) => path.basename(e.image || '')));
    for (const f of fs.readdirSync(outDir)) {
      if ((parseStripName(f) && !written.has(f)) || (/^page-\d+\.html$/.test(f) && !fs.existsSync(path.join(outDir, f.replace(/\.html$/, '.png'))))) fs.rmSync(path.join(outDir, f));
    }
    entries.at(-1).posts = groupPosts([{ page: 1, n: entries.length }]).map((p, i) => `第 ${i + 1} 帖 ${p.length} 张：${p.map((s) => stripName(s.page, s.k).replace(/\.png$/, '')).join('、')}`);
  }
  report.push(...entries);
}

const report = [];
let browser;
try {
  if (!opt['html-only']) browser = await launchBrowser();
  for (const theme of themes) {
    const themeCss = fs.readFileSync(path.join(THEMES_DIR, `${theme}.css`), 'utf8') + brandCss(brand);
    const nAcc = Math.max(1, new Set(themeCss.match(/--accent-\d+\s*:/g) || []).size);
    const outDir = outDirFor(theme);
    fs.mkdirSync(outDir, { recursive: true });
    // AI illustrations: point each one at this theme's cached image (or another theme's, or a placeholder).
    const ill = resolveIllustrations(content, theme, path.dirname(contentPath));
    const before = report.length;
    await (xText ? renderX : renderLong)(browser, theme, themeCss, nAcc, outDir, report);
    const illIssues = [
      ...ill.missing.map((m) => ({ level: 'warn', where: m.where, msg: 'AI 插画还没生成，图里是占位框：先运行 article-rewrite 的 illustrate.mjs' })),
      ...ill.borrowed.map((b) => ({ level: 'warn', where: b.where, msg: `借用了 ${b.from} 主题的插画；要画风一致，运行 article-rewrite 的 illustrate.mjs --theme ${theme}` })),
    ];
    if (illIssues.length && report[before]) (report[before].issues ||= []).push(...illIssues);
  }
} catch (e) {
  console.error('[render] 失败：' + e.message);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
}

// ---- report ----
let nErr = 0, nWarn = 0;
for (const r of report) {
  const sizeNote = r.size ? `  (${r.size}${/张图/.test(r.size) ? '' : 'px'}, ${r.kb} KB)` : '';
  console.log(`\n[${r.theme}] ${r.label} → ${r.image || r.html}${sizeNote}`);
  if (r.note) console.log(`  ${r.note}`);
  if (r.posts) console.log(`  发帖分组（X 每帖最多 ${X_STRIP.perPost} 张，第 2 帖起回复自己接成线程）：\n${r.posts.map((p) => '    ' + p).join('\n')}`);
  for (const i of r.issues || []) {
    if (i.level === 'error') nErr++; else nWarn++;
    console.log(`  ${i.level === 'error' ? '✗' : '⚠'} ${i.where}：${i.msg}`);
  }
}
if (report.length) {
  const qaPath = path.join(path.dirname(report[0].html), 'qa.json');
  fs.writeFileSync(qaPath, JSON.stringify(report, null, 2));
  console.log(`\n版面检查：${nErr} 个错误，${nWarn} 个提示。${nErr ? '错误必须修复后重新渲染。' : ''}`);
}
// Exit explicitly: a half-closed DevTools socket can otherwise keep the event loop alive after Chrome quits.
// Wait for stdout to drain first (pipes are asynchronous on macOS).
process.stdout.write('', () => process.exit(process.exitCode ?? 0));
