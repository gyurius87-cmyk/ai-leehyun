// Reading text a person may have saved in any editor. Windows editors write CRLF line ends and sometimes a byte order
// mark; every pattern in this project expects "\n", so files are normalised once, here, when they are read.
import fs from 'node:fs';

export const cleanText = (s) => String(s).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
export const readClean = (file) => cleanText(fs.readFileSync(file, 'utf8'));

/**
 * { meta, body } of a Markdown text. Values are JSON strings (as fetch.mjs writes them) or bare YAML scalars.
 * A text that merely starts with a "---" rule has no "key: value" line in it and is left whole.
 */
export function splitFrontMatter(text) {
  const m = text.match(/^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/);
  const meta = {};
  for (const line of m ? m[1].split('\n') : []) {
    const kv = line.match(/^([\w-]+):\s*(.*)$/);
    if (!kv) continue;
    try { meta[kv[1]] = JSON.parse(kv[2]); } catch { meta[kv[1]] = kv[2].trim().replace(/^(["'])(.*)\1$/, '$2'); }
  }
  return Object.keys(meta).length ? { meta, body: text.slice(m[0].length) } : { meta, body: text };
}
