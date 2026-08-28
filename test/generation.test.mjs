import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildImageRequest,
  buildVideoRequest,
  buildElementCreateRequest,
  pollTask,
  submitTask,
  ENDPOINTS
} from '../src/generation.mjs';

test('image request routes omni models and maps element ids', () => {
  const req = buildImageRequest({
    model: 'kling-v3-omni',
    prompt: 'a girl',
    elementIds: ['123', '456'],
    aspectRatio: '9:16',
    resolution: '2k'
  });
  assert.equal(req.api, ENDPOINTS.IMAGE_OMNI);
  assert.deepEqual(req.payload.element_list, [{ element_id: '123' }, { element_id: '456' }]);
  assert.equal(req.payload.aspect_ratio, '9:16');
});

test('video request binds first frame image', () => {
  const req = buildVideoRequest({ image: 'http://example.com/a.png', duration: 6 });
  assert.equal(req.api, ENDPOINTS.VIDEO_OMNI);
  assert.equal(req.payload.duration, '6');
  assert.deepEqual(req.payload.image_list, [{ image_url: 'http://example.com/a.png', type: 'first_frame' }]);
});

test('element create payload uses frontal image', () => {
  const req = buildElementCreateRequest({ name: 'Alice', image: 'base64' });
  assert.equal(req.api, ENDPOINTS.ELEMENT);
  assert.equal(req.payload.element_image_list.frontal_image, 'base64');
});

test('pollTask succeeds and fails on explicit status', async () => {
  let calls = 0;
  const transport = { get: async () => (++calls === 1 ? { task_status: 'processing' } : { task_status: 'succeed' }) };
  const ok = await pollTask(transport, '/x', '1', { intervalMs: 1 });
  assert.equal(ok.task_status, 'succeed');
  const badTransport = { get: async () => ({ task_status: 'failed', task_status_msg: 'quota' }) };
  await assert.rejects(() => pollTask(badTransport, '/x', '1', { intervalMs: 1 }), /quota/);
});
test('submitTask unwraps nested API envelope', async () => {
  const transport = { post: async () => ({ data: { task_id: '922', task_status: 'submitted' } }) };
  const result = await submitTask(transport, '/x', {});
  assert.equal(result.taskId, '922');
});
