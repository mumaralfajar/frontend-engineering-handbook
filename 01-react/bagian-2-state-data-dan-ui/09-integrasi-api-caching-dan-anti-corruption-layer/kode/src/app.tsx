// File: src/app.tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BookingsQueryBoard } from './components/bookings-query-board.tsx';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <div className="app-shell">
        <header>
          <h1>AntreRapi Console · Modul 09 TanStack Query 5 &amp; ACL</h1>
        </header>
        <main>
          <BookingsQueryBoard />
        </main>
      </div>
    </QueryClientProvider>
  );
}
