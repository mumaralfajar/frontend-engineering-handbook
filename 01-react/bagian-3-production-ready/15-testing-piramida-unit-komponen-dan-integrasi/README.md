# Modul 15 · Testing piramida: unit, komponen & integrasi

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian III:** Production-ready · **Level:** Menengah · **Estimasi:** ±5 jam
>
> **Prasyarat:** [Modul 14 · Otorisasi, XSS/CSRF hardening & UU PDP](../14-otorisasi-xss-csrf-hardening-dan-uu-pdp/README.md), [Testing Trophy](../../../05-lampiran/glosarium.md#testing-trophy), [Testing Library](../../../05-lampiran/glosarium.md#testing-library), [MSW](../../../05-lampiran/glosarium.md#msw), Node.js `>= 26`, dan pnpm `>= 10`

Menulis puluhan test yang hanya memeriksa apakah fungsi mock dipanggil atau mencari elemen lewat `container.querySelector('.btn-primary')` menghasilkan test suite yang rapuh saat refactor sekaligus gagal menangkap bug nyata di browser. Sebaliknya, menyusun test mengikuti **Testing Trophy** memastikan setiap lapisan—dari logika tarif murni, custom hook, integrasi UI dengan [MSW 3](../../../05-lampiran/glosarium.md#msw), hingga audit aksesibilitas **`axe-core`**—memberikan keyakinan rilis yang tinggi.

Modul ini membahas piramida/trofi pengujian di React menggunakan **Vitest 5**, **React Testing Library + `user-event`** dengan query berbasis aksesibilitas (`getByRole`/`getByLabelText`), simulasi kegagalan jaringan `server.use` di **MSW 3**, pengujian custom hook memakai `renderHook`, serta audit aksesibilitas otomatis via **`axe-core`**.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Menentukan cakupan yang tepat antara **unit test** (domain integer IDR `BR-02`), **hook test** (`renderHook`), dan **integration test** komponen UI.
2. Menulis query **React Testing Library** dan interaksi `user-event` berbasis peran ARIA dan label aksesibel (`getByRole`, `getByLabelText`), bukan detail implementasi internal.
3. Mensimulasikan skenario sukses, `409 Conflict`, dan `500 Internal Server Error` beserta alur retry menggunakan **MSW 3** (`server.use` & `onUnhandledFrame: 'error'`).
4. Menjalankan audit aksesibilitas DOM otomatis di Vitest memakai **`axe-core`** (`jsdom`) agar pelanggaran WCAG 2.2 tertangkap sebelum CI E2E.

---

## Konsep

```mermaid
flowchart BT
    A["Static Analysis (TypeScript 7 Strict)"] --> B["Unit Tests (Pricing / Domain Murni)"]
    B --> C["Integration Tests (RTL + TanStack Query + MSW 3 + axe-core)"]
    C --> D["E2E Tests (Playwright — Modul 16)"]
```

### Masalah yang diselesaikan

Suite test frontend sering jatuh ke dua ekstrem: mengetes detail implementasi (misalnya membaca state internal komponen atau selector CSS) sehingga langsung merah ketika styling berubah, atau mengandalkan mock `globalThis.fetch` manual yang membuat kode UI tampak hijau padahal header HTTP, URL, maupun status `409`/`500` salah total.

### 1. Query Aksesibel & `user-event`

React Testing Library mendorong pengujian dari sudut pandang pengguna: mencari tombol lewat `getByRole('button', { name: 'Check-in AR-101' })` dan input lewat `getByLabelText('Cari pelanggan:')`. Bila elemen sulit dicari dengan query aksesibel, biasanya markup HTML komponen memang belum aksesibel bagi pembaca layar.

### 2. Integrasi Jaringan Nyata dengan MSW 3 & `renderHook`

- **`renderHook`** menguji custom hook seperti `useBookingFilter` tanpa merakit UI besar terlebih dahulu.
- **MSW 3 (`setupServer`)** mencegat request `fetch` pada level jaringan dengan `server.listen({ onUnhandledFrame: 'error' })`, dan `server.use(..., { once: true })` menyuntikkan error `500` sekali untuk menguji tombol **Coba lagi** secara nyata.

### 3. Audit Aksesibilitas Otomatis (`axe-core`)

Memanggil `axe.run(container)` di lingkungan `jsdom` langsung mendeteksi input tanpa `<label>`, tombol tanpa nama aksesibel, atau hierarki heading yang rusak pada komponen yang baru di-render.

### Legacy Bridge Note

Pada codebase React 2016–2020, pengujian umum memakai **Jest + Enzyme** (`shallow()`):

```tsx
// Pseudo-code, tidak untuk dijalankan
const wrapper = shallow(<QueuePanel />);
expect(wrapper.find('.queue-row').length).toBe(2);
```

Migrasi ke **Vitest 5 + React Testing Library** menghilangkan ketergantungan pada internal instance komponen serta menguji perilaku DOM penuh sebagaimana dialami pengguna.

---

## Praktik

Proyek pendamping di [`kode/`](kode/README.md) (`antrerapi-m15-testing-pyramid`) menggabungkan unit test tarif, `renderHook`, integrasi TanStack Query + MSW 3, dan audit `axe-core`.

### Langkah 1 · Domain Murni & Custom Hook

```typescript
// File: src/domain/pricing.ts
export function calculateServiceTotal(
  baseRupiah: number,
  addonsRupiah: readonly number[],
  discountPercent = 0,
): number {
  if (!Number.isInteger(baseRupiah) || baseRupiah < 0) {
    throw new Error('Tarif dasar wajib integer IDR >= 0.');
  }
  if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 100) {
    throw new Error('Diskon harus antara 0% sampai 100%.');
  }

  let subtotal = baseRupiah;
  for (const addon of addonsRupiah) {
    if (!Number.isInteger(addon) || addon < 0) {
      throw new Error('Add-on wajib integer IDR >= 0.');
    }
    subtotal += addon;
  }

  const discountAmount = Math.round((subtotal * discountPercent) / 100);
  return Math.max(0, subtotal - discountAmount);
}
```

### Langkah 2 · Custom Hook (`renderHook`), MSW 3 (`server.use`) & `axe-core`

Pada Vitest 5 + React 19, kita memanggil `axe-core` (`axe.run(container)`) secara langsung melalui helper ringan agar tidak bergantung pada matcher pihak ketiga lama seperti `vitest-axe` yang sering tertinggal kompatibilitas peer dependency-nya:

```typescript
// File: test/a11y-helper.ts
import axe from 'axe-core';

export async function runAxeCheck(container: HTMLElement) {
  const results = await axe.run(container, {
    rules: {
      'color-contrast': { enabled: false },
    },
  });
  return results.violations;
}
```

Kemudian di `test/testing-pyramid.test.tsx`, kita menguji custom hook memakai `renderHook` dan menyuntikkan error `500` sekali jalan menggunakan `server.use(..., { once: true })`:

```tsx
// File: test/testing-pyramid.test.tsx
// ...
  it('integrasi error 500: memulihkan daftar saat endpoint /queue awalnya gagal 500', async () => {
    server.use(
      http.get(
        `${API_BASE_URL}/queue`,
        () => HttpResponse.json({ detail: 'Server sedang gangguan (500).' }, { status: 500 }),
        { once: true },
      ),
    );

    const user = userEvent.setup();
    const client = createTestClient();

    render(
      <QueryClientProvider client={client}>
        <QueuePanel />
      </QueryClientProvider>,
    );

    expect((await screen.findByRole('alert')).textContent).toContain('500');
    await user.click(screen.getByRole('button', { name: 'Coba lagi' }));
    expect(await screen.findByText(/Ayu Lestari/)).toBeTruthy();
  });
```

### Menjalankan dan menguji proyek pendamping

```powershell
cd 01-react/bagian-3-production-ready/15-testing-piramida-unit-komponen-dan-integrasi/kode
pnpm install --frozen-lockfile
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (7/7 pemeriksaan Modul 15 React).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Selalu panggil `server.resetHandlers()` di `afterEach` serta `server.listen({ onUnhandledFrame: 'error' })` di `beforeAll` agar override `server.use` dari satu test tidak membocor ke test berikutnya dan tidak ada request liar yang lolos.

- **Prioritaskan `getByRole` & `getByLabelText`:** Hindari `getByTestId` kecuali untuk elemen non-interaktif yang tidak memiliki label teks unik.
- **Gunakan `jsdom` untuk suite `axe-core`:** Jalankan `axe.run(container)` di environment `jsdom` dengan aturan `color-contrast` dinonaktifkan pada unit/integration test (pengecekan kontras warna visual dijalankan di browser nyata pada Modul 16).
- **Bersihkan DOM di `afterEach`:** Selalu jalankan `cleanup()` agar test tetap terisolasi.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Menggunakan `vi.spyOn(globalThis, 'fetch')` dengan payload dummy seadanya melewatkan validasi method HTTP, header `Content-Type`, dan perilaku serialization body nyata.

### 1. Memilih elemen memakai selector class CSS internal

```tsx
// Pseudo-code, tidak untuk dijalankan
expect(container.querySelector('.panel ul li button')).toBeTruthy();
```

**Akibatnya:** Refactor styling Tailwind atau struktur wrapper langsung merusak puluhan test padahal perilaku aplikasi tidak berubah. **Perbaikannya:**

```tsx
// Kode benar: query berbasis peran ARIA dan teks yang dilihat pengguna
expect(screen.getByRole('button', { name: 'Check-in AR-101' })).toBeTruthy();
```

### 2. Lupa memanggil `server.resetHandlers()` antar-test MSW

```typescript
// Pseudo-code, tidak untuk dijalankan
server.use(http.get('.../queue', () => HttpResponse.json({}, { status: 500 })));
// Tanpa server.resetHandlers(), test berikutnya ikut gagal 500!
```

**Akibatnya:** Test menjadi flaky dan urutannya saling bergantung. **Perbaikannya:**

```typescript
// Kode benar: reset handler MSW dan bersihkan DOM setelah setiap test
afterEach(() => {
  server.resetHandlers();
  cleanup();
});
```

---

## Di dunia nyata

Tim engineering produk SaaS berkecepatan tinggi menjaga suite Vitest berjalan di bawah beberapa detik agar developer selalu menjalankannya sebelum commit. Kombinasi unit test domain murni, `renderHook`, integration test RTL + MSW 3, serta pengecekan `axe-core` menangkap mayoritas bug fungsional dan aksesibilitas sebelum butuh browser E2E penuh.

---

## Latihan

Seluruh latihan berada di folder `solusi/latihan-1` sampai `solusi/latihan-4`:

1. **[Dasar]** Bangun dan uji fungsi `calculateDiscountedTotal` (`BR-02`) dengan batas diskon `0%`, `10%`, `100%`, serta penolakan desimal ([solusi/latihan-1/](solusi/latihan-1/README.md)).
   - *Kriteria selesai:* Semua kasus batas dan `expect(...).toThrow()` lulus `pnpm test`.
2. **[Menengah]** Uji custom hook `useQueuePagination` menggunakan `renderHook` untuk batas halaman `1..totalPages` dan `reset` ([solusi/latihan-2/](solusi/latihan-2/README.md)).
   - *Kriteria selesai:* `prevPage()` tidak turun di bawah `1`, `nextPage()` berhenti di `totalPages`, dan `reset()` kembali ke `1`.
3. **[Menengah]** Buat komponen `ErrorRetryPanel` dan uji pemulihan error `500` memakai `server.use(..., { once: true })` di MSW 3 ([solusi/latihan-3/](solusi/latihan-3/README.md)).
   - *Kriteria selesai:* Alert `HTTP 500` muncul lalu hilang tergantikan daftar slot setelah klik **Muat ulang**.
4. **[Tantangan]** Audit komponen `AccessibleBookingForm` vs `BrokenBookingForm` memakai `axe-core` di `jsdom` ([solusi/latihan-4/](solusi/latihan-4/README.md)).
   - *Kriteria selesai:* Form berlabel mencatat `0` pelanggaran sementara form tanpa label menghasilkan pelanggaran `> 0`.

---

## Ringkasan

- Ikuti **Testing Trophy** untuk menyeimbangkan kecepatan unit test dan keyakinan integration test nyata.
- Gunakan **React Testing Library** dengan query aksesibel (`getByRole`, `getByLabelText`) dan **`user-event`**.
- Pakai **MSW 3** (`onUnhandledFrame: 'error'`, `server.use`, `server.resetHandlers()`) untuk menguji happy path maupun skenario `409`/`500` secara deterministik.
- Otomatiskan pengecekan **`axe-core`** sejak lapisan integration test di Vitest (`jsdom`).

---

## Referensi resmi

- [Vitest Documentation](https://vitest.dev/guide/)
- [Testing Library · Queries & User Event](https://testing-library.com/docs/queries/about)
- [Mock Service Worker (MSW) Documentation](https://mswjs.io/docs/)
- [axe-core Rules & API](https://github.com/dequelabs/axe-core)

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M3):

- [ ] Seluruh route inti konsol memiliki suite Vitest + RTL + MSW 3 untuk alur sukses serta error `409`/`422`/`500`.
- [ ] Audit `axe-core` otomatis terintegrasi pada pengujian komponen kritis.

---

← [14 · Otorisasi, XSS/CSRF hardening & UU PDP](../14-otorisasi-xss-csrf-hardening-dan-uu-pdp/README.md) · [Bagian III](../README.md) · [Silabus](../../../SILABUS.md) · [16 · End-to-end testing, visual regression & CI gates](../16-end-to-end-testing-visual-regression-dan-ci-gates/README.md) →
