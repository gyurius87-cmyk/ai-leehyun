// Local speech recognition: find a Python with mlx-whisper and a cached model. Never installs or downloads anything.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const HOME = os.homedir();
// Before 1.5.0 the project was called article2img; keep using that data folder when it is the only one present.
const NEW_DATA = path.join(HOME, '.local/share/article2media'), OLD_DATA = path.join(HOME, '.local/share/article2img');
const DATA_DIR = !fs.existsSync(NEW_DATA) && fs.existsSync(OLD_DATA) ? OLD_DATA : NEW_DATA;
const canImport = (py) => {
  try { return spawnSync(py, ['-c', 'import mlx_whisper'], { timeout: 60000 }).status === 0; } catch { return false; }
};

let found;
/** { python, model } when this machine can transcribe, else null. */
export function detectWhisper() {
  if (found !== undefined) return found;
  const model = process.env.ARTICLE2MEDIA_ASR_MODEL || 'mlx-community/whisper-large-v3-turbo';
  const cached = fs.existsSync(path.join(process.env.HF_HOME || path.join(HOME, '.cache/huggingface'), 'hub', `models--${model.replace('/', '--')}`));
  const python = cached && [
    process.env.ARTICLE2MEDIA_ASR_PYTHON,
    process.env.ARTICLE2MEDIA_MLX_PYTHON,
    path.join(HOME, '.local/share/voxcpm2-mlx/.venv/bin/python'),
    path.join(DATA_DIR, 'venv/bin/python'),
  ].find((p) => p && fs.existsSync(p) && canImport(p));
  return (found = python ? { python, model } : null);
}
