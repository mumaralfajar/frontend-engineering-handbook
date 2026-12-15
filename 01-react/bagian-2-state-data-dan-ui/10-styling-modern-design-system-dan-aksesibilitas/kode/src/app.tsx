// File: src/app.tsx
import { useState } from 'react';
import { ConfirmBookingDialog } from './components/confirm-booking-dialog.tsx';
import { SLOT_CHOICES, SlotRovingToolbar } from './components/slot-roving-toolbar.tsx';

export function App() {
  const [selectedSlot, setSelectedSlot] = useState(SLOT_CHOICES[0]!);

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold text-slate-900">
          AntreRapi Console · Modul 10 Design System &amp; WCAG 2.2 AA
        </h1>
        <p className="text-sm text-slate-600">
          Tenant aktif: salon-melati.antrerapi.test (WIB · Asia/Jakarta)
        </p>
      </header>

      <main>
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold">Pilih slot (Navigasi panah / Home / End)</h2>
          <SlotRovingToolbar selectedId={selectedSlot.id} onSelect={setSelectedSlot} />
          <ConfirmBookingDialog selectedSlot={selectedSlot} />
        </section>
      </main>
    </div>
  );
}
