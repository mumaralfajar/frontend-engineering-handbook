// File: src/app.tsx
import { useState } from 'react';
import { SlotPicker, type SlotOption } from './headless/slot-picker.tsx';
import { validateDesignSystemPackageJson } from './publishing/exports-audit.ts';

const SLOT_OPTIONS: readonly SlotOption[] = [
  { id: '09:00', label: '09:00 WIB' },
  { id: '09:30', label: '09:30 WIB' },
  { id: '10:00', label: '10:00 WIB' },
];

export function App() {
  const [controlledSlot, setControlledSlot] = useState<string>('09:30');
  const publishIssues = validateDesignSystemPackageJson({
    name: '@antrerapi/ui',
    type: 'module',
    sideEffects: false,
    exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
    peerDependencies: { react: '>=19.0.0' },
  });

  return (
    <main className="shell">
      <section className="panel">
        <h1>Headless UI Architecture &amp; Publishing Design System</h1>
        <h2>Controlled SlotPicker</h2>
        <SlotPicker options={SLOT_OPTIONS} value={controlledSlot} onChange={setControlledSlot} />
        <p data-testid="controlled-value">Slot Terpilih: {controlledSlot}</p>
      </section>

      <section className="panel">
        <h2>Audit Paket @antrerapi/ui</h2>
        <p data-testid="publish-status">
          {publishIssues.length === 0 ? 'SIAP PUBLISH ESM' : `${publishIssues.length} masalah`}
        </p>
      </section>
    </main>
  );
}
