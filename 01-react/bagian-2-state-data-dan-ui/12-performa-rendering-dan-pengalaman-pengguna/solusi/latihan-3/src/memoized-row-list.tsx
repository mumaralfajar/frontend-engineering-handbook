// File: src/memoized-row-list.tsx
import { memo, useCallback, useState } from 'react';

const ITEMS = ['AR-101 · Rani', 'AR-102 · Dimas', 'AR-103 · Sinta'] as const;

const RowList = memo(function RowList({
  items,
  onSelect,
  onRender,
}: {
  items: readonly string[];
  onSelect: (label: string) => void;
  onRender: () => void;
}) {
  onRender();
  return (
    <ul>
      {items.map((label) => (
        <li key={label}>
          <button type="button" onClick={() => onSelect(label)}>
            {label}
          </button>
        </li>
      ))}
    </ul>
  );
});

export function MemoizedRowList({ onChildRender }: { onChildRender: () => void }) {
  const [note, setNote] = useState('');
  const [selected, setSelected] = useState<string | null>(null);

  const handleSelect = useCallback((label: string) => {
    setSelected(label);
  }, []);

  return (
    <div>
      <input aria-label="Catatan" value={note} onChange={(e) => setNote(e.target.value)} />
      {selected ? <p role="status">{selected}</p> : null}
      <RowList items={ITEMS} onSelect={handleSelect} onRender={onChildRender} />
    </div>
  );
}
