// File: src/components/booking-wizard-form.tsx
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef, useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import {
  SERVICE_CATALOG,
  bookingWizardSchema,
  calculateTotalRupiah,
  formatRupiah,
  maskPhoneNumber,
  type BookingWizardValues,
} from '../schemas/booking-schema.ts';

interface ErrorEntry {
  fieldId: string;
  name: string;
  message: string;
}

function collectErrors(
  errors: ReturnType<typeof useForm<BookingWizardValues>>['formState']['errors'],
): ErrorEntry[] {
  const entries: ErrorEntry[] = [];
  if (errors.serviceId?.message) {
    entries.push({ fieldId: 'wizard-service', name: 'serviceId', message: errors.serviceId.message });
  }
  if (Array.isArray(errors.addons)) {
    errors.addons.forEach((addonErr, index) => {
      if (addonErr?.name?.message) {
        entries.push({
          fieldId: `addon-name-${index}`,
          name: `addons.${index}.name`,
          message: `Layanan tambahan #${index + 1}: ${addonErr.name.message}`,
        });
      }
      if (addonErr?.priceRupiah?.message) {
        entries.push({
          fieldId: `addon-price-${index}`,
          name: `addons.${index}.priceRupiah`,
          message: `Harga tambahan #${index + 1}: ${addonErr.priceRupiah.message}`,
        });
      }
    });
  }
  if (errors.dpRupiah?.message) {
    entries.push({ fieldId: 'wizard-dp', name: 'dpRupiah', message: errors.dpRupiah.message });
  }
  if (errors.customerName?.message) {
    entries.push({
      fieldId: 'wizard-customer-name',
      name: 'customerName',
      message: errors.customerName.message,
    });
  }
  if (errors.customerPhone?.message) {
    entries.push({
      fieldId: 'wizard-customer-phone',
      name: 'customerPhone',
      message: errors.customerPhone.message,
    });
  }
  if (errors.startMinute?.message) {
    entries.push({
      fieldId: 'wizard-start-minute',
      name: 'startMinute',
      message: errors.startMinute.message,
    });
  }
  if (errors.endMinute?.message) {
    entries.push({
      fieldId: 'wizard-end-minute',
      name: 'endMinute',
      message: errors.endMinute.message,
    });
  }
  return entries;
}

