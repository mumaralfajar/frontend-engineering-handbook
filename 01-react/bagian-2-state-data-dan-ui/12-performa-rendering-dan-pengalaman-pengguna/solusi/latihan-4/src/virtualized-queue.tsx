// File: src/virtualized-queue.tsx
import { useVirtualizer } from '@tanstack/react-virtual';
import { useRef } from 'react';

export function VirtualizedQueue({ items }: { items: readonly string[] }) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 40,
    overscan: 3,
    initialRect: { width: 640, height: 320 },
    observeElementRect: (instance, cb) => {
      const element = instance.scrollElement;
      if (!element) {
        return;
      }
      const rect = element.getBoundingClientRect();
      cb(
        rect.height > 0 && rect.width > 0
          ? { width: rect.width, height: rect.height }
          : { width: 640, height: 320 },
      );
      if (typeof ResizeObserver === 'undefined') {
        return;
      }
      const observer = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (entry && entry.contentRect.height > 0 && entry.contentRect.width > 0) {
          cb({ width: entry.contentRect.width, height: entry.contentRect.height });
        }
      });
      observer.observe(element);
      return () => observer.disconnect();
    },
  });

  return (
    <div ref={scrollRef} style={{ height: '320px', overflow: 'auto' }}>
      <div style={{ height: `${virtualizer.getTotalSize()}px`, position: 'relative' }}>
        {virtualizer.getVirtualItems().map((vItem) => (
          <div
            key={vItem.key}
            data-testid="vq-row"
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              height: `${vItem.size}px`,
              transform: `translateY(${vItem.start}px)`,
            }}
          >
            {items[vItem.index]}
          </div>
        ))}
      </div>
    </div>
  );
}
