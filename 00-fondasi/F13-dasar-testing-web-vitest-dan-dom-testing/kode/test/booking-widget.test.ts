// File: test/booking-widget.test.ts
import { fireEvent, getByLabelText, getByRole } from '@testing-library/dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mountBookingWidget } from '../src/booking-widget.ts';

describe('mountBookingWidget (Happy DOM + Testing Library)', () => {
  let container: HTMLDivElement;

  afterEach(() => {
    container?.remove();
    vi.restoreAllMocks();
  });

  it('mengirim data booking yang valid melalui query semantik tanpa bergantung pada class CSS', () => {
    container = document.createElement('div');
    document.body.append(container);

    const onSubmit = vi.fn();
    const widget = mountBookingWidget(container, {
      slots: ['09:00 WIB', '10:30 WIB'],
      onSubmit,
    });

    const nameInput = getByLabelText(container, 'Nama Pasien') as HTMLInputElement;
    const slotSelect = getByLabelText(container, 'Slot Kunjungan') as HTMLSelectElement;
    const submitBtn = getByRole(container, 'button', { name: 'Daftar Antrean' });

    fireEvent.input(nameInput, { target: { value: '  Siti Rahma  ' } });
    fireEvent.change(slotSelect, { target: { value: '10:30 WIB' } });
    fireEvent.click(submitBtn);

    expect(onSubmit).toHaveBeenCalledWith({
      patientName: 'Siti Rahma',
      slot: '10:30 WIB',
    });
    expect(getByRole(container, 'status').textContent).toContain('Siti Rahma');

    widget.destroy();
    expect(container.childElementCount).toBe(0);
  });

  it('menampilkan role="alert" yang aksesibel saat nama pasien terlalu pendek', () => {
    container = document.createElement('div');
    document.body.append(container);

    const onSubmit = vi.fn();
    const widget = mountBookingWidget(container, { slots: ['09:00 WIB'], onSubmit });

    const nameInput = getByLabelText(container, 'Nama Pasien') as HTMLInputElement;
    fireEvent.input(nameInput, { target: { value: 'Ab' } });
    fireEvent.click(getByRole(container, 'button', { name: 'Daftar Antrean' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(nameInput.getAttribute('aria-invalid')).toBe('true');
    const alertBox = getByRole(container, 'alert');
    expect(alertBox.hidden).toBe(false);
    expect(alertBox.textContent).toContain('minimal 3 karakter');

    widget.destroy();
  });
});
