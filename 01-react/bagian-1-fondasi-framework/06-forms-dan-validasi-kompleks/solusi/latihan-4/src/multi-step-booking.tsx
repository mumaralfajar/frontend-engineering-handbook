// File: src/multi-step-booking.tsx
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

const multiStepSchema = z.object({
  serviceName: z.string({ error: 'Layanan wajib diisi.' }).trim().min(3, {
    error: 'Layanan minimal 3 karakter.',
  }),
  stylistName: z.string({ error: 'Staf wajib diisi.' }).trim().min(2, {
    error: 'Nama staf minimal 2 karakter.',
  }),
  customerName: z.string({ error: 'Nama pelanggan wajib diisi.' }).trim().min(2, {
    error: 'Nama pelanggan minimal 2 karakter.',
  }),
});

type MultiStepValues = z.infer<typeof multiStepSchema>;

export function MultiStepBooking() {
  const [step, setStep] = useState<1 | 2>(1);
  const [summary, setSummary] = useState<string | null>(null);

  const {
    register,
    trigger,
    handleSubmit,
    formState: { errors },
  } = useForm<MultiStepValues>({
    resolver: zodResolver(multiStepSchema),
    shouldUnregister: false,
    defaultValues: {
      serviceName: '',
      stylistName: 'Rani',
      customerName: '',
    },
  });

  async function next() {
    const valid = await trigger(['serviceName', 'stylistName']);
    if (valid) {
      setStep(2);
    }
  }

  return (
    <form
      onSubmit={handleSubmit((data) => {
        setSummary(`${data.customerName} — ${data.serviceName} (${data.stylistName})`);
      })}
      noValidate
    >
      <div hidden={step !== 1}>
        <label htmlFor="step1-service">Layanan</label>
        <input id="step1-service" {...register('serviceName')} />
        {errors.serviceName?.message ? (
          <span role="alert">{errors.serviceName.message}</span>
        ) : null}

        <label htmlFor="step1-stylist">Staf</label>
        <input id="step1-stylist" {...register('stylistName')} />

        <button type="button" onClick={() => void next()}>
          Lanjut
        </button>
      </div>
      <div hidden={step !== 2}>
        <label htmlFor="step2-customer">Pelanggan</label>
        <input id="step2-customer" {...register('customerName')} />
        {errors.customerName?.message ? (
          <span role="alert">{errors.customerName.message}</span>
        ) : null}

        <button type="button" onClick={() => setStep(1)}>
          Kembali
        </button>
        <button type="submit">Kirim</button>
      </div>

      {summary ? <p role="status">{summary}</p> : null}
    </form>
  );
}
