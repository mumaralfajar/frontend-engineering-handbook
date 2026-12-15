// File: src/components/slot-roving-toolbar.tsx
import { type KeyboardEvent, useRef } from 'react';

export interface SlotChoice {
  id: string;
  label: string;
  priceRupiah: number;
}

export const SLOT_CHOICES: readonly SlotChoice[] = [
  { id: '09:00', label: '09:00 WIB · Rani', priceRupiah: 120000 },
  { id: '10:00', label: '10:00 WIB · Dimas', priceRupiah: 150000 },
  { id: '11:00', label: '11:00 WIB · Rani', priceRupiah: 120000 },
  { id: '13:00', label: '13:00 WIB · Sinta', priceRupiah: 185000 },
];

export function SlotRovingToolbar({
  selectedId,
  onSelect,
}: {
  selectedId: string;
  onSelect: (slot: SlotChoice) => void;
}) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex = index;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % SLOT_CHOICES.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + SLOT_CHOICES.length) % SLOT_CHOICES.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = SLOT_CHOICES.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    const targetSlot = SLOT_CHOICES[nextIndex];
    if (targetSlot) {
      onSelect(targetSlot);
      buttonRefs.current[nextIndex]?.focus();
    }
  }

  return (
    <div
      role="radiogroup"
      aria-label="Pilih slot jadwal AntreRapi"
      className="flex flex-wrap gap-2"
    >
      {SLOT_CHOICES.map((slot, index) => {
        const isSelected = slot.id === selectedId;
        return (
          <button
            key={slot.id}
            ref={(el) => {
              buttonRefs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={isSelected}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onSelect(slot)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={
              isSelected
                ? 'rounded-md bg-brand-primary px-3 py-2 text-sm font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary'
                : 'rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary'
            }
          >
            {slot.label}
          </button>
        );
      })}
    </div>
  );
}
