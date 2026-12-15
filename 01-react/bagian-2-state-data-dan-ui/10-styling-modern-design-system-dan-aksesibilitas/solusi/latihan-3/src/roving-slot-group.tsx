// File: src/roving-slot-group.tsx
import { type KeyboardEvent, useRef, useState } from 'react';

const SLOTS = ['09:00', '10:00', '11:00'] as const;

export function RovingSlotGroup() {
  const [activeIndex, setActiveIndex] = useState(0);
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  function moveFocus(nextIndex: number) {
    setActiveIndex(nextIndex);
    refs.current[nextIndex]?.focus();
  }

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      moveFocus((index + 1) % SLOTS.length);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      moveFocus((index - 1 + SLOTS.length) % SLOTS.length);
    } else if (e.key === 'Home') {
      e.preventDefault();
      moveFocus(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      moveFocus(SLOTS.length - 1);
    }
  }

  return (
    <div role="radiogroup" aria-label="Slot jam">
      {SLOTS.map((slot, index) => (
        <button
          key={slot}
          ref={(el) => {
            refs.current[index] = el;
          }}
          type="button"
          role="radio"
          aria-checked={activeIndex === index}
          tabIndex={activeIndex === index ? 0 : -1}
          onClick={() => setActiveIndex(index)}
          onKeyDown={(e) => onKeyDown(e, index)}
        >
          {slot}
        </button>
      ))}
    </div>
  );
}
