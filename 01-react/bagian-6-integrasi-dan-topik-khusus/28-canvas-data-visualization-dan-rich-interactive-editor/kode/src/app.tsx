// File: src/app.tsx
import { useState, type KeyboardEvent } from 'react';
import type { HourlyOccupancy } from './canvas/queue-chart.ts';
import { OccupancyCanvas } from './components/occupancy-canvas.tsx';
import {
  formatMinutesLabel,
  shiftSlotMinutes,
  type SchedulerSlot,
} from './scheduler/slot-drag-engine.ts';

const OCCUPANCY: readonly HourlyOccupancy[] = [
  { hourLabel: '08:00', count: 4 },
  { hourLabel: '09:00', count: 9 },
  { hourLabel: '10:00', count: 6 },
];

const INITIAL_SLOTS: readonly SchedulerSlot[] = [
  { id: 'SL-1', patientName: 'Siti Rahma', startMinutes: 9 * 60 },
  { id: 'SL-2', patientName: 'Budi Santoso', startMinutes: 10 * 60 },
];

export function App() {
  const [slots, setSlots] = useState<readonly SchedulerSlot[]>(INITIAL_SLOTS);
  const [announcement, setAnnouncement] = useState<string>('');

  function moveSlot(slotId: string, deltaMinutes: number) {
    setSlots((prev) => {
      const next = shiftSlotMinutes(prev, slotId, deltaMinutes);
      const updated = next.find((s) => s.id === slotId);
      if (updated) {
        setAnnouncement(`Jadwal ${updated.patientName} dipindah ke ${formatMinutesLabel(updated.startMinutes)}.`);
      }
      return next;
    });
  }

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>, slotId: string) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      moveSlot(slotId, 15);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      moveSlot(slotId, -15);
    }
  }

  return (
    <main className="shell">
      <section className="panel">
        <h1>Canvas Okupansi &amp; Scheduler Interaktif AntreRapi</h1>
        <OccupancyCanvas data={OCCUPANCY} />
      </section>

      <section className="panel">
        <h2>Atur Slot Jadwal (Keyboard Panah / Tombol ±15 Menit)</h2>
        {slots.map((slot) => (
          <div
            key={slot.id}
            className="slot-row"
            tabIndex={0}
            aria-label={`Slot ${slot.patientName} ${formatMinutesLabel(slot.startMinutes)}`}
            onKeyDown={(e) => handleKeyDown(e, slot.id)}
          >
            <span>
              <strong>{slot.patientName}</strong> —{' '}
              <span data-testid={`time-${slot.id}`}>{formatMinutesLabel(slot.startMinutes)}</span>
            </span>
            <button type="button" onClick={() => moveSlot(slot.id, 15)}>
              Geser +15m ({slot.id})
            </button>
          </div>
        ))}
        <p role="status" aria-live="polite" data-testid="scheduler-live">
          {announcement}
        </p>
      </section>
    </main>
  );
}
