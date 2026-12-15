// File: src/cancel-booking-dialog.tsx
import * as Dialog from '@radix-ui/react-dialog';
import { useState } from 'react';

export function CancelBookingDialog({ bookingCode }: { bookingCode: string }) {
  const [open, setOpen] = useState(false);
  const [cancelled, setCancelled] = useState(false);

  return (
    <div>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger asChild>
          <button type="button">Batalkan {bookingCode}</button>
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay />
          <Dialog.Content>
            <Dialog.Title>Batalkan reservasi {bookingCode}?</Dialog.Title>
            <Dialog.Description>
              Slot akan langsung dibuka kembali untuk pelanggan lain.
            </Dialog.Description>
            <Dialog.Close asChild>
              <button type="button">Kembali</button>
            </Dialog.Close>
            <button
              type="button"
              onClick={() => {
                setCancelled(true);
                setOpen(false);
              }}
            >
              Ya, batalkan
            </button>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      {cancelled ? <p role="status">Reservasi {bookingCode} dibatalkan.</p> : null}
    </div>
  );
}
