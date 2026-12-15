// File: src/customer-contact-form.tsx
import { type FormEvent, useRef, useState } from 'react';

interface ContactErrors {
  fullName?: string;
  phone?: string;
}

export function CustomerContactForm() {
  const [errors, setErrors] = useState<ContactErrors>({});
  const [savedName, setSavedName] = useState<string | null>(null);

  const nameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const fullName = String(formData.get('fullName') ?? '').trim();
    const phone = String(formData.get('phone') ?? '').trim();

    const nextErrors: ContactErrors = {};
    if (fullName.length < 2) {
      nextErrors.fullName = 'Nama pelanggan minimal 2 karakter.';
    }
    if (!/^08\d{8,11}$/.test(phone)) {
      nextErrors.phone = 'Nomor telepon wajib diawali 08 (10–13 digit).';
    }

    if (nextErrors.fullName || nextErrors.phone) {
      setErrors(nextErrors);
      setSavedName(null);
      if (nextErrors.fullName) {
        nameRef.current?.focus();
      } else if (nextErrors.phone) {
        phoneRef.current?.focus();
      }
      return;
    }

    setErrors({});
    setSavedName(fullName);
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      {errors.fullName || errors.phone ? (
        <div role="alert">
          <strong>Validasi gagal:</strong> {errors.fullName ?? errors.phone}
        </div>
      ) : null}

      <div>
        <label htmlFor="contact-name">Nama pelanggan</label>
        <input
          ref={nameRef}
          id="contact-name"
          name="fullName"
          aria-invalid={Boolean(errors.fullName)}
          aria-describedby={errors.fullName ? 'contact-name-err' : undefined}
        />
        {errors.fullName ? <span id="contact-name-err">{errors.fullName}</span> : null}
      </div>

      <div>
        <label htmlFor="contact-phone">Nomor WhatsApp</label>
        <input
          ref={phoneRef}
          id="contact-phone"
          name="phone"
          aria-invalid={Boolean(errors.phone)}
          aria-describedby={errors.phone ? 'contact-phone-err' : undefined}
        />
        {errors.phone ? <span id="contact-phone-err">{errors.phone}</span> : null}
      </div>

      <button type="submit">Simpan kontak</button>
      {savedName ? <p role="status">Kontak {savedName} tersimpan.</p> : null}
    </form>
  );
}
