/**
 * 场景基准图 + 尾帧衔接
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, join, dirname } from 'node:path';

export function buildContinuityPlan(storyboard, { keyframesDir = '05-keyframes', videosDir = '06-video/ep01', tailFramesDir = '06-video/ep01/tails' } = {}) {
  const shots = storyboard.shots || [];
  return shots.map((shot, i) => {
    const idx = String(i + 1).padStart(2, '0');
    const prevIdx = i > 0 ? String(i).padStart(2, '0') : null;
    return {
      shot: i + 1,
      sceneAnchor: shot.scene_anchor || storyboard.scene_anchor || null,
      styleRef: storyboard.style_ref || null,
      prevShot: i > 0 ? i : null,
      prevVideo: prevIdx ? join(videosDir, 'shot-' + prevIdx + '.mp4') : null,
      prevTailFrame: prevIdx ? join(tailFramesDir, 'shot-' + prevIdx + '-tail.png') : null,
      currentKeyframe: join(keyframesDir, 'shot-' + idx + '.png'),
      currentVideo: join(videosDir, 'shot-' + idx + '.mp4'),
      firstFrameSource: prevIdx ? join(tailFramesDir, 'shot-' + prevIdx + '-tail.png') : null
    };
  });
}

export function buildTailFrameCommands(plan) {
  return plan.filter(row => row.prevVideo).map(row =>
    'ffmpeg -y -i "' + row.prevVideo + '" -vf "select=gte(t\\,0.9*duration)" -frames:v 1 "' + row.prevTailFrame + '"'
  );
}

export async function writeContinuityPlan({ storyboardPath, outputPath = '06-video/continuity.json', videosDir = '06-video/ep01', tailFramesDir = '06-video/ep01/tails' } = {}) {
  const sbPath = resolve(storyboardPath);
  const storyboard = JSON.parse(await readFile(sbPath, 'utf8'));
  const baseDir = dirname(resolve(storyboardPath, '..'));
  const plan = buildContinuityPlan(storyboard, { videosDir, tailFramesDir });
  const outPath = resolve(baseDir, outputPath);
  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(outPath, JSON.stringify({ storyboard: sbPath, plan }, null, 2));
  return { planPath: outPath, plan };
}
