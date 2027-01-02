# 能力怎么拼起来（所有 skill 共用）

article2media 由 6 个能力组成，每个都是独立的 skill，装在同一个 skills 目录里，共用 `article2media/engine/`（脚本、主题、版式）。能力之间不互相调用代码，**只通过同一个工作目录里的文件交接**。

## 1. 工作目录与交接文件

一篇原文一个目录，默认 `./article2media-out/<slug>/`：

```
article2media-out/<slug>/
├── article.md            原文：article-fetch 抓的、video-transcript 转的逐字稿、或用户粘贴后你写的
├── meta.json             抓取信息
├── transcript/           视频才有：时间轴 segments.md
├── content.json          改写稿（article-rewrite）：给长图；里面的 x 给 X 文字版
├── cards.json            知识卡片的内容（knowledge-cards）
├── guide.json            图解手册的内容（long-image）
├── posters.json          图文海报的内容（social-posters）
├── illustrations/        AI 插画缓存
├── <主题>/               手机长图
├── <主题>-x-split/       X 分屏版
├── <主题>-x/             X 文字版
├── guide/                图解手册、overview.jpg、caption.md
├── cards-<外观>-<比例>/   知识卡片、overview.jpg、caption.md
├── posters/              图文海报、overview.jpg、caption.md、alt.md
├── publish.md            发布清单（batch.mjs checklist）
└── publish.json          发布记录（stats.mjs add）
```

| 文件 | 谁产出 | 谁使用 |
|---|---|---|
| `article.md` | 抓取、视频转文字 | 改写、知识卡片、图文海报；核对数字和摘录 |
| `content.json` | 改写 | 长图 |
| `cards.json` | 知识卡片 | 知识卡片、发布清单 |
| `guide.json` | 长图（图解手册） | 图解手册、发布清单 |
| `posters.json` | 图文海报 | 图文海报、发布清单 |

`article.md` 开头有 front matter（`title`、`author`、`platform`、`date`、`url`…）。用户直接粘贴正文时，你自己写：front matter 加 `title`、`author`、`platform`、`date`，正文第一行 `# 标题`，其余原样粘贴。

原文是外文时，改写稿和卡片直接写成中文；作者的原话译成中文要标明，专有名词保留原文。

## 2. 调用别的能力

- 能用 Skill 工具就直接调用它。插件安装时名字带前缀，例如 `article2media:article-rewrite`；单独安装时就是 `article-rewrite`。
- 不能时，读 `<skills 目录>/<名字>/SKILL.md`（与当前 skill 同级的目录）并照做；那份文档里的 `${CLAUDE_SKILL_DIR}` 指那个 skill 自己的目录。

| 名字 | 能力 |
|---|---|
| `article-fetch` | 文章抓取 |
| `video-transcript` | 视频转文字 |
| `article-rewrite` | 改写（总结） |
| `long-image` | 长图、图解手册 |
| `knowledge-cards` | 知识卡片 |
| `social-posters` | 图文海报 |

已经有的交接文件不要重做：目录里已有 `article.md` 就不重新抓；已有 `content.json` / `cards.json` / `guide.json` / `posters.json` 时换主题、换外观不重写。

## 3. 主题与品牌

- **主题**：用户指定了就用指定的；没指定时按 `styles.md`（与本文同目录）的选择指南挑一个，交付时一句话说明理由。主题写进 `content.json` 的 `theme`。知识卡片的外观是另一套（手写、马克笔、黑板、精排），只有精排用主题；图解手册用自己的 5 套样式（`guide.json` 的 `look`）；图文海报每种类型有自己的 3 套配色（`palette`）。
- **第一屏**：各种成品的开场、颜色和看图方法都按 `aesthetics.md`（与本文同目录）。
- **品牌**：页脚的品牌名、@handle、栏目名依次读 `content.json` / `cards.json` 的 `brand` → `--brand <文件>` → 与输入同目录的 `brand.json` → 当前目录的 `article2media.brand.json` → `~/.config/article2media/brand.json`。格式：`{"name": "Founder Notes", "handle": "@you", "series": "实战手册", "editor": "编者"}`，字段都可选。还可以带 `avatar`（头像，路径相对 brand.json）、`tagline`（一行介绍）、`accent`（品牌色，替换主题的第一个主色）、`issue`（期号）。用户第一次提到想要自己的品牌时，帮他创建最后一个文件。

## 4. 通用约定

- 第一次使用时运行一次环境检查（各 skill 的 `doctor.mjs`）：需要 Node 22+ 和任意 Chrome / Chromium。缺的是要用户自己安装的依赖时，把修复建议转告用户，然后停下；其他失败先自己排查、重试一次。
- 脚本输出 `✓ / ⚠ / ✗`，最后一行是「版面检查：N 个错误，M 个提示」。✗ 必须修完；有 ✗ 时退出码非零。
- 图里不写制作说明、免责声明和检查结果（来源署名除外），这些写在交付回复里。
- 交付时给出每个产物的绝对路径。

## 5. 批量与发布记录

这两个脚本在 `article2media/scripts/`，不属于任何一个能力，只读写工作目录里的文件：

| 脚本 | 做什么 | 读 | 写 |
|---|---|---|---|
| `batch.mjs init / status / next` | 一批链接的抓取、队列和状态 | 每个工作目录里有什么（`article.md`、`content.json`、`cards.json`、`guide.json`、`posters.json`、各产物的 `qa.json`、`publish.json`） | `article2media-out/batches/<批次>/queue.json`、`queue.md` |
| `batch.mjs checklist <批次 或 工作目录>` | 发布清单 | `cards.json`、`guide.json`、`posters.json`、`content.json`（`publish.titles`）、产物目录 | `<工作目录>/publish.md` |
| `stats.mjs add / list` | 记一条发布和它的数据 | `content.json`、`cards.json`、产物目录（自动识别形式、主题或外观、张数、标题） | `<工作目录>/publish.json` |
| `stats.mjs report` | 跨所有工作目录汇总 | 每个 `publish.json` | `article2media-out/stats-report.md` |

- 队列状态每次都从磁盘重新计算（`status` / `next`），`queue.md` 不要手改；队列里只有"跳过"和"已确认"是人为标记。
- `publish.json`：`{"version": 1, "posts": [{"id": "xhs-1", "platform": "xhs", "url": "…", "published_at": "2026-11-11", "form": "knowledge-cards", "theme": "pen", "ratio": "3:4", "count": 9, "title": "…", "output": "cards-pen-3x4", "snapshots": [{"date": "2026-11-12", "views": 1200, "likes": 80, "saves": 150, "comments": 9, "shares": 12, "follows": 5}]}]}`。数据字段都可选；同一天再记一次会覆盖那天的快照。
- 用法和什么时候问用户，见 `article2media/SKILL.md` 的「批量」「发布之后」。
