// File: src/use-visibility-sse.ts
import { useEffect, useState } from 'react';

export interface MinimalStream {
  close: () => void;
}

export function useVisibilitySse(openStream: () => MinimalStream): 'active' | 'paused' {
  const [status, setStatus] = useState<'active' | 'paused'>('active');

  useEffect(() => {
    let stream: MinimalStream | null = null;

    function sync() {
      if (document.visibilityState === 'hidden') {
        stream?.close();
        stream = null;
        setStatus('paused');
        return;
      }
      stream?.close();
      stream = openStream();
      setStatus('active');
    }

    document.addEventListener('visibilitychange', sync);
    sync();

    return () => {
      document.removeEventListener('visibilitychange', sync);
      stream?.close();
    };
  }, [openStream]);

  return status;
}
