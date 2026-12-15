// File: src/app.tsx
import { useRef, useState } from 'react';
import { LegacyInputBridge } from './migration/compat-bridge.tsx';
import { scanLegacyReactCode } from './migration/legacy-scanner.ts';

const LEGACY_SAMPLE = `
const url = process.env.REACT_APP_API_URL;
const Btn = React.forwardRef((props, ref) => <button ref={ref} />);
Btn.defaultProps = { type: 'button' };
ReactDOM.render(<Btn />, document.getElementById('root'));
`;

const MODERN_SAMPLE = `
createRoot(document.getElementById('root')!).render(<App />);
`;

export function App() {
  const [scanLegacy, setScanLegacy] = useState<boolean>(true);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const tasks = scanLegacyReactCode(scanLegacy ? LEGACY_SAMPLE : MODERN_SAMPLE);

  return (
    <main className="shell">
      <section className="panel">
        <h1>Migrasi React Legacy (CRA/Webpack → Vite 8 &amp; React 19)</h1>
        <button type="button" onClick={() => setScanLegacy((v) => !v)}>
          {scanLegacy ? 'Pindai Kode Modern' : 'Pindai Kode Legacy'}
        </button>
        <p data-testid="task-count">Temuan Migrasi: {tasks.length}</p>
        <ul>
          {tasks.map((t) => (
            <li key={t.pattern}>
              <strong>[{t.priority}]</strong> {t.pattern} — {t.recommendation}
            </li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <h2>React 19 Native ref-as-prop</h2>
        <LegacyInputBridge label="Nama Klinik" ref={inputRef} />
        <button type="button" onClick={() => inputRef.current?.focus()}>
          Fokus Input
        </button>
      </section>
    </main>
  );
}
