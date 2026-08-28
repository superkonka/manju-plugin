/**
 * 关键帧一致性门禁
 * 以 ffmpeg SSIM 作为跨帧/跨镜一致性基线，避免靠肉眼批量返工。
 */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { access } from 'node:fs/promises';

const execFileAsync = promisify(execFile);

function ffmpegPath() {
  return process.env.FFMPEG_PATH || 'ffmpeg';
}

export async function fileExists(path) {
  try { await access(path); return true; } catch { return false; }
}

export function buildSsimCommand(imageA, imageB) {
  return [
    '-i', imageA,
    '-i', imageB,
    '-filter_complex', '[0:v][1:v]ssim=stats_file=-;[0:v][1:v]psnr=stats_file=-',
    '-f', 'null', '-'
  ];
}

export async function scorePair(imageA, imageB, { timeoutMs = 60000 } = {}) {
  if (!await fileExists(imageA)) throw new Error('Missing image: ' + imageA);
  if (!await fileExists(imageB)) throw new Error('Missing image: ' + imageB);
  const args = buildSsimCommand(imageA, imageB);
  try {
    const { stdout, stderr } = await execFileAsync(ffmpegPath(), args, { timeout: timeoutMs });
    const text = stdout + stderr;
    const ssimMatch = text.match(/SSIM.*All:([0-9.]+)/);
    const psnrMatch = text.match(/PSNR.*average:([0-9.]+)/);
    return {
      ssim: ssimMatch ? Number(ssimMatch[1]) : null,
      psnr: psnrMatch ? Number(psnrMatch[1]) : null
    };
  } catch (err) {
    if (err.code === 'ENOENT') throw new Error('ffmpeg not found. Set FFMPEG_PATH or install ffmpeg.');
    throw err;
  }
}

export async function checkSequence(images, threshold = 0.55) {
  const results = [];
  for (let i = 1; i < images.length; i++) {
    const score = await scorePair(images[i - 1], images[i]);
    results.push({ pair: [i - 1, i], ...score, pass: score.ssim !== null && score.ssim >= threshold });
  }
  return {
    threshold,
    results,
    allPass: results.every(r => r.pass)
  };
}
