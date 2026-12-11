// File: test/cooldown.test.ts
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createCooldownController } from '../src/cooldown.ts';

describe('createCooldownController (Vitest fake timers)', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('memblokir pengiriman ulang sampai waktu cooldown selesai secara deterministik', () => {
    vi.useFakeTimers();

    const tracker = { notify: (_sec: number) => {} };
    const notifySpy = vi.spyOn(tracker, 'notify');
    const otpCooldown = createCooldownController({
      cooldownSeconds: 3,
      onStateChange: tracker.notify,
    });

    expect(otpCooldown.start()).toBe(true);
    expect(otpCooldown.start()).toBe(false);
    expect(otpCooldown.canTrigger()).toBe(false);

    vi.advanceTimersByTime(2000);
    expect(otpCooldown.canTrigger()).toBe(false);

    vi.advanceTimersByTime(1000);
    expect(otpCooldown.canTrigger()).toBe(true);
    expect(notifySpy.mock.calls.map((c) => c[0])).toEqual([3, 2, 1, 0]);
    expect(otpCooldown.start()).toBe(true);
    otpCooldown.stop();
  });

  it('tidak membocorkan interval bila onStateChange(0) langsung memanggil start() lagi', () => {
    vi.useFakeTimers();

    const events: number[] = [];
    let restarts = 0;
    const controller = createCooldownController({
      cooldownSeconds: 1,
      onStateChange(sec) {
        events.push(sec);
        if (sec === 0 && restarts === 0) {
          restarts += 1;
          controller.start();
        }
      },
    });

    expect(controller.start()).toBe(true);
    vi.advanceTimersByTime(1000);
    // 1 (awal), 0 (selesai), 1 (start ulang di dalam callback 0) — hanya 1 interval aktif
    expect(events).toEqual([1, 0, 1]);
    controller.stop();
  });
});
