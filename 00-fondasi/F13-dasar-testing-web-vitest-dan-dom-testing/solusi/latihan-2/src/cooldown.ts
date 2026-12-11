// File: src/cooldown.ts
export function createCooldownController({
  cooldownSeconds,
  onStateChange,
}: {
  readonly cooldownSeconds: number;
  readonly onStateChange: (remainingSeconds: number) => void;
}) {
  if (!Number.isInteger(cooldownSeconds) || cooldownSeconds < 1) {
    throw new RangeError('cooldownSeconds wajib integer >= 1.');
  }

  let remaining = 0;
  let intervalId: ReturnType<typeof setInterval> | null = null;

  return {
    canTrigger: (): boolean => remaining === 0,
    start(): boolean {
      if (remaining > 0) return false;
      remaining = cooldownSeconds;
      onStateChange(remaining);
      intervalId = setInterval(() => {
        remaining -= 1;
        if (remaining <= 0 && intervalId !== null) {
          clearInterval(intervalId);
          intervalId = null;
        }
        onStateChange(remaining);
      }, 1000);
      return true;
    },
    stop(): void {
      if (intervalId !== null) {
        clearInterval(intervalId);
        intervalId = null;
      }
      remaining = 0;
    },
  };
}