export function BookingWizardForm() {
  const [step, setStep] = useState<1 | 2>(1);
  const [submittedRecord, setSubmittedRecord] = useState<{
    values: BookingWizardValues;
    totalRupiah: number;
    idempotencyKey: string;
  } | null>(null);
  const [focusSummaryNonce, setFocusSummaryNonce] = useState(0);
  const errorSummaryRef = useRef<HTMLDivElement>(null);

  const {
    register,
    control,
    handleSubmit,
    trigger,
    watch,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<BookingWizardValues>({
    resolver: zodResolver(bookingWizardSchema),
    mode: 'onSubmit',
    defaultValues: {
      serviceId: 'svc-potong-cuci',
      addons: [{ name: 'Tonic Kulit Kepala', priceRupiah: 35000 }],
      dpRupiah: 50000,
      customerName: '',
      customerPhone: '',
      outletTimeZone: 'Asia/Jakarta',
      startMinute: 600,
      endMinute: 660,
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'addons',
  });

  const watchedServiceId = watch('serviceId');
  const watchedAddons = watch('addons');
  const totalRupiah = calculateTotalRupiah(watchedServiceId, watchedAddons);
  const errorList = collectErrors(errors);

  useEffect(() => {
    if (focusSummaryNonce > 0 && errorList.length > 0) {
      errorSummaryRef.current?.focus();
    }
  }, [focusSummaryNonce, errorList.length]);

  async function handleNextStep() {
    const step1Valid = await trigger(['serviceId', 'addons', 'dpRupiah']);
    if (step1Valid) {
      setStep(2);
      return;
    }
    setFocusSummaryNonce((n) => n + 1);
  }

  const onValidSubmit = handleSubmit(
    (values) => {
      const total = calculateTotalRupiah(values.serviceId, values.addons);
      setSubmittedRecord({
        values,
        totalRupiah: total,
        idempotencyKey: crypto.randomUUID(),
      });
    },
    () => {
      setFocusSummaryNonce((n) => n + 1);
    },
  );

  return (
    <section className="panel" aria-labelledby="booking-wizard-title">
      <h2 id="booking-wizard-title">
        Wizard booking bertahap (React Hook Form + Zod 4) — Langkah {step} dari 2
      </h2>

      {errorList.length > 0 ? (
        <div
          ref={errorSummaryRef}
          tabIndex={-1}
          role="alert"
          className="error-summary"
          aria-labelledby="wizard-error-summary-heading"
        >
          <strong id="wizard-error-summary-heading">
            Periksa {errorList.length} kesalahan input berikut:
          </strong>
          <ul>
            {errorList.map((err) => (
              <li key={err.fieldId}>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setFocus(err.name as keyof BookingWizardValues)}
                >
                  {err.message}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <form onSubmit={onValidSubmit} className="field-grid" noValidate>
        <div className="field-grid" hidden={step !== 1}>
            <div className="field-row">
              <label htmlFor="wizard-service">Layanan utama</label>
              <select
                id="wizard-service"
                aria-invalid={Boolean(errors.serviceId)}
                {...register('serviceId')}
              >
                {SERVICE_CATALOG.map((svc) => (
                  <option key={svc.id} value={svc.id}>
                    {svc.label} ({formatRupiah(svc.basePriceRupiah)})
                  </option>
                ))}
              </select>
              {errors.serviceId?.message ? (
                <span className="field-error">{errors.serviceId.message}</span>
              ) : null}
            </div>

            <fieldset className="field-grid">
              <legend>Layanan tambahan dinamis</legend>
              {fields.map((field, index) => {
                const nameErr = errors.addons?.[index]?.name?.message;
                const priceErr = errors.addons?.[index]?.priceRupiah?.message;
                return (
                  <div key={field.id} className="addon-row">
                    <div className="field-row">
                      <label htmlFor={`addon-name-${index}`}>Nama tambahan #{index + 1}</label>
                      <input
                        id={`addon-name-${index}`}
                        aria-invalid={Boolean(nameErr)}
                        {...register(`addons.${index}.name`)}
                      />
                      {nameErr ? <span className="field-error">{nameErr}</span> : null}
                    </div>

                    <div className="field-row">
                      <label htmlFor={`addon-price-${index}`}>Harga (Rp)</label>
                      <input
                        id={`addon-price-${index}`}
                        type="number"
                        aria-invalid={Boolean(priceErr)}
                        {...register(`addons.${index}.priceRupiah`, { valueAsNumber: true })}
                      />
                      {priceErr ? <span className="field-error">{priceErr}</span> : null}
                    </div>

                    <button
                      type="button"
                      className="secondary"
                      onClick={() => remove(index)}
                      aria-label={`Hapus layanan tambahan #${index + 1}`}
                    >
                      Hapus
                    </button>
                  </div>
                );
              })}

              <div>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => append({ name: '', priceRupiah: 25000 })}
                >
                  + Tambah layanan tambahan
                </button>
              </div>
            </fieldset>

            <div className="field-row">
              <label htmlFor="wizard-dp">
                Uang muka / DP (Total saat ini: {formatRupiah(totalRupiah)})
              </label>
              <input
                id="wizard-dp"
                type="number"
                aria-invalid={Boolean(errors.dpRupiah)}
                aria-describedby={errors.dpRupiah ? 'wizard-dp-error' : undefined}
                {...register('dpRupiah', { valueAsNumber: true })}
              />
              {errors.dpRupiah?.message ? (
                <span id="wizard-dp-error" className="field-error">
                  {errors.dpRupiah.message}
                </span>
              ) : null}
            </div>

            <div>
              <button type="button" onClick={() => void handleNextStep()}>
                Lanjut ke data pelanggan
              </button>
            </div>
        </div>
        <div className="field-grid" hidden={step !== 2}>
            <div className="field-row">
              <label htmlFor="wizard-customer-name">Nama pelanggan</label>
              <input
                id="wizard-customer-name"
                aria-invalid={Boolean(errors.customerName)}
                aria-describedby={errors.customerName ? 'wizard-customer-name-err' : undefined}
                {...register('customerName')}
              />
              {errors.customerName?.message ? (
                <span id="wizard-customer-name-err" className="field-error">
                  {errors.customerName.message}
                </span>
              ) : null}
            </div>

            <div className="field-row">
              <label htmlFor="wizard-customer-phone">Nomor telepon pelanggan</label>
              <input
                id="wizard-customer-phone"
                aria-invalid={Boolean(errors.customerPhone)}
                aria-describedby={errors.customerPhone ? 'wizard-customer-phone-err' : undefined}
                placeholder="081234567890"
                {...register('customerPhone')}
              />
              {errors.customerPhone?.message ? (
                <span id="wizard-customer-phone-err" className="field-error">
                  {errors.customerPhone.message}
                </span>
              ) : null}
            </div>

            <div className="field-row">
              <label htmlFor="wizard-timezone">Zona waktu outlet</label>
              <select id="wizard-timezone" {...register('outletTimeZone')}>
                <option value="Asia/Jakarta">Asia/Jakarta (WIB)</option>
                <option value="Asia/Makassar">Asia/Makassar (WITA)</option>
                <option value="Asia/Jayapura">Asia/Jayapura (WIT)</option>
              </select>
            </div>

            <div className="field-inline">
              <div className="field-row">
                <label htmlFor="wizard-start-minute">Menit mulai (contoh 600 = 10:00)</label>
                <input
                  id="wizard-start-minute"
                  type="number"
                  aria-invalid={Boolean(errors.startMinute)}
                  {...register('startMinute', { valueAsNumber: true })}
                />
                {errors.startMinute?.message ? (
                  <span className="field-error">{errors.startMinute.message}</span>
                ) : null}
              </div>

              <div className="field-row">
                <label htmlFor="wizard-end-minute">Menit selesai (contoh 660 = 11:00)</label>
                <input
                  id="wizard-end-minute"
                  type="number"
                  aria-invalid={Boolean(errors.endMinute)}
                  {...register('endMinute', { valueAsNumber: true })}
                />
                {errors.endMinute?.message ? (
                  <span className="field-error">{errors.endMinute.message}</span>
                ) : null}
              </div>
            </div>

            <div className="field-inline">
              <button type="button" className="secondary" onClick={() => setStep(1)}>
                Kembali ke layanan
              </button>
              <button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Menyimpan...' : 'Simpan booking'}
              </button>
            </div>
        </div>
      </form>

      {submittedRecord ? (
        <div className="success-banner" role="status" style={{ marginTop: '1rem' }}>
          <strong>Booking tersimpan</strong> — {submittedRecord.values.customerName} (
          {maskPhoneNumber(submittedRecord.values.customerPhone)}) · Total{' '}
          {formatRupiah(submittedRecord.totalRupiah)} · DP{' '}
          {formatRupiah(submittedRecord.values.dpRupiah)} ·{' '}
          {submittedRecord.values.outletTimeZone} · key:{' '}
          <code>{submittedRecord.idempotencyKey.slice(0, 8)}</code>
        </div>
      ) : null}
    </section>
  );
}
