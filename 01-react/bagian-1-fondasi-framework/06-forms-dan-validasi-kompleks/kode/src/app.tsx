// File: src/app.tsx
import { BookingWizardForm } from './components/booking-wizard-form.tsx';
import { QuickCheckinForm } from './components/quick-checkin-form.tsx';

export function App() {
  return (
    <main className="app-shell">
      <header>
        <h1>AntreRapi Console · Modul 06 Forms & Validasi Kompleks</h1>
        <p>Tenant aktif: salon-melati.antrerapi.test (WIB · Asia/Jakarta)</p>
      </header>
      <QuickCheckinForm />
      <BookingWizardForm />
    </main>
  );
}
