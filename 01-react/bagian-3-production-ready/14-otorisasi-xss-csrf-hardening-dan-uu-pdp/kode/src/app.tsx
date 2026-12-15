// File: src/app.tsx
import { SecurityConsole } from './components/security-console.tsx';

export function App() {
  return (
    <div className="app-shell">
      <header>
        <h1>AntreRapi Console · Modul 14 Otorisasi, XSS/CSRF &amp; UU PDP</h1>
      </header>
      <main>
        <SecurityConsole />
      </main>
    </div>
  );
}
