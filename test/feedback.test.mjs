import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applyFeedback, summarizeReviews } from '../src/feedback.mjs';

test('feedback updates manifest and summary', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'manju-feedback-'));
  const path = join(dir, 'manifest.json');
  await writeFile(path, JSON.stringify({ shots: [{ status: 'image_ok' }, { status: 'video_ok' }] }, null, 2));
  const result = await applyFeedback({ manifestPath: path, shot: 1, decision: 'approve' });
  assert.equal(result.review.status, 'approved');
  const data = JSON.parse(await readFile(path, 'utf8'));
  const summary = summarizeReviews(data);
  assert.equal(summary.approved, 1);
  assert.equal(summary.pending, 1);
});
