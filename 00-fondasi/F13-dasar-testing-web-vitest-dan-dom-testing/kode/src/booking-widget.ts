// File: src/booking-widget.ts
export interface BookingSubmission {
  readonly patientName: string;
  readonly slot: string;
}

export interface BookingWidgetOptions {
  readonly slots: readonly string[];
  readonly onSubmit: (payload: BookingSubmission) => void;
}

export function mountBookingWidget(
  container: HTMLElement,
  { slots, onSubmit }: BookingWidgetOptions,
) {
  if (slots.length === 0) {
    throw new RangeError('Minimal 1 slot kunjungan wajib tersedia.');
  }
  container.replaceChildren();

  const form = document.createElement('form');
  form.setAttribute('aria-label', 'Formulir Pendaftaran Antrean');

  const nameLabel = document.createElement('label');
  nameLabel.htmlFor = 'booking-patient-name';
  nameLabel.textContent = 'Nama Pasien';

  const nameInput = document.createElement('input');
  nameInput.id = 'booking-patient-name';
  nameInput.type = 'text';
  nameInput.name = 'patientName';

  const slotLabel = document.createElement('label');
  slotLabel.htmlFor = 'booking-slot-select';
  slotLabel.textContent = 'Slot Kunjungan';

  const slotSelect = document.createElement('select');
  slotSelect.id = 'booking-slot-select';
  slotSelect.name = 'slot';
  for (const slot of slots) {
    const option = document.createElement('option');
    option.value = slot;
    option.textContent = slot;
    slotSelect.append(option);
  }

  const submitBtn = document.createElement('button');
  submitBtn.type = 'submit';
  submitBtn.textContent = 'Daftar Antrean';

  const errorEl = document.createElement('p');
  errorEl.id = 'booking-patient-error';
  errorEl.setAttribute('role', 'alert');
  errorEl.hidden = true;

  const statusEl = document.createElement('p');
  statusEl.setAttribute('role', 'status');
  statusEl.setAttribute('aria-live', 'polite');

  const handleSubmit = (event: SubmitEvent) => {
    event.preventDefault();
    const trimmedName = nameInput.value.trim();
    if (trimmedName.length < 3) {
      errorEl.hidden = false;
      errorEl.textContent = 'Nama pasien minimal 3 karakter.';
      nameInput.setAttribute('aria-invalid', 'true');
      nameInput.setAttribute('aria-describedby', errorEl.id);
      statusEl.textContent = '';
      return;
    }

    errorEl.hidden = true;
    errorEl.textContent = '';
    nameInput.removeAttribute('aria-invalid');
    nameInput.removeAttribute('aria-describedby');
    const selectedSlot = slotSelect.value;
    onSubmit({ patientName: trimmedName, slot: selectedSlot });
    statusEl.textContent = `Antrean tercatat untuk ${trimmedName} pada slot ${selectedSlot}.`;
  };

  form.addEventListener('submit', handleSubmit);
  form.append(nameLabel, nameInput, slotLabel, slotSelect, submitBtn, errorEl, statusEl);
  container.append(form);

  return {
    destroy(): void {
      form.removeEventListener('submit', handleSubmit);
      container.replaceChildren();
    },
  };
}
