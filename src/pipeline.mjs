/**
 * 漫剧 pipeline 编排器
 * - 读分镜 JSON
 * - 生成 manifest
 * - 支持单镜验证制
 * - 并发限速
 * - 预留关键帧/视频任务回调，具体生成由调用方注入
 */
import { readFile, writeFile } from 'node:fs/promises';
import { resolve, dirname, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TaskQueue } from './concurrency.mjs';
import { ManjuManifest, STATUS } from './manju-manifest.mjs';

export async function loadStoryboard(path) {
  const sb = JSON.parse(await readFile(resolve(path instanceof URL ? fileURLToPath(path) : path), 'utf8'));
  if (!Array.isArray(sb.shots)) throw new Error('Invalid storyboard: shots[] missing');
  return sb;
}

export function planShotJobs(storyboard, { mode = 'batch', onlyShot = null } = {}) {
  let shots = storyboard.shots.map((s, i) => ({ ...s, index: i }));
  if (mode === 'single' && onlyShot !== null) {
    const idx = Number(onlyShot) - 1;
    const found = shots.find(s => s.index === idx);
    if (!found) throw new Error('Shot not found: ' + onlyShot);
    shots = [found];
  }
  return shots.map(shot => ({
    shot,
    keyframeTask: {
      type: 'keyframe',
      shot: shot.index + 1,
      description: shot.keyframe_prompt || shot.description,
      sceneAnchor: shot.scene_anchor || storyboard.scene_anchor || null,
      styleRef: storyboard.style_ref || null,
      prevKeyframe: shot.index > 0 ? shot.prev_keyframe_hint || true : false
    },
    videoTask: {
      type: 'video',
      shot: shot.index + 1,
      prompt: shot.video_prompt || shot.motion_prompt || 'subtle cinematic motion',
      duration: shot.duration || 5,
      motion: shot.camera || ''
    }
  }));
}

export async function runShots({ storyboardPath, outputDir, mode = 'batch', onlyShot = null, concurrency = 2, maxRetries = 2, intervalMs = 0, tasks = {} }) {
  const sb = await loadStoryboard(storyboardPath);
  const jobs = planShotJobs(sb, { mode, onlyShot });
  const manifest = await ManjuManifest.load(outputDir);
  if (!manifest.data.storyboard) manifest.data.storyboard = { path: resolve(storyboardPath), episode: sb.episode || basename(storyboardPath, '.json') };

  const queue = new TaskQueue({ concurrency, maxRetries, intervalMs });

  const runStage = async (stageName, taskFn, stageStatus) => {
    const results = await Promise.all(jobs.map(job => queue.push(async () => {
      const shotIdx = job.shot.index;
      const result = await taskFn(job, manifest);
      manifest.setShot(shotIdx, { ...manifest.getShot(shotIdx), ...job.shot, status: stageStatus, ...result });
      await manifest.save();
      return result;
    }).catch(err => {
      const shotIdx = job.shot.index;
      manifest.markFailed(shotIdx, err?.message || String(err), err?.code || 'UNKNOWN');
      return manifest.save().then(() => ({ error: err?.message || String(err) }));
    })));
    return results;
  };

  if (tasks.keyframe) await runStage('keyframe', tasks.keyframe, STATUS.IMAGE_OK);
  if (tasks.video) await runStage('video', tasks.video, STATUS.VIDEO_OK);

  await manifest.save();
  return { manifest, jobs, summary: manifest.summary() };
}
