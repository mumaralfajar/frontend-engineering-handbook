// File: src/app/app.tsx
import { ConsolePage } from '../pages/console/index.ts';

export function App() {
  return (
    <div className="app-shell">
      <header>
        <h1>AntreRapi Console · Modul 18 Feature-Sliced Design</h1>
      </header>
      <ConsolePage />
    </div>
  );
}
