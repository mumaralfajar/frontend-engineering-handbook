// File: test/kill-switch.test.ts
import { describe, expect, it } from 'vitest';
import { evaluateWithKillSwitch } from '../src/kill-switch.ts';

describe('Latihan 2 — Kill Switch & Safe Fallback', () => {
  it('mematikan fitur seketika saat kill switch aktif', async () => {
    const res = await evaluateWithKillSwitch({
      provider: {
        async getBoolean(key) {
          return key === 'booking_kill_switch' ? true : true;
        },
      },
      killSwitchKey: 'booking_kill_switch',
      featureKey: 'booking_v2',
      safeDefault: false,
    });

    expect(res).toEqual({ enabled: false, reason: 'KILL_SWITCH' });
  });

  it('mengembalikan safeDefault ketika provider mengalami timeout atau error', async () => {
    const res = await evaluateWithKillSwitch({
      provider: {
        async getBoolean() {
          throw new Error('Flag service unreachable');
        },
      },
      killSwitchKey: 'booking_kill_switch',
      featureKey: 'booking_v2',
      safeDefault: false,
    });

    expect(res).toEqual({ enabled: false, reason: 'FALLBACK_ERROR' });
  });
});
