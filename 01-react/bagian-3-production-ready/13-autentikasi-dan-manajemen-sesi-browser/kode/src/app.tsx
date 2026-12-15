// File: src/app.tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SessionConsole } from './components/session-console.tsx';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <div className="app-shell">
        <header>
          <h1>AntreRapi Console · Modul 13 Autentikasi &amp; Sesi Browser</h1>
        </header>
        <main>
          <SessionConsole />
        </main>
      </div>
    </QueryClientProvider>
  );
}
