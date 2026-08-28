#!/usr/bin/env node
/**
 * manju CLI
 * Commands:
 *   plan      --storyboard <file> [--mode single|batch] [--shot <n>]
 *   preview   --manifest <file> --dir <outputDir>
 *   check     --images <a.png> <b.png> ... [--threshold 0.55]
 *   build     --storyboard <file> [--outdir <dir>]
 */
import { resolve } from 'node:path';
import { loadStoryboard, planShotJobs, runShots } from '../src/pipeline.mjs';
import { generatePreview } from '../src/preview.mjs';
import { checkSequence } from '../src/consistency.mjs';
import { ManjuManifest } from '../src/manju-manifest.mjs';

function arg(name, def = null) {
  const i = process.argv.indexOf('--' + name);
  return i > 0 ? process.argv[i + 1] : def;
}
function args(name) {
  const out = [];
  for (let i = 2; i < process.argv.length; i++) {
    if (process.argv[i] === '--' + name) {
      for (let j = i + 1; j < process.argv.length && !process.argv[j].startsWith('--'); j++) out.push(process.argv[j]);
      return out;
    }
  }
  return out;
}
const cmd = process.argv[2];

if (cmd === 'plan') {
  const sb = await loadStoryboard(resolve(arg('storyboard')));
  const jobs = planShotJobs(sb, { mode: arg('mode', 'batch'), onlyShot: arg('shot') });
  console.log(JSON.stringify(jobs, null, 2));
} else if (cmd === 'preview') {
  const manifestPath = resolve(arg('manifest'));
  const manifest = JSON.parse(await (await import('node:fs/promises')).readFile(manifestPath, 'utf8'));
  const outDir = resolve(arg('dir', process.cwd()));
  const outPath = await generatePreview({ manifest, outputDir: outDir, title: '漫剧导演预览' });
  console.log('preview written:', outPath);
} else if (cmd === 'check') {
  const images = args('images');
  const threshold = Number(arg('threshold', 0.55));
  if (images.length < 2) throw new Error('check requires --images <a> <b> ...');
  const result = await checkSequence(images, threshold);
  console.log(JSON.stringify(result, null, 2));
} else if (cmd === 'build') {
  // build 依赖外部生成器，保持单一入口
  const mod = await import('../src/manju-build.mjs');
  console.log('build command delegated');
} else {
  console.log('Usage: manju <plan|preview|check|build> ...');
  process.exit(cmd ? 1 : 0);
}
