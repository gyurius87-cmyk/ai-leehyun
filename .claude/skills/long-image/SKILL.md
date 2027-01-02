---
name: long-image
description: 长图：改写稿 content.json → 手机长图（1080 宽单栏，每节配图表和数据面板，附执行清单，页数由内容决定）。发 X 时用 --x 出分屏版：把手机长图在内容之间切成 1080 宽、最高 2048 的分屏，X 不再压缩，内容和手机长图一样全；--x text 出文字版：以文字为主的一条。另有图解手册：article.md → guide.json → 一套带编号的 940×4096 竖图，5 套样式，每张一个主题，开头是占满一屏的主角（书、海报、大数、标本等 8 种），下面有流程图、步骤、表格和可以抄走的句子。13 套主推主题。可以单独用，也可以接在抓取、改写后面。Use when the user wants a 长图, 总结图, 手机长图, X / 推特 / Twitter 长图, 图解手册, 图解指南, 一套编号的教程图, infographic pages from an article or an existing content.json; also to re-render a content.json in another theme (换主题、换风格).
argument-hint: <content.json|目录> [图解手册] [--look 手册样式] [--theme 主题名|a,b|all] [--x | --x text] [--page 1,3] [--out 目录]
allowed-tools: Bash(node ${CLAUDE_SKILL_DIR}/scripts/*)
version: "3.4.0"
---

# 长图（long-image）

> 路径约定：文中的 `${CLAUDE_SKILL_DIR}` 指本 SKILL.md 所在的目录。宿主没有替换这个变量时（命令里原样出现 `${CLAUDE_SKILL_DIR}`），把它换成这个目录的绝对路径再运行；`../<名字>/` 指同级的另一个 skill 目录。

| 要发哪里 | 命令 | 产出 |
|---|---|---|
| 微信、朋友圈、微博 | `long.mjs content.json` | 手机长图 `<主题>/page-01.png …` |
| X（推特） | `long.mjs content.json --x` | **分屏版** `<主题>-x-split/x-01-1.png …`：手机长图切成的分屏，内容一样全 |
| X，想让人直接读文字 | `long.mjs content.json --x text` | **文字版** `<主题>-x/x-01-1.png …`：另写的以文字为主的一条 |
| X、微博，把一套方法拆成几张编号的图 | `guide.mjs <目录>` | **图解手册** `guide/page-01.png …`：每张 940×4096（见第 3 节） |

参数：`$ARGUMENTS`

## 0. 先确定输入
- 图解手册的输入是 `article.md`，不用改写稿，直接看第 3 节。
- 其他长图的输入是 `content.json`（改写稿）。只有文章、链接或视频时，先用 `article-fetch` / `video-transcript` 取原文，再用 `article-rewrite` 写 content.json。
- 工作目录和调用其他能力的方式：`../article2media/references/pipeline.md`。
- 第一次使用先跑 `node ${CLAUDE_SKILL_DIR}/scripts/doctor.mjs`（Node 22+、Chrome）。

## 1. 手机长图
```bash
node ${CLAUDE_SKILL_DIR}/scripts/long.mjs <目录>/content.json                    # 主题取 content.json 的 theme
node ${CLAUDE_SKILL_DIR}/scripts/long.mjs <目录>/content.json --theme midnight   # 指定主题
node ${CLAUDE_SKILL_DIR}/scripts/long.mjs <目录>/content.json --theme all        # 全部主推主题，分目录输出
node ${CLAUDE_SKILL_DIR}/scripts/long.mjs --list                                 # 列出主题
```
- 每页输出 PNG、同名 `.html` 和 `qa.json`，一页大约 4 秒。其他参数：`--page 1,3`、`--scale 2`、`--format jpeg --quality 90`、`--max-height 7600`、`--issue 12`、`--brand brand.json`、`--out 目录`。
- 一页很高（常见 9000–13000 px）是正常的。超过 16000 px 时会自动降低倍数并提示，这时把这一页拆成两页。
- 第一屏的主角写在 content.json 的 `opener`（8 种开场，怎么选见 `../article2media/references/aesthetics.md`）。提示「没有主角」时补上。
- content.json 没写主题、用户也没指定时，按 `../article2media/references/styles.md` 选一个，写进 content.json。
- 有 AI 插画还没生成时会出占位框：用 `article-rewrite` 的 `illustrate.mjs` 生成；生成不了就去掉插画字段。

## 2. 发 X
**手机长图不要直接发 X。** X 把每张图的长边压到 4096，手机 App 默认只给 2048 的版本。1080×9000 的长图到了 X 只剩几百 px 宽，看不清。

### 分屏版 `--x`（默认）
- 把每一页在内容块之间切开，每张 1080 宽、最高 2048，X 会按原样显示。不需要另写内容。
- 优先切在两节之间；标题不和下面的内容分开，图不和图注分开。
- 报「切口」提示时，是某一块（常见是很长的面板或清单）比一张分屏还高、中间没有空隙：把它拆短。
- 张数跟着内容走。X 一帖最多 20 张；超过时渲染结果和 `publish.md` 会列出分帖，第 2 帖起回复上一帖。

### 文字版 `--x text`
- 读者在时间线里直接读文字时用它：故事、访谈、新闻、原话很有力量的文章。
- 先用 `article-rewrite`，按 `../article-rewrite/references/content-schema.md` 的「X 文字版」在 content.json 里另写一份 `x`。没有 `x` 时会报错并说明怎么写。
- 标「原文」的段落和 article.md 逐字核对：只能删句、用「……」省略，不能改字。
- 只出文字版时，content.json 可以只有 `title`、`source` 和 `x`。

### 怎么选
- 用户说发 X、要"X 版"，或原文是 X 链接、用户又没说只发微信 → 手机长图和 `--x` 一起出。
- 用户说"文字为主""图太多" → `--x text`。
- 原文是一套方法、教程或清单，用户要“图解手册”“一套编号的图” → 第 3 节。
- 要在 X 上发单张能收藏的图 → `knowledge-cards`。

发图提醒（交付时告诉用户）：用电脑网页发，或在手机 App「设置 → 数据使用」里打开「高质量图片上传」。图里有照片、视频截图时加 `--format jpeg`：默认的 PNG-8 会让照片出色带。

## 3. 图解手册
一套带编号的竖图，每张讲一个主题：占满第一屏的开场、一句判断、流程图、步骤、表格、可以抄走的句子。适合方法、教程、规则、工具用法；故事、访谈和新闻不适合，用手机长图或文字版。

1. 先读 `${CLAUDE_SKILL_DIR}/references/guide-schema.md` 和 `../article2media/references/aesthetics.md`，再看示例 `${CLAUDE_SKILL_DIR}/examples/guide/guide.json`。
2. 读透 `article.md`，列出能单独成立的主题，一个主题一张。全套选一种样式 `look`，每张按内容选一种开场 `opener`，写成同目录的 `guide.json`。
3. 检查，再出图：
```bash
node ${CLAUDE_SKILL_DIR}/scripts/guide.mjs <目录> --check      # 只查内容：字段、原文摘录、数字
node ${CLAUDE_SKILL_DIR}/scripts/guide.mjs <目录>              # 出图 → <目录>/guide/
node ${CLAUDE_SKILL_DIR}/scripts/guide.mjs --blocks            # 列出积木；--looks 样式，--openers 开场，--icons 图标
node ${CLAUDE_SKILL_DIR}/scripts/guide.mjs <目录> --look atlas --out <目录>/guide-atlas   # 换一种样式再出一份
```
4. 按报告改 `guide.json`，直到 0 个错误。再按 aesthetics.md 第 7 节逐张看图：缩小后认不认得出主角，线有没有连对，图注和图是不是一回事，有没有哪一块太空。

- 大小固定 940×4096，正好是 X 保留的最长边，原图不会被缩小。`--scale 2` 出两倍大小，只适合自己存或打印，不要发 X。
- X 手机 App 默认先显示 2048 的版本，字会偏小，读者点开后要选载入 4K 原图才最清楚。交付时把这点告诉用户。在意不放大就能读的，改用分屏版 `--x`。
- 样式有 5 套：`poster`、`blocks`、`atlas`、`blueprint`、`mono`，不用长图主题。旧手册没写 `look` 时仍按原来的样子出图。
- 流程图多半是你归纳的，不是原文的图。交付时说明哪些图是你画的。

## 4. 检查与修正
出图、发现问题、改 content.json、再出图，算一轮；通常 1–2 轮。只跑 check.mjs 不算。
1. ✗（图内溢出、文字截断、元素重叠、图片加载失败）必须修：缩短图内文字、减少项目，或换一种图。⚠「末行只剩一个字」给那句话增减两三个字；⚠「页面过高」拆成两页。
2. **亲眼看图**：用 Read 打开每张 PNG，按 aesthetics.md 第 7 节看。再看图能不能一眼看懂、图和图注是不是一回事、有没有哪节太空或太挤。
3. 只改 `content.json`（写法见 `../article-rewrite/references/content-schema.md`、`figures.md`）或 `guide.json`，然后重新渲染。不要手改 HTML。

## 5. 交付
- 每张图的绝对路径，说清哪个目录发哪里；
- 一行大纲（每页的 part）、用的主题和理由、怎么换：`--theme 名称` 不需要重写内容（图解手册用 `--look`）；
- 图解手册：`overview.jpg` 和每张 PNG 的路径、每张的标题、`caption.md` 里的发帖文案；
- 出了 X 版时：张数和分帖（照渲染结果贴出），以及上面的发图提醒；
- 需要用户留意的地方（未核对的数字、抓取不全的段落、剩下的提示）。
