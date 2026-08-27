import { loadConfig, estimateVideoCredits, estimateImageCredits, log } from './manju-utils.mjs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const KLING_CLI = process.env.KLING_CLI || '${process.env.HOME}/.dsh/skills/klingai/scripts/kling.mjs';

export async function queryMcpCredits() {
  // 通过 MCP tool 调用，在 run_code 中由外层注入；本模块导出占位，便于测试
  throw new Error('queryMcpCredits must be injected by caller (MCP tool not available in plain Node)');
}

export async function queryCliImagePack() {
  const { stdout } = await execFileAsync('node', [KLING_CLI, 'account', '--costs'], { timeout: 30000 });
  const match = stdout.match(/\{[\s\S]*?\}/);
  if (!match) throw new Error('无法解析 CLI account 输出');
  const data = JSON.parse(match[0]);
  const packs = (data.resource_pack_subscribe_infos || []).map(p => ({
    name: p.resource_pack_name,
    total: Number(p.total_quantity) || 0,
    remaining: Number(p.remaining_quantity) || 0,
    status: p.status
  }));
  const totalRemaining = packs.reduce((a, p) => a + p.remaining, 0);
  return { packs, totalRemaining };
}

export async function getBudget(mcpCredits, cliPack) {
  const config = await loadConfig();
  return {
    image: {
      remaining: cliPack.totalRemaining,
      low: config.accounts.image.lowThreshold,
      block: config.accounts.image.blockThreshold,
      sufficient: cliPack.totalRemaining > config.accounts.image.blockThreshold
    },
    video: {
      remaining: mcpCredits,
      low: config.accounts.video.lowThreshold,
      block: config.accounts.video.blockThreshold,
      topUpUrl: config.accounts.video.topUpUrl,
      sufficient: mcpCredits > config.accounts.video.blockThreshold
    }
  };
}

export async function checkVideoAllowed(shots, mcpCredits) {
  const config = await loadConfig();
  const required = shots.reduce((sum, s) => {
    const model = s.videoModel || config.defaults.videoModel;
    const dur = s.duration || config.defaults.duration;
    return sum + estimateVideoCredits(model, dur);
  }, 0);
  if (mcpCredits < required) {
    const err = new Error(`视频额度不足：本批预计需要 ${required} 灵感值，当前剩余 ${mcpCredits}。请充值：${config.accounts.video.topUpUrl}`);
    err.code = 'INSUFFICIENT_VIDEO_CREDITS';
    err.required = required;
    err.remaining = mcpCredits;
    throw err;
  }
  log('info', `视频额度检查通过：需要 ${required}，剩余 ${mcpCredits}`);
  return required;
}

export async function checkImageAllowed(count, cliRemaining) {
  const required = estimateImageCredits(count);
  const config = await loadConfig();
  if (cliRemaining < required) {
    const err = new Error(`图像资源包不足：需要 ${required}，剩余 ${cliRemaining}`);
    err.code = 'INSUFFICIENT_IMAGE_CREDITS';
    err.required = required;
    err.remaining = cliRemaining;
    throw err;
  }
  log('info', `图像额度检查通过：需要 ${required}，剩余 ${cliRemaining}`);
  return required;
}

export function classifyError(errMsg) {
  const m = String(errMsg || '').toLowerCase();
  if (m.includes('额度') || m.includes('credit') || m.includes('insufficient')) return 'INSUFFICIENT_CREDITS';
  if (m.includes('审核') || m.includes('moderation') || m.includes('content')) return 'CONTENT_MODERATION';
  if (m.includes('timeout') || m.includes('timed out')) return 'TIMEOUT';
  if (m.includes('parameter') || m.includes('invalid') || m.includes('format')) return 'PARAMETER_ERROR';
  if (m.includes('service') || m.includes('unavailable') || m.includes('temporarily')) return 'SERVICE_ERROR';
  return 'UNKNOWN';
}
