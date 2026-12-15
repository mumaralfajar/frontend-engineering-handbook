// File: src/components/queue-summary.tsx
export interface QueueItem {
  readonly id: string;
  readonly patientName: string;
  readonly status: 'MENUNGGU' | 'CHECKIN' | 'SELESAI';
}

export function QueueSummary({
  items,
  selectedStatus,
  onSelectItem,
}: {
  items: readonly QueueItem[];
  selectedStatus: QueueItem['status'] | 'SEMUA';
  onSelectItem: (id: string) => void;
}) {
  const visible =
    selectedStatus === 'SEMUA'
      ? items
      : items.filter((item) => item.status === selectedStatus);

  const sorted = [...visible].sort((a, b) => a.patientName.localeCompare(b.patientName, 'id-ID'));

  return (
    <ul data-testid="queue-list">
      {sorted.map((item) => (
        <li key={item.id}>
          <button type="button" onClick={() => onSelectItem(item.id)}>
            {item.patientName} ({item.status})
          </button>
        </li>
      ))}
    </ul>
  );
}
