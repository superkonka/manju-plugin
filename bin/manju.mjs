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
import { createPreprodPlan } from '../src/preprod.mjs';
import { writeContinuityPlan, buildContinuityPlan, buildTailFrameCommands } from '../src/continuity.mjs';
import { applyFeedback, summarizeReviews } from '../src/feedback.mjs';
import { readFile } from 'node:fs/promises';
import { generateImage, generateVideo, createElement, createTransport, buildImageRequest, buildVideoRequest, buildElementCreateRequest } from '../src/generation.mjs';

function arg(name, def = null) {
  const i = process.argv.indexOf('--' + name);
  return i > 0 ? process.argv[i + 1] : def;
}
function hasFlag(name) {
  return process.argv.includes('--' + name);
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
} else if (cmd === 'preprod') {
  const readJson = async p => p ? JSON.parse(await readFile(resolve(p), 'utf8')) : [];
  const cast = await readJson(arg('cast'));
  const scenes = await readJson(arg('scenes'));
  const result = await createPreprodPlan({
    projectDir: arg('project-dir', process.cwd()),
    project: arg('project', 'untitled'),
    cast,
    scenes,
    aspectRatio: arg('aspect', '9:16')
  });
  console.log('preprod plan written:', JSON.stringify(result, null, 2));
} else if (cmd === 'chain') {
  const storyboardPath = resolve(arg('storyboard'));
  const sb = JSON.parse(await readFile(storyboardPath, 'utf8'));
  const plan = buildContinuityPlan(sb, {
    videosDir: arg('videos-dir', '06-video/ep01'),
    tailFramesDir: arg('tails-dir', '06-video/ep01/tails')
  });
  if (arg('write')) {
    const { writeContinuityPlan } = await import('../src/continuity.mjs');
    const written = await writeContinuityPlan({ storyboardPath, videosDir: arg('videos-dir', '06-video/ep01'), tailFramesDir: arg('tails-dir', '06-video/ep01/tails') });
    console.log('continuity plan written:', written.planPath);
  } else {
    console.log(JSON.stringify({ plan, tailFrameCommands: buildTailFrameCommands(plan) }, null, 2));
  }
} else if (cmd === 'feedback') {
  const result = await applyFeedback({
    manifestPath: resolve(arg('manifest')),
    shot: arg('shot'),
    decision: arg('decision', 'pending'),
    comment: arg('comment', ''),
    reviewer: arg('reviewer', 'human')
  });
  console.log('feedback applied:', JSON.stringify(result, null, 2));
} else if (cmd === 'review-summary') {
  const data = JSON.parse(await readFile(resolve(arg('manifest')), 'utf8'));
  console.log(JSON.stringify(summarizeReviews(data), null, 2));
} else if (cmd === 'image' || cmd === 'video' || cmd === 'element') {
  const common = {
    prompt: arg('prompt') || undefined,
    model: arg('model') || undefined,
    aspectRatio: arg('aspect') || undefined,
    resolution: arg('resolution') || undefined,
    duration: arg('duration') || undefined,
    enableAudio: hasFlag('audio'),
    image: arg('image') || undefined,
    imageValue: arg('image') || undefined,
    name: arg('name') || undefined,
    description: arg('desc', ''),
    outputDir: arg('out-dir') || process.cwd(),
    dryRun: hasFlag('dry-run'),
    elementIds: args('element')
  };
  const fn = cmd === 'image' ? generateImage : cmd === 'video' ? generateVideo : createElement;
  const result = await fn(common, common.dryRun ? undefined : createTransport());
  console.log(JSON.stringify(result, null, 2));
} else {
  console.log('Usage: manju <plan|preview|check|build|preprod|chain|feedback|review-summary|image|video|element> ...');
  process.exit(cmd ? 1 : 0);
}