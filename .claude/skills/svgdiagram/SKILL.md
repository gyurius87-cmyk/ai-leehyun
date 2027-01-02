---
name: svgdiagram
description: Draws publication-grade SVG diagrams locally by filling one of 1,073 designed templates with JSON content. Use when the user asks for a diagram, chart, flowchart, timeline, roadmap, process graphic, architecture or system diagram, org chart, tree, mind map, comparison, table, matrix, SWOT, funnel, cycle, pyramid, Venn diagram, customer journey, KPI cards, or infographic for a README, document, or slide. Runs locally without network access or an API key after installation.
license: AGPL-3.0-only (generated SVG outputs are unrestricted)
compatibility: Node.js 22+ or Bun recommended. Works offline after installation.
---

# SVG Diagram (Local)

Choose a template and write its content as JSON. The installed `svgdiagram-ai` CLI renders a font-embedded SVG locally on disk. Search, inspection and rendering work offline without an account or API key. This local skill does not upload the diagram or create a web edit link. Never hand-write raw SVG when a template fits. Generated SVG files belong to the user with no attribution or copyleft restrictions.

Use the project's local `svgdiagram-ai` CLI. Version 0.4.0 includes all 1,073 examples in 15 languages and supports CJK text. If needed, install that release in a scratch folder outside the repository (about 200 MB, never commit it), then run the commands below there.

```bash
npm init -y && npm install --ignore-scripts --no-audit --no-fund svgdiagram-ai@0.4.0
npx svgdiagram-ai <command>
```

In this repository, write diagrams in Korean: pass `--language ko` to `search`, `design` and `render`.

## Workflow

1. **Search** for layouts that match the shape of the content.
2. **Compare** two or three candidates with `design <id>` and pick one.
3. **Write the content** as JSON matching `parameterSchema`.
4. **Render** it to an `.svg` file.
5. **Report** the saved file path and dimensions to the user.

## 1. Search

```bash
npx svgdiagram-ai search team structure
npx svgdiagram-ai search vertical milestones --category timeline
npx svgdiagram-ai search --category architecture
npx svgdiagram-ai search
```

Search by the shape of the content, not its topic. A request about "our hiring pipeline" is a `funnel` or `process`, not a search for "hiring".

| The content is | Categories |
| --- | --- |
| Steps in order | `process`, `flowchart` (when it branches), `journey` |
| Events or plans in time | `timeline`, `roadmap` |
| A loop | `cycle` |
| Stages that narrow | `funnel` |
| A hierarchy | `org-chart`, `tree`, `pyramid`, `mind-map` |
| Options side by side | `comparison`, `table`, `pricing`, `matrix`, `swot`, `venn` |
| Parts of a whole or a system | `architecture`, `layers`, `hub-and-spoke`, `anatomy`, `framework` |
| Numbers | `chart`, `stats` |
| Separate points | `list`, `cards` |
| Places | `map` |

- Results are returned best match first, 25 at a time. Short plain phrases work best ("pros and cons", "customer journey", "steps in a process"); add a form word (`vertical`, `cards`, `isometric`) to boost those layouts.
- `--category` limits the search to one category, or lists that category when given alone.
- Run `search` without filters to browse all templates, featured layouts first. Keep the same language and filters and use `--offset 25`, `--offset 50` and so on to continue.
- Read each `usageNote` to pick a fit: plain layouts for docs and READMEs, isometric or illustrative ones for slides and talks.

## 2. Inspect schema and example

```bash
npx svgdiagram-ai design architecture-layered-bands-logo-service-cards
```

`design` returns `parameterSchema` (JSON Schema), `guidance` (writing instructions for the agent in English), `design.options` (layout/style options), and `example` (editable sample content in the requested language). Pick the layout whose required fields and item limits (`minItems`, `maxItems`) fit the user's content without padding or dropping facts.

Use only exact IDs returned by `search`. Never guess or abbreviate an ID.

## 3. Write the content JSON

Write one JSON object matching `parameterSchema` and `guidance`:

- Use only properties defined by the schema, and include every required field.
- Stay within every `maxLength`, `minItems`, and `maxItems`. Tighten wording rather than overflowing.
- Use the user's real facts. Do not invent numbers, dates, names, or filler items.
- Preserve the requested language, proper names and punctuation. Labels can mix Latin text, Simplified and Traditional Chinese, Japanese and Korean. Use icons for symbols and emoji. Report unsupported glyphs instead of silently changing the text.
- Pass the same `--language` tag (`en`, `zh-Hans`, `de`, `es`, `fr`, `pt-BR`, `ja`, `id`, `zh-Hant`, `vi`, `ko`, `it`, `nl`, `tr` or `pl`) to `search`, `design` and `render`. This selects translated examples for all 1,073 templates, built-in annotations and regional glyphs. For shared Han characters, choose `zh-Hans` for Simplified Chinese, `zh-Hant` for Traditional Chinese, `ja` for Japanese or `ko` for Korean. With no language tag, kana indicate Japanese, Hangul indicates Korean and Bopomofo indicates Traditional Chinese. Han alone defaults to Simplified Chinese. Keep JSON keys, graph IDs and enum values unchanged.
- For icon fields, look up exact IDs with `npx svgdiagram-ai icons <word>` (one plain word, such as `database` or `github`). Never invent an icon ID. Use a brand logo only for that brand.

## 4. Render to SVG

```bash
npx svgdiagram-ai render <id> --parameters content.json --out docs/architecture.svg
```

Save the `.svg` where the user asked, or beside the document that will embed it, using a descriptive kebab-case filename (such as `auth-request-flow.svg`, never `diagram_001.svg`). Pipe JSON via `--parameters -` to avoid temporary files.

| Flag | Effect |
| --- | --- |
| `--title "<text>"` | Sets or overrides the diagram title |
| `--style <name>` | `clean` (default, compact outlined), `mono` (neutral for docs), `color` (tinted for slides) |
| `--appearance <mode>` | `light` (default) or `dark` for dark-mode docs, READMEs, and slides |
| `--background <value>` | `transparent` or a `#RRGGBB` hex color; omit for the appearance default |
| `--font <name>` | `inter` (default), `source-sans-3`, `archivo`, or `barlow-condensed` |
| `--palette "#6366f1,#10b981"` | 1 to 8 quoted hex colors; first is primary, rest color items in order |
| `--options '{"cardShape":"square"}'` | Template options from `design.options` |
| `--caption "<text>"` | Optional caption line under the diagram (none by default) |

Pass colors only via `--palette`; `--options` rejects color options. To revise a diagram, update the JSON or flags and re-render to the same file. Never hand-edit the generated SVG.

## When a command fails

A failed command exits non-zero and names the exact field or option to fix. Fix only what the error reports and retry with the same design (up to two retries). Switch designs only when the content genuinely cannot fit the schema.
