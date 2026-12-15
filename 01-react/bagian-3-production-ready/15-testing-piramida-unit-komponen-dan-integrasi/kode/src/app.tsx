// File: src/app.tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { QueuePanel } from './components/queue-panel.tsx';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <div className="app-shell">
        <header>
          <h1>AntreRapi Console · Modul 15 Testing Piramida</h1>
        </header>
        <main>
          <QueuePanel />
        </main>
      </div>
    </QueryClientProvider>
  );
}
