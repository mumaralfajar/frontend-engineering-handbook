// File: test/branch-policy.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { convertEnvAssignment, recommendIntegrationStrategy } from '../src/branch-policy.mjs';

test('recommendIntegrationStrategy melarang rebase pada branch bersama dan memakai --force-with-lease di branch pribadi', () => {
  const shared = recommendIntegrationStrategy({ isSharedBranch: true, behindCount: 4 });
  assert.equal(shared.strategy, 'merge');
  assert.equal(shared.allowForcePush, false);

  const privateBranch = recommendIntegrationStrategy({
    isSharedBranch: false,
    hasPublicHistory: false,
    behindCount: 3,
  });
  assert.equal(privateBranch.strategy, 'rebase');
  assert.equal(privateBranch.safePushFlag, '--force-with-lease');
});

test('convertEnvAssignment menghasilkan sintaks PowerShell dan Bash dengan escaping karakter khusus', () => {
  assert.equal(convertEnvAssignment('PORT', '3105', 'pwsh'), "$env:PORT = '3105'");
  assert.equal(convertEnvAssignment('GREET', "it's ok", 'pwsh'), "$env:GREET = 'it''s ok'");
  assert.equal(
    convertEnvAssignment('API_URL', 'http://127.0.0.1:3102/$v`1\\"', 'bash'),
    'export API_URL="http://127.0.0.1:3102/\\$v\\`1\\\\\\""',
  );
  assert.throws(() => convertEnvAssignment('1BAD', 'x', 'bash'), TypeError);
  assert.throws(() => convertEnvAssignment('BAD_VAL', 'a\nb', 'bash'), TypeError);
});
