// File: test/event-delegator.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { simulateDelegation } from '../src/event-delegator.mjs';

test('simulateDelegation melacak capture, target, bubble, dan closest action saat ikon dalam tombol diklik', () => {
  const res = simulateDelegation({
    chainFromRoot: [
      { id: 'list' },
      { id: 'btn-edit', action: 'edit-item' },
      { id: 'svg-icon' },
    ],
    captureSet: new Set(['list']),
    bubbleSet: new Set(['list']),
  });

  assert.deepEqual(res.log, ['capture:list', 'bubble:list']);
  assert.deepEqual(res.matchedAction, { nodeId: 'btn-edit', action: 'edit-item' });
});

test('stopOnId pada fase capture atau target memutus propagasi dan mencegah delegasi leluhur', () => {
  const resCapture = simulateDelegation({
    chainFromRoot: [{ id: 'doc' }, { id: 'btn', action: 'remove' }],
    captureSet: new Set(['doc']),
    bubbleSet: new Set(['btn', 'doc']),
    stopOnId: 'doc',
  });
  assert.equal(resCapture.stopped, true);
  assert.deepEqual(resCapture.log, ['capture:doc']);
  assert.equal(resCapture.matchedAction, null);

  const resTargetBoth = simulateDelegation({
    chainFromRoot: [{ id: 'list', action: 'parent' }, { id: 'icon' }],
    captureSet: new Set(['icon']),
    bubbleSet: new Set(['icon', 'list']),
    stopOnId: 'icon',
  });
  assert.deepEqual(resTargetBoth.log, ['target-capture:icon', 'target-bubble:icon']);
  assert.equal(resTargetBoth.matchedAction, null);
});
