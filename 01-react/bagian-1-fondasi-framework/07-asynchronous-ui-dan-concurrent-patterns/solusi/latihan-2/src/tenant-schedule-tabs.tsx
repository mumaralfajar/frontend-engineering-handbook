// File: src/tenant-schedule-tabs.tsx
import { useState, useTransition } from 'react';

type BranchTab = 'jakarta' | 'makassar';

const BRANCH_ITEMS: Record<BranchTab, readonly string[]> = {
  jakarta: ['09:00 · Potong & Cuci (WIB)', '10:30 · Creambath (WIB)'],
  makassar: ['09:00 · Konsultasi Kulit (WITA)', '11:00 · Facial (WITA)'],
};

export function TenantScheduleTabs() {
  const [activeTab, setActiveTab] = useState<BranchTab>('jakarta');
  const [isPending, startTransition] = useTransition();

  function selectTab(nextTab: BranchTab) {
    startTransition(() => {
      setActiveTab(nextTab);
    });
  }

  return (
    <div>
      <div role="tablist" aria-label="Cabang AntreRapi">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'jakarta'}
          onClick={() => selectTab('jakarta')}
        >
          Salon Melati (WIB)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'makassar'}
          onClick={() => selectTab('makassar')}
        >
          Klinik Sehat (WITA)
        </button>
      </div>

      {isPending ? <p role="status">Memuat jadwal cabang...</p> : null}

      <ul>
        {BRANCH_ITEMS[activeTab].map((entry) => (
          <li key={entry}>{entry}</li>
        ))}
      </ul>
    </div>
  );
}
