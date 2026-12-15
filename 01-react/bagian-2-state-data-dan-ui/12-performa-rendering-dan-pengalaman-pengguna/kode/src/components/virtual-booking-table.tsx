// File: src/components/virtual-booking-table.tsx
import { useVirtualizer } from '@tanstack/react-virtual';
import { memo, useMemo, useRef } from 'react';
import {
  formatRupiah,
  maskPhoneNumber,
  type BookingReportRow,
} from '../domain/booking-report.ts';

export const RevenueSummaryCard = memo(function RevenueSummaryCard({
  rows,
  onExport,
  onRenderCount,
}: {
  rows: readonly BookingReportRow[];
  onExport: () => void;
  onRenderCount?: () => void;
}) {
  onRenderCount?.();

  const totalRupiah = useMemo(
    () => rows.reduce((sum, row) => sum + row.totalRupiah, 0),
    [rows],
  );

  return (
    <section className="panel" aria-labelledby="summary-heading">
      <h2 id="summary-heading">Ringkasan omzet</h2>
      <p>
        Total {rows.length} transaksi: <strong>{formatRupiah(totalRupiah)}</strong>
      </p>
      <button type="button" onClick={onExport}>
        Ekspor CSV via Web Worker
      </button>
    </section>
  );
});

export const VirtualBookingTable = memo(function VirtualBookingTable({
  rows,
}: {
  rows: readonly BookingReportRow[];
}) {
  const parentRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 44,
    overscan: 5,
    initialRect: { width: 800, height: 360 },
    observeElementRect: (instance, cb) => {
      const element = instance.scrollElement;
      if (!element) {
        return;
      }
      const rect = element.getBoundingClientRect();
      cb(
        rect.height > 0 && rect.width > 0
          ? { width: rect.width, height: rect.height }
          : { width: 800, height: 360 },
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

  const virtualItems = virtualizer.getVirtualItems();

  return (
    <section className="panel" aria-labelledby="virtual-list-heading">
      <h2 id="virtual-list-heading">Daftar booking tervirtualisasi ({rows.length} baris)</h2>
      <div
        ref={parentRef}
        role="region"
        className="scroll-viewport"
        tabIndex={0}
        aria-label="Daftar booking"
      >
        <div
          style={{
            height: `${virtualizer.getTotalSize()}px`,
            width: '100%',
            position: 'relative',
          }}
        >
          {virtualItems.map((virtualRow) => {
            const row = rows[virtualRow.index];
            if (!row) {
              return null;
            }
            return (
              <div
                key={row.id}
                data-testid="virtual-row"
                className="virtual-row"
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: `${virtualRow.size}px`,
                  transform: `translateY(${virtualRow.start}px)`,
                }}
              >
                <span>
                  <strong>{row.id}</strong> — {row.customerName} (
                  {maskPhoneNumber(row.customerPhone)})
                </span>
                <span>{formatRupiah(row.totalRupiah)}</span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
});
