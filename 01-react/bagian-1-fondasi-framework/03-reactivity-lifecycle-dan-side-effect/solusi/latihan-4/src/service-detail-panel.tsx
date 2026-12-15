// File: src/service-detail-panel.tsx
import { useCallback, useEffect, useRef, useState } from 'react';

export interface ServiceDetailPanelProps {
  readonly serviceId: string;
  readonly onObserverDisconnect?: (() => void) | undefined;
}

export function ServiceDetailPanel({ serviceId, onObserverDisconnect }: ServiceDetailPanelProps) {
  const [loadedState, setLoadedState] = useState<{
    readonly serviceId: string;
    readonly title: string;
  }>({ serviceId, title: 'Memuat layanan...' });

  const onDisconnectRef = useRef(onObserverDisconnect);
  useEffect(() => {
    onDisconnectRef.current = onObserverDisconnect;
  }, [onObserverDisconnect]);

  useEffect(() => {
    const controller = new AbortController();

    fetch(`/api/services/${serviceId}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { readonly name: string };
        if (!controller.signal.aborted) {
          setLoadedState({ serviceId, title: data.name });
        }
      })
      .catch((err: unknown) => {
        if ((err instanceof Error && err.name === 'AbortError') || controller.signal.aborted) {
          return;
        }
        setLoadedState({ serviceId, title: 'Gagal memuat layanan' });
      });

    return () => {
      controller.abort();
    };
  }, [serviceId]);

  const panelRef = useCallback((node: HTMLElement | null) => {
    if (node === null || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {});
    observer.observe(node);
    return () => {
      observer.disconnect();
      onDisconnectRef.current?.();
    };
  }, []);

  const displayTitle = loadedState.serviceId === serviceId ? loadedState.title : 'Memuat layanan...';

  return (
    <section ref={panelRef} aria-label={`Detail ${serviceId}`}>
      <h2 data-testid="service-title">{displayTitle}</h2>
    </section>
  );
}
