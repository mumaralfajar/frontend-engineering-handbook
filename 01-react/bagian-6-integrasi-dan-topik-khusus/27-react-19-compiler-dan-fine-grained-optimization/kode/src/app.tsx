// File: src/app.tsx
import { useState } from 'react';
import { auditReactCompilerReadiness } from './compiler/rules-of-react-audit.ts';
import { QueueSummary, type QueueItem } from './components/queue-summary.tsx';

const SAMPLE_ITEMS: readonly QueueItem[] = [
  { id: 'B-1', patientName: 'Siti Rahma', status: 'MENUNGGU' },
  { id: 'B-2', patientName: 'Budi Santoso', status: 'CHECKIN' },
];

const CLEAN_SNIPPET = `function PureCard({ items }: { items: readonly string[] }) {
  const sorted = [...items].sort();
  return <div>{sorted.length}</div>;
}`;

const IMPURE_SNIPPET = `function DirtyCard(props: { items: string[] }) {
  props.items.sort();
  const id = Math.random();
  return <div>{id}</div>;
}`;

export function App() {
  const [inspectImpure, setInspectImpure] = useState<boolean>(false);
  const [selectedId, setSelectedId] = useState<string>('');

  const audit = auditReactCompilerReadiness(inspectImpure ? IMPURE_SNIPPET : CLEAN_SNIPPET);

  return (
    <main className="shell">
      <section className="panel">
        <h1>React 19 Compiler &amp; Fine-Grained Optimization</h1>
        <button type="button" onClick={() => setInspectImpure((v) => !v)}>
          {inspectImpure ? 'Audit Kode Bersih' : 'Audit Kode Impure'}
        </button>
        <p data-testid="compiler-status">
          Status Compiler: {audit.compilable ? 'SIAP AUTO-MEMOIZE' : `BAILOUT (${audit.findings.length} temuan)`}
        </p>
      </section>

      <section className="panel">
        <h2>Komponen Tanpa Boilerplate useMemo/useCallback</h2>
        <QueueSummary items={SAMPLE_ITEMS} selectedStatus="SEMUA" onSelectItem={setSelectedId} />
        {selectedId && <p data-testid="selected-item">Dipilih: {selectedId}</p>}
      </section>
    </main>
  );
}
