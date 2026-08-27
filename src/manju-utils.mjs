import { readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

export async function loadConfig(customPath) {
  const path = customPath || resolve(__dirname, '..', 'manju.config.json');
  const text = await readFile(path, 'utf8');
  return JSON.parse(text);
}

export function resolveProjectPath(config, ...segments) {
  return resolve(config.project.workspace, ...segments);
}

export function estimateVideoCredits(model, duration) {
  // 灵感值经验估算（以 Kling 公开档位为参考）
  const base = model.includes('omni') ? 100 : (model.includes('turbo') ? 50 : 80);
  const ratio = Math.max(3, Math.min(15, Number(duration) || 5)) / 5;
  return Math.ceil(base * ratio);
}

export function estimateImageCredits(count = 1) {
  // CLI 资源包为按次递减，按 1 张 = 1 单位保守估计
  return Math.max(0, Math.ceil(Number(count) || 0));
}

export function log(level, msg) {
  const ts = new Date().toISOString();
  console.log(`[${ts}] [${level.toUpperCase()}] ${msg}`);
}
