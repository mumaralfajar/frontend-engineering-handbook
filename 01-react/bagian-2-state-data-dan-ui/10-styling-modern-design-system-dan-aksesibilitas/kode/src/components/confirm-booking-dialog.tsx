// File: src/components/confirm-booking-dialog.tsx
import * as Dialog from '@radix-ui/react-dialog';
import { useState } from 'react';
import type { SlotChoice } from './slot-roving-toolbar.tsx';
import { Button } from './ui/button.tsx';

function formatRupiah(amountRupiah: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amountRupiah);
}

export function ConfirmBookingDialog({ selectedSlot }: { selectedSlot: SlotChoice }) {
  const [open, setOpen] = useState(false);
  const [confirmedNote, setConfirmedNote] = useState<string | null>(null);

  function handleConfirm() {
    setConfirmedNote(
      `Booking slot ${selectedSlot.id} (${formatRupiah(selectedSlot.priceRupiah)}) dikonfirmasi.`,
    );
    setOpen(false);
  }

  return (
    <div className="space-y-3">
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger asChild>
          <Button variant="primary">Konfirmasi slot {selectedSlot.id}</Button>
        </Dialog.Trigger>

        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-slate-950/50" />
          <Dialog.Content className="fixed top-1/2 left-1/2 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-slate-200 bg-white p-6 shadow-xl focus:outline-none">
            <Dialog.Title className="text-lg font-semibold text-slate-900">
              Konfirmasi reservasi AntreRapi
            </Dialog.Title>
            <Dialog.Description className="mt-2 text-sm text-slate-700">
              Pastikan pelanggan siap check-in pada slot {selectedSlot.label} dengan tarif{' '}
              {formatRupiah(selectedSlot.priceRupiah)}.
            </Dialog.Description>

            <div className="mt-5 flex justify-end gap-2">
              <Dialog.Close asChild>
                <Button variant="secondary" size="sm">
                  Batal
                </Button>
              </Dialog.Close>
              <Button variant="primary" size="sm" onClick={handleConfirm}>
                Ya, konfirmasi
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <div aria-live="polite">
        {confirmedNote ? (
          <p
            role="status"
            className="rounded-md border border-green-700 bg-green-50 px-3 py-2 text-sm text-green-900"
          >
            {confirmedNote}
          </p>
        ) : null}
      </div>
    </div>
  );
}
