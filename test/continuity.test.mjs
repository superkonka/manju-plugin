import test from 'node:test';
import assert from 'node:assert/strict';
import { buildContinuityPlan, buildTailFrameCommands } from '../src/continuity.mjs';

test('continuity plan links previous shot tail and scene anchor', () => {
  const sb = {
    scene_anchor: 'scene-anchor.png',
    style_ref: 'style-ref.png',
    shots: [{ description: 'a' }, { description: 'b' }]
  };
  const plan = buildContinuityPlan(sb);
  assert.equal(plan.length, 2);
  assert.equal(plan[0].prevTailFrame, null);
  assert.equal(plan[1].prevShot, 1);
  assert.match(plan[1].prevTailFrame, /shot-01-tail\.png/);
  const cmds = buildTailFrameCommands(plan);
  assert.equal(cmds.length, 1);
  assert.match(cmds[0], /shot-01\.mp4/);
});
