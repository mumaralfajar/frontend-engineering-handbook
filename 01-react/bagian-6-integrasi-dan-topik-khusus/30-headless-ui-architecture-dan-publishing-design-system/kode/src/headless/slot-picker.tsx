// File: src/headless/slot-picker.tsx
import { useRef, type KeyboardEvent, type ReactElement } from 'react';
import { Slot } from './slot.tsx';
import { useControllableState } from './use-controllable-state.ts';

export interface SlotOption {
  readonly id: string;
  readonly label: string;
}

export function SlotPicker({
  options,
  value,
  defaultValue,
  onChange,
  asChild = false,
  renderOption,
}: {
  options: readonly SlotOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (nextId: string) => void;
  asChild?: boolean;
  renderOption?: (option: SlotOption, state: 'selected' | 'idle') => ReactElement;
}) {
  const [selectedId, setSelectedId] = useControllableState<string>({
    value,
    defaultValue: defaultValue ?? options[0]?.id ?? '',
    onChange,
  });
  const btnRefs = useRef<(HTMLElement | null)[]>([]);

  function handleKeyDown(e: KeyboardEvent<HTMLElement>, index: number) {
    let nextIndex = index;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % options.length;
    else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + options.length) % options.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = options.length - 1;
    else return;

    e.preventDefault();
    const nextOption = options[nextIndex];
    if (nextOption) {
      setSelectedId(nextOption.id);
      btnRefs.current[nextIndex]?.focus();
    }
  }

  return (
    <div role="radiogroup" aria-label="Pilih slot kunjungan">
      {options.map((opt, idx) => {
        const isSelected = selectedId === opt.id;
        const dataState = isSelected ? 'selected' : 'idle';
        const commonProps = {
          role: 'radio' as const,
          'aria-checked': isSelected,
          'data-state': dataState,
          tabIndex: isSelected ? 0 : -1,
          className: 'slot-btn',
          onClick: () => setSelectedId(opt.id),
          onKeyDown: (e: KeyboardEvent<HTMLElement>) => handleKeyDown(e, idx),
        };

        if (asChild && renderOption) {
          return (
            <Slot key={opt.id} {...commonProps}>
              {renderOption(opt, dataState)}
            </Slot>
          );
        }

        return (
          <button
            key={opt.id}
            type="button"
            ref={(el) => {
              btnRefs.current[idx] = el;
            }}
            {...commonProps}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
