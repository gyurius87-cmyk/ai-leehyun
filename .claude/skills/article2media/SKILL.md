---
name: article2media
description: 把文章或视频做成中文视觉内容的总入口，四种成品：手机长图（含图解手册）、X 长图（分屏版 / 文字版）、知识卡片（课堂笔记或 16 种结构卡）、图文海报（锐评榜、数据故事、一图一理、年历、照片海报等 14 种，一张图讲一件事）。把 6 个可单独使用的能力串起来：文章抓取、视频转文字、改写（总结）、长图、知识卡片、图文海报。输入：X/Twitter 长文与线程、网页、微信公众号、本地 Markdown、粘贴的正文；抖音、YouTube、B 站链接、本地视频/音频、.srt/.vtt。另有批量处理、发布清单和发布数据记录。Use when the user gives an article, URL, long post, video link or file and wants it turned into 总结图, 长图, X 长图, 图解手册, 知识卡片, 课堂笔记, 手写笔记, 手写图解笔记, 小红书图文, 图文海报, 锐评榜 — or wants several of them (一键、组合、全套、一稿多发) — e.g. "把这篇文章做成图", "做成长图和知识卡片", "把这个抖音视频做成小红书", "这几篇都做成 X 长图".
argument-hint: <url|视频链接|文件|粘贴的正文> [长图|X|图解手册|知识卡片|图文海报] [--style 主题名|all] [--look pen|marker|chalk|print] [--ratio 3:4|4:5|1:1|9:16] [--illustrate] [--verify]
allowed-tools: Bash(node ${CLAUDE_SKILL_DIR}/engine/scripts/doctor.mjs), Bash(node ${CLAUDE_SKILL_DIR}/scripts/*), Bash(node ${CLAUDE_SKILL_DIR}/../article-fetch/scripts/*), Bash(node ${CLAUDE_SKILL_DIR}/../video-transcript/scripts/*), Bash(node ${CLAUDE_SKILL_DIR}/../article-rewrite/scripts/*), Bash(node ${CLAUDE_SKILL_DIR}/../long-image/scripts/*), Bash(node ${CLAUDE_SKILL_DIR}/../knowledge-cards/scripts/*), Bash(node ${CLAUDE_SKILL_DIR}/../social-posters/scripts/*)
version: "3.4.0"
---

# article2media：推荐组合

> 이 저장소에서는 결과물을 한국어로 만든다. 먼저 `KOREAN.md` 를 읽는다.

> 路径约定：文中的 `${CLAUDE_SKILL_DIR}` 指本 SKILL.md 所在的目录。宿主没有替换这个变量时（命令里原样出现 `${CLAUDE_SKILL_DIR}`），把它换成这个目录的绝对路径再运行；`../<名字>/` 指同级的另一个 skill 目录。

目标是让读者从图里得到能用的知识，愿意收藏和转发。6 个能力各是一个 skill，可以单独用，也可以组合：

| skill | 能力 | 输入 → 输出 |
|---|---|---|
| `article-fetch` | 文章抓取 | X 长文 / 网页 / 公众号 / 本地文件 → `article.md` |
| `video-transcript` | 视频转文字 | 抖音、YouTube、B 站、本地音视频、.srt/.vtt → `article.md`（逐字稿） |
| `article-rewrite` | 改写（总结） | `article.md` → `content.json`（改写稿） |
| `long-image` | 长图 | `content.json` → 手机长图；`--x` X 分屏版；`--x text` X 文字版。`article.md` → `guide.json` → 图解手册 |
| `knowledge-cards` | 知识卡片 | `article.md` → `cards.json` → 一组卡片、封面和发帖文案 |
| `social-posters` | 图文海报 | `article.md` → `posters.json` → 一张或一组 3:4 海报，14 种 |

能力之间只通过工作目录里的文件交接；交接文件、怎么调用别的能力，都在 `references/pipeline.md`。**开始前先读它。**

## 推荐组合

| 组合 | 用户通常这么说 | 链路 |
|---|---|---|
| **手机长图**（默认） | 做成图、长图、总结图 | 取原文 → 改写 → 长图 |
| **X 长图** | 发 X、推特、X 版 | 取原文 → 改写 → 长图 `--x`（要以文字为主时另写 X 稿，`--x text`） |
| **图解手册** | 图解手册、图解指南、一套编号的教程图 | 取原文 → long-image 写 guide.json → 出图（不用改写稿） |
| **知识卡片** | 知识卡片、手写笔记、手写图解、小红书图文、3:4、速查卡 | 取原文 → knowledge-cards 写 cards.json → 出图 |
| **图文海报** | 海报、锐评榜、从夯到拉、数据图、测试图、金句图、账单、人物志、图鉴、拆解图、路线图、年历、头版 | 取原文 → social-posters 写 posters.json → 出图 |
| **一稿多发** | 全套、长图和卡片都要 | 取原文 → 改写 → 手机长图 + `--x`；同一份原文 → 知识卡片 |
| **视频转图文** | 这个视频做成长图 / 卡片 | 视频转文字 → 同上 |
| **批量** | 一次给多个链接、links.txt | `batch.mjs init` → 逐条按同一规格做 → 发布清单（见「批量」） |

- **取原文**：文章用 `article-fetch`，视频用 `video-transcript`；用户直接粘贴正文时，自己写 `article.md`（见 pipeline.md 第 1 节）。
- **手机长图不要直接发 X**：X 会把它压到几百 px 宽。用户要发 X，或原文是 X 链接、用户又没说只发微信时，同时出 `--x`，交付时说清哪个目录发哪里。
- **长图和卡片分工不同**：长图讲完一整篇；卡片只挑读者以后用得上的几件事，每张单独成立。不要把长图的每一节照搬成一张卡。
- **卡片和海报分工不同**：卡片给读者以后查；海报让读者当场有反应：想争论、想认领、想转给朋友。用户只说“小红书图文”时出知识卡片；内容里有排名、反差大的数字、原话或一句站得住的道理时，告诉用户还可以做哪一种海报。
- **好看靠规则，不靠多写形容词**：四种成品都按 `references/aesthetics.md` 做。第一屏只有一个主角，按内容的形状选开场，颜色只用来区分，出图后缩到手机大小再看一遍。
- 用户要公众号排版、口播视频、翻译、白板、漫画或原文排版时，直接说明 3.0 起不再提供，并说出最接近的做法。

## 流程

1. **环境检查**（本会话第一次）：`node ${CLAUDE_SKILL_DIR}/engine/scripts/doctor.mjs`。缺的是要用户自己安装的依赖时，把修复建议转告用户，然后停下；其他失败先自己排查、重试一次。出图报"字体没有加载"时，建议用户运行一次 `node ${CLAUDE_SKILL_DIR}/scripts/fonts.mjs`（约 80 MB，可加 `--mirror <主机>`）：这是下载，要用户同意再跑。知识卡片的手写字体随包分发，不用下载。
2. **定组合**：按上表直接做，不用先确认。用户没说形式时出手机长图。
3. **依次调用能力**：按 pipeline.md 第 2 节调用每个 skill，照它的 SKILL.md 做完、检查通过（✗ 全部修完），再进入下一步。所有能力用同一个工作目录。
4. **已有的不重做**：同一篇已有 `content.json` / `cards.json` / `guide.json` / `posters.json` 时，换主题、换外观不重写内容。
5. **交付**，按产物分组：
   - 每个产物的绝对路径，说清哪个目录发哪里；
   - 用了哪个主题或外观（你选的就一句话说明理由），以及怎么换；
   - 知识卡片和图文海报贴出推荐文字、标题候选和标签；
   - 需要用户留意的地方：未核对的数字、抓取不全的段落、识别可能出错的专有名词；
   - 最后加一句："发布后把链接和数据告诉我，我记下来"（见「发布之后」）。

## 批量

用户一次给多个链接（或一个 links.txt）时用。规格整批固定，脚本管抓取、队列和状态，**改写和出图仍由你一条一条按各能力的 SKILL.md 做**。

```bash
node ${CLAUDE_SKILL_DIR}/scripts/batch.mjs init links.txt --name 本周 --spec "long,x,cards:3:4"   # 也可以直接写几个链接；--theme 整批固定主题
node ${CLAUDE_SKILL_DIR}/scripts/batch.mjs next 本周        # 下一条内容 + 确切的下一步（能直接跑的会给出命令）
node ${CLAUDE_SKILL_DIR}/scripts/batch.mjs status 本周      # 从磁盘重新计算状态，更新看板 queue.md
node ${CLAUDE_SKILL_DIR}/scripts/batch.mjs checklist 本周   # 给做完的每一条写发布清单 publish.md
```

1. **init**：`--spec` 按用户说的定（`long` 手机长图、`x` X 分屏版、`x-text` X 文字版、`guide` 图解手册、`cards[:比例]` 知识卡片、`posters` 图文海报；没说就是 `long`）。已抓过的链接自动跳过（`--refetch` 重抓），视频链接记为"待转写"，不会让整批失败。用户说了自己打算几点发，才写 `--schedule "xhs=周二 20:00"`；不要替用户编发布时间。
2. **循环**：运行 `next` → 照它说的做这一步（改写用 `article-rewrite`，卡片内容用 `knowledge-cards` 写，手册内容用 `long-image` 写，海报内容用 `social-posters` 写，出图用对应能力，检查的 ✗ 修完）→ 再运行 `next`。**一次只做一条内容**，做完一条再做下一条；主题没固定时每篇各自按 styles.md 选。
3. **停下来问用户，不要自己决定**：`next` 末尾列出的"等用户确认"的条目——抓取失败（换链接、粘贴正文，或 `skip`）、正文偏短或疑似付费墙（看一眼 `article.md`，确认内容完整才 `confirm`，否则请用户粘贴正文）。其余条目照常做完，最后一起问，不要让一条坏链接卡住整批。
4. **收尾**：`next` 显示"能做的都做完了"后运行 `checklist`，再运行 `status`，把看板（`article2media-out/batches/<批次>/queue.md`）的表格贴给用户：每条的产物路径、失败和跳过的原因、发布清单里的 ✗ / ⚠。

## 发布之后

- **发布清单**：单篇也可以出，`node ${CLAUDE_SKILL_DIR}/scripts/batch.mjs checklist <工作目录>` 写 `publish.md`：每个平台按顺序上传哪些文件、标题候选（`cards.json`、`guide.json`、`posters.json` 和 `content.json` 的 `publish.titles`）、推荐文字、标签，以及平台硬性限制的 ✓ / ✗（小红书标题 ≤ 20、正文 ≤ 1000、图 ≤ 18；X 每帖图 ≤ 20）。有 ✗ 先改内容再出。
- **记数据**：用户说"发了"或报数据时，记到这篇的工作目录里（`publish.json`）。发了什么（形式、主题或外观、张数、标题）脚本自己从产物里读，只有读错时才用 `--form / --theme / --title` 改；用户没给的数字不要填、不要估。
  ```bash
  node ${CLAUDE_SKILL_DIR}/scripts/stats.mjs add <工作目录> --platform xhs --url <链接> --views 1200 --likes 80 --saves 150 --comments 9 --shares 12 --follows 5
  node ${CLAUDE_SKILL_DIR}/scripts/stats.mjs list <工作目录>
  node ${CLAUDE_SKILL_DIR}/scripts/stats.mjs report            # 汇总 ./article2media-out 下所有记录，写 stats-report.md
  ```
  平台：`xhs` 小红书、`wechat` 公众号、`x`、`douyin` 抖音、`channels` 视频号、`weibo`、`other`。数据名各平台叫法不同：`--views` 阅读 / 曝光 / 播放，`--likes` 点赞，`--saves` 收藏，`--comments` 评论，`--shares` 转发 / 分享，`--follows` 涨粉。同一篇过几天再报数据，再运行一次 `add` 就多一次快照。
- **看报告**：用户问"哪种效果好"时运行 `report`，把结论照实说：n < 5 的组报告里标着"样本不足，仅供参考"，转述时要带上这句，不要把两三条帖子的差别说成规律。选主题时怎么用这份报告，见 `references/styles.md` 的选择指南。
