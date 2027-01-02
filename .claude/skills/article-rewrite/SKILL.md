---
name: article-rewrite
description: 改写（总结）：把一篇文章读透、重组成一份和风格无关的结构化改写稿 content.json——核心主张、分页分节、每节的判断式标题、要点、金句、两张图表（柱状、流程、对比、结构等 20 多种）和数据面板，可选执行清单、核对数字、AI 插画。改写稿交给长图出图；还可以另写一份以文字为主的 X 稿。Use when the user wants an article summarized / restructured / 提炼 / 改写 / 整理成要点 for visual content, wants a 总结 before 长图 or X 长图, or another article2media skill needs content.json. For 知识卡片 / 手写笔记 use knowledge-cards instead.
argument-hint: <article.md|目录> [--pages N] [--lang zh|en] [--verify] [--illustrate] [--style 主题名]
allowed-tools: Bash(node ${CLAUDE_SKILL_DIR}/scripts/*)
version: "3.4.0"
---

# 改写（article-rewrite）

> 路径约定：文中的 `${CLAUDE_SKILL_DIR}` 指本 SKILL.md 所在的目录。宿主没有替换这个变量时（命令里原样出现 `${CLAUDE_SKILL_DIR}`），把它换成这个目录的绝对路径再运行；`../<名字>/` 指同级的另一个 skill 目录。

把一篇文章**重组**成改写稿 `content.json`：你负责读懂、规划、改写、选图、核对数字；脚本负责校验。改写稿只写内容，不含颜色和字体，换风格不用重写。改写和总结是同一件事。

参数：`$ARGUMENTS`

改写稿交给 `long-image` 出手机长图和 X 长图。知识卡片不从这里走：`knowledge-cards` 直接从 `article.md` 写自己的 `cards.json`。

## 输入

`article.md`（原文或逐字稿）。给的是链接或文件时，先用 `article-fetch`（视频用 `video-transcript`）取原文；调用方式和工作目录见 `../article2media/references/pipeline.md`。同一篇已有 `content.json` 时**不要重写**：只补缺的字段（例如 X 稿 `x`）。

逐字稿是**口语**：去掉口头禅和重复，事实、数字、人名以视频为准；识别可能出错的专有名词对照 `transcript/segments.md` 判断，拿不准的交付时说明。来源写成「内容整理自 <作者> 的<平台>视频《标题》」。

第一次使用先跑 `node ${CLAUDE_SKILL_DIR}/scripts/doctor.mjs`（Node 22+、Chrome；`ai-illustration` 一行是出图能力）。

## 1. 规划
**完整读一遍** `article.md`，再读 `references/writing-guide.md`，然后确定：
- 核心主张（一句话）；
- 页数和每页的 `part`：以讲清核心内容、总结到位为准，没有上限；`references/content-schema.md` 末尾的密度表是起点（`--pages N` 可指定页数）；
- 每节的标题、两张图的类型、面板类型；
- 第一屏的主角 `opener`：按文章的形状选一种，见 `../article2media/references/aesthetics.md` 第 1、2 节；
- 主题：用户没指定时，按 `../article2media/references/styles.md` 选一个，写进 `theme`。

不需要先把大纲给用户确认，除非用户要求先看大纲。

## 2. 核对数字（只在 `--verify` 或用户要求时）
- 对文中 3–8 个关键数字或事实，用 WebSearch / WebFetch 查原始出处。
- 在对应面板里写明结论，例如"与 IAB 一致；2026 年为预测值""未找到出处"，面板标题写"· 编者核对"。
- 没核对时，任何地方都不能出现"核对"字样。

## 3. 写 content.json
写之前**必须**读 `references/content-schema.md` 和 `references/figures.md`（每种图表、面板的完整写法见 `examples/gallery.json`；一篇 3,700 词长文的完整示例见 `examples/dan-koe.json`）。写到原文同目录的 `content.json`，然后校验：
```bash
node ${CLAUDE_SKILL_DIR}/scripts/check.mjs <目录>/content.json                 # 长图
node ${CLAUDE_SKILL_DIR}/scripts/check.mjs <目录>/content.json --x text        # 写了 X 稿时，检查 content.json 里的 x
```
- 发 X 默认用分屏版（`long.mjs --x`），直接切手机长图，不用另写内容。
- 要 X 文字版时，按 content-schema.md 的「X 文字版」另写一份以文字为主的 X 稿 `x`：先判断内容类型（故事 / 教程 / 清单 / 报告 / 新闻），再按类型写；标「原文」的段落只删不改，脚本会和 article.md 逐字核对。只出文字版时可以不写 pages。
- ✗ 必须修完。⚠ 提示**逐条处理到 0** 再出图：长度提示缩短文字；"数字在原文里找不到"改成原文数字或在 note 里注明；"第一人称"改成第三人称；"数据面板偏少""原文配图一张没用"按提示补上。只有确认提示不适用时才保留，并在交付时说明原因。
- 校验会和同目录的 `article.md` 比对（数字来源、人称、配图），所以 content.json 要和 article.md 放在一起。
- 改 content.json 用编辑工具或 `node` / `python` 脚本，不要用 `sed -i`：macOS 和 Linux 的写法不同，改不上也不报错。
- 讲概念、机制的内容，按 writing-guide 第 6 节把具体情形、判别依据、关系和结果接起来。

## 4. AI 插画（只在用户要插画或传了 `--illustrate` 时）
1. 按 `figures.md` 的 illustration 一节写：`cover.illustration.prompt`（封面），再挑 1–2 个故事性强、缺数据的节，把其中一张图换成 `{"type": "illustration", "prompt": "…"}`。
2. 生成：`node ${CLAUDE_SKILL_DIR}/scripts/illustrate.mjs <目录>/content.json`。脚本按 content.json 的主题选画风；之后换主题要画风一致，就加 `--theme 新主题` 再生成一次。
3. 生成失败（没有出图能力、免费层没有图像额度等）时，把报错原话告诉用户，然后**去掉插画字段**照常继续。不要交付带"插画待生成"占位框的图。
4. 打开生成的图看一眼：有没有画出文字、主体是否清楚、和主题搭不搭。不满意就改 prompt，加 `--force` 重新生成。

## 5. 交付
- 单独使用时：`content.json` 的绝对路径、一行大纲（每页的 part）、主题和理由，以及：出图用 `long-image`。
- 在组合里：把目录交给下一个能力。
- 需要用户留意的：未核对的数字、抓取不全的段落、编者补的节、插画用的服务商和张数。
