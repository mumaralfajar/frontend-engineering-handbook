// File: test/bound-service.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { invokeCallback, NotificationService } from '../src/bound-service.mjs';

test('method reguler gagal saat dilepas, sedangkan bind dan arrow field mempertahankan konteks', () => {
  const svc = new NotificationService('WARN');
  assert.throws(() => invokeCallback(svc.notifyRegular, 'Timeout'), TypeError);
  assert.equal(invokeCallback(svc.notifyViaBind, 'Timeout'), '[WARN] Timeout');
  assert.equal(invokeCallback(svc.notifyArrow, 'Timeout'), '[WARN] Timeout');
});
