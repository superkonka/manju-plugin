/**
 * 预览反馈闭环
 * 把人工审核结果写回 manifest，驱动重试/继续批量。
 */
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

export const FEEDBACK_STATUS = {
  APPROVED: 'approved',
  REJECTED: 'rejected',
  PENDING: 'pending_review'
};

export async function applyFeedback({ manifestPath, shot, decision, comment = '', reviewer = 'human' }) {
  const path = resolve(manifestPath);
  const data = JSON.parse(await readFile(path, 'utf8'));
  if (!Array.isArray(data.shots)) throw new Error('Invalid manifest: shots[] missing');
  const idx = Number(shot) - 1;
  const item = data.shots[idx];
  if (!item) throw new Error('Shot not found: ' + shot);

  const status = decision === 'approve' ? FEEDBACK_STATUS.APPROVED
    : decision === 'reject' ? FEEDBACK_STATUS.REJECTED
    : FEEDBACK_STATUS.PENDING;

  item.review = {
    status,
    comment,
    reviewer,
    reviewedAt: new Date().toISOString()
  };
  if (status === FEEDBACK_STATUS.APPROVED && item.status === 'image_ok') {
    item.status = 'approved_image';
  }
  if (status === FEEDBACK_STATUS.REJECTED) {
    item.status = 'failed';
    item.error = item.error || 'Human review rejected';
  }
  await writeFile(path, JSON.stringify(data, null, 2));
  return { path, shot: idx + 1, review: item.review };
}

export function summarizeReviews(manifest) {
  const shots = manifest?.shots || [];
  return {
    total: shots.length,
    approved: shots.filter(s => s.review?.status === FEEDBACK_STATUS.APPROVED).length,
    rejected: shots.filter(s => s.review?.status === FEEDBACK_STATUS.REJECTED).length,
    pending: shots.filter(s => !s.review || s.review.status === FEEDBACK_STATUS.PENDING).length
  };
}
