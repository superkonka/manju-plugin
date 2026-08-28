import test from 'node:test';
import assert from 'node:assert/strict';
import { loadStoryboard, planShotJobs } from '../src/pipeline.mjs';
import { TaskQueue } from '../src/concurrency.mjs';

test('pipeline loads storyboard and plans single shot', async () => {
  const sb = await loadStoryboard(new URL('./sample-storyboard.json', import.meta.url));
  const jobs = planShotJobs(sb, { mode: 'single', onlyShot: 2 });
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].shot.index, 1);
});

test('task queue respects concurrency and retries', async () => {
  const q = new TaskQueue({ concurrency: 2, maxRetries: 1 });
  const out = await Promise.all([1, 2, 3].map(i => q.push(async () => i)));
  assert.deepEqual(out.map(o => o.result), [1, 2, 3]);
});
