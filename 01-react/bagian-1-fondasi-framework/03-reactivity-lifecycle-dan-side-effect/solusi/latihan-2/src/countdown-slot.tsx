// File: src/countdown-slot.tsx
import { useEffect, useState } from 'react';

export function CountdownSlot({ initialSeconds }: { readonly initialSeconds: number }) {
  const [prevInitial, setPrevInitial] = useState(initialSeconds);
  const [remaining, setRemaining] = useState(Math.max(0, initialSeconds));

  if (prevInitial !== initialSeconds) {
    setPrevInitial(initialSeconds);
    setRemaining(Math.max(0, initialSeconds));
  }

  const isRunning = remaining > 0;

  useEffect(() => {
    if (!isRunning) return;

    const id = window.setInterval(() => {
      setRemaining((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    return () => {
      window.clearInterval(id);
    };
  }, [isRunning]);

  return (
    <p data-testid="countdown">
      {remaining === 0 ? 'Batas tahan slot habis' : `Sisa tahan slot: ${remaining} detik`}
    </p>
  );
}
