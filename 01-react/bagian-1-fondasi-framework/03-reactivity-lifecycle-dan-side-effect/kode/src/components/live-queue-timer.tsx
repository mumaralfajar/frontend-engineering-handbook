// File: src/components/live-queue-timer.tsx
import { useCallback, useEffect, useRef, useState } from 'react';

export interface LiveQueueTimerProps {
  readonly intervalMs?: number | undefined;
  readonly onRefCleanup?: (() => void) | undefined;
}

export function LiveQueueTimer({ intervalMs = 1000, onRefCleanup }: LiveQueueTimerProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [attachedTag, setAttachedTag] = useState<string>('belum terpasang');
  const onCleanupRef = useRef(onRefCleanup);

  useEffect(() => {
    onCleanupRef.current = onRefCleanup;
  }, [onRefCleanup]);

  useEffect(() => {
    const timerId = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, intervalMs);

    return () => {
      window.clearInterval(timerId);
    };
  }, [intervalMs]);

  const measureBannerRef = useCallback((node: HTMLDivElement | null) => {
    if (node === null) return;
    setAttachedTag(node.tagName.toLowerCase());
    // React 19 ref callback cleanup function otomatis dipanggil saat unmount
    return () => {
      onCleanupRef.current?.();
    };
  }, []);

  return (
    <div className="card" ref={measureBannerRef} data-testid="live-timer-card">
      <p data-testid="elapsed-seconds">Waktu aktif antrean: {elapsedSeconds} detik</p>
      <p data-testid="ref-tag">Elemen ref aktif: {attachedTag}</p>
    </div>
  );
}
