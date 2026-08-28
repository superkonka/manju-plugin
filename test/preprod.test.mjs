import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createPreprodPlan } from '../src/preprod.mjs';

test('preprod plan writes markdown and manifest', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'manju-preprod-'));
  const result = await createPreprodPlan({
    projectDir: dir,
    project: 'test',
    cast: [{ name: '张三', gender: '男', appearance: '黑衣', element_id: '123' }],
    scenes: [{ name: '竹林', mood: '晨雾', time: '清晨' }]
  });
  const md = await readFile(result.planPath, 'utf8');
  const manifest = JSON.parse(await readFile(result.manifestPath, 'utf8'));
  assert.match(md, /前期评估方案/);
  assert.equal(manifest.cast[0].element_id, '123');
  assert.equal(manifest.cast[0].status, 'element_ready');
});
