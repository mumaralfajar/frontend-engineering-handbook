# F13 · Dasar testing web: Vitest & DOM testing

> **Bagian:** 00 · Fondasi bersama · **Level:** Pemula · **Estimasi:** ±4 jam
>
> **Prasyarat:** [F12 · Tooling modern: Node.js, pnpm, bundler, Vite & linter](../F12-tooling-modern-nodejs-pnpm-bundler-vite-dan-linter/README.md)

Kode frontend yang terlihat rapi di layar belum tentu aman ketika di-refactor oleh rekan kerja tiga bulan kemudian. Modul ini memperkenalkan strategi **[Testing Trophy](../../05-lampiran/glosarium.md#testing-trophy)** dan cara menulis test cepat, deterministik, serta tahan perubahan styling menggunakan **[Vitest](../../05-lampiran/glosarium.md#vitest) 5**, **[Happy DOM](../../05-lampiran/glosarium.md#happy-dom)**, dan **[Testing Library](../../05-lampiran/glosarium.md#testing-library)**—mulai dari logika murni Rupiah IDR, pengendalian waktu dengan **[fake timer](../../05-lampiran/glosarium.md#fake-timers)**, pengujian DOM semantik, hingga mocking HTTP boundary `fetch`.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Memilih porsi pengujian paling efektif menggunakan filosofi Testing Trophy (analisis statis, unit test, integration test DOM, dan end-to-end test).
2. Menulis suite unit dan timer deterministik di Vitest 5 memakai `describe`/`it`/`expect`, `vi.spyOn`, `vi.useFakeTimers()`, serta pembersihan siklus hidup (`afterEach`).
3. Menguji interaksi form dan elemen DOM memakai Happy DOM dan `@testing-library/dom` (`getByRole`, `getByLabelText`, `fireEvent`) tanpa bergantung pada nama class CSS internal.
4. Mem-mock batas jaringan HTTP `fetch` secara bersih untuk menguji payload sukses, status error `4xx`/`5xx`, kontrak data rusak, dan pembatalan [AbortController](../../05-lampiran/glosarium.md#abort-controller).

## Konsep

### Masalah yang diselesaikan

Sebagian tim melewatkan automated test karena beranggapan pengujian memperlambat pengiriman fitur, sementara sebagian lain justru menulis ratusan test rapuh yang langsung merah setiap kali seorang desainer mengganti nama class Tailwind CSS atau memindahkan sebuah `<div>`. Akibat kedua ekstrem tersebut sama-sama menyakitkan: pengembang takut merapikan kode lama karena tidak ada jaring pengaman otomatis, atau membuang setengah hari memperbaiki test palsu yang sebenarnya tidak menangkap bug pengguna nyata.

Sumber frustrasi berikutnya datang dari kondisi pengujian yang tidak deterministik (**flaky test**). Suite yang memakai `setTimeout(resolve, 1000)` sungguhan memakan waktu puluhan detik dan sering gagal acak di runner CI yang padat CPU; widget DOM yang lupa membersihkan listener atau menempelkan isi ke `document.body` meninggalkan sampah HTML ke test berikutnya; dan stub fungsi global `fetch` yang tidak dipulihkan di `afterEach` diam-diam merusak test di berkas lain. Seluruh pola pada modul ini menyelesaikan ketidakpastian tersebut secara tuntas.

### Filosofi Testing Trophy di frontend

Tidak semua lapisan pengujian memberi rasio biaya dan keyakinan yang setara. Di ekosistem frontend modern, Kent C. Dodds merumuskan model **Testing Trophy** yang berfokus pada rasa percaya diri paling tinggi per menit eksekusi:

```mermaid
flowchart TB
    E2E["End-to-End Test (Playwright) · Alur bisnis kritis lintas browser"] --> INT["Integration Test (Vitest + Happy DOM + Testing Library) · Porsi terbesar"]
    INT --> UNIT["Unit Test (Vitest) · Kalkulasi murni, parser, validator IDR"]
    UNIT --> STATIC["Static Analysis (TypeScript strict + Biome/ESLint) · Fondasi gratis"]
```

- **Static Analysis (TypeScript strict & Biome/ESLint):** Lapisan dasar berbiaya paling murah. Menangkap kesalahan ketik nama field, argumen terbalik, dan akses `undefined` sebelum satu test pun sempat dijalankan.
- **Unit Test:** Menguji fungsi murni tanpa DOM atau jaringan—misalnya kalkulasi PPN Rupiah, state machine reducer, dan parser DTO. Eksekusinya sangat cepat (microsecond hingga milidetik) dan unggul untuk menguji puluhan batas kondisi tepi (edge case).
- **Integration Test DOM / Komponen:** Porsi terlebar pada trofi frontend. Menguji bagaimana beberapa unit UI bekerja bersama di dalam lingkungan DOM simulasi (**Happy DOM**) sambil mem-mock batas jaringan terluar. Anda berinteraksi persis seperti pengguna sungguhan lewat label dan peran tombol tanpa mengintip detail implementasi internal.
- **End-to-End (E2E) Test (dibahas di fase lanjut dengan Playwright):** Membuka browser Chromium nyata melawan aplikasi utuh untuk menguji skenario berharga seperti login dan checkout lengkap. Karena paling lambat, jumlahnya dijaga tetap fokus pada jalur krusial.

### Menulis unit test dan fake timer deterministik di Vitest 5

**[Vitest](../../05-lampiran/glosarium.md#vitest) 5** berjalan secara native di atas graf modul Vite 8 (memakai Vite `>= 6.4` sebagai peer dependency), mendukung TypeScript, ESM, eksekusi paralel worker terisolasi, serta kompilasi ulang instan saat development (`vitest` mode watch) dan mode eksekusi sekali jalan untuk CI (`vitest run`). Beberapa detail penting pada **Vitest 5**:

- **Reset mock otomatis secara default:** Di Vitest 5, opsi `clearMocks` aktif (`true`) secara default, membersihkan riwayat pemanggilan (`mock.calls`) sebelum setiap test baru dimulai. Meski demikian, penting membedakan tiga tingkat pembersihan Vitest: `clearMocks` sekadar menghapus catatan riwayat `.mock.calls` tanpa menghapus perilaku palsu; `mockReset` (atau method per-test `vi.resetAllMocks()`) turut mengosongkan `mockImplementation` hingga fungsi mengembalikan `undefined`; sedangkan **`restoreMocks: true`** mengembalikan method asli milik objek atau modul ketika Anda memasang `vi.spyOn`. Memadukan `restoreMocks: true` di `vitest.config.ts` beserta cleanup eksplisit `afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); })` menjaga setiap test terisolasi penuh.
- **Fake Timer untuk waktu, debounce, dan `Temporal` API:** Memanggil `vi.useFakeTimers()` menggantikan `setTimeout`, `clearTimeout`, `setInterval`, `Date`, hingga `Temporal` API modern milik browser dan Node.js dengan jam virtual terkendali, sehingga `vi.setSystemTime(...)` pun konsisten memengaruhi `Temporal.Now`. Ketika fungsi debounced menggunakan Promise asinkron di dalam `setTimeout`, selalu gunakan **`await vi.advanceTimersByTimeAsync(ms)`** (bukan varian sinkron) agar event microtask di dalam callback timer ikut dikuras hingga tuntas sebelum `expect(...)` mengevaluasi hasil.

Perhatikan contoh implementasi [debounce](../../05-lampiran/glosarium.md#debounce) pencarian ber-`AbortController` pada `kode/src/debounce-search.ts` dan pengujiannya di `kode/test/debounce-search.test.ts`:

```typescript
// File: src/debounce-search.ts
export interface DebouncedSearchOptions<TResult> {
  readonly delayMs?: number;
  readonly searchFn: (query: string, signal: AbortSignal) => Promise<TResult>;
  readonly onResult: (result: TResult) => void;
  readonly onError?: (err: unknown) => void;
}

export function createDebouncedSearch<TResult>({
  delayMs = 250,
  searchFn,
  onResult,
  onError,
}: DebouncedSearchOptions<TResult>) {
  if (!Number.isFinite(delayMs) || delayMs < 0) {
    throw new RangeError('delayMs wajib angka >= 0.');
  }

  let timerId: ReturnType<typeof setTimeout> | null = null;
  let activeController: AbortController | null = null;
  let disposed = false;

  return {
    trigger(query: string): void {
      if (disposed) return;
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
      if (activeController !== null) {
        activeController.abort(new DOMException('Digantikan query terbaru', 'AbortError'));
        activeController = null;
      }

      const trimmed = query.trim();
      if (trimmed.length === 0) return;

      timerId = setTimeout(async () => {
        timerId = null;
        if (disposed) return;
        const controller = new AbortController();
        activeController = controller;
        try {
          const result = await searchFn(trimmed, controller.signal);
          if (!controller.signal.aborted && !disposed) {
            onResult(result);
          }
        } catch (err) {
          if (controller.signal.aborted || disposed) {
            return;
          }
          onError?.(err);
        } finally {
          if (activeController === controller) {
            activeController = null;
          }
        }
      }, delayMs);
    },
    dispose(): void {
      disposed = true;
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
      if (activeController !== null) {
        activeController.abort(new DOMException('Komponen dibersihkan', 'AbortError'));
        activeController = null;
      }
    },
  };
}
```

### Menguji DOM semantik dengan Happy DOM & Testing Library tanpa bergantung CSS internal

Node.js tidak memiliki global `document` atau `window`. Di Vitest 5, memasang konfigurasi `environment: 'happy-dom'` di `vitest.config.ts` menyediakan implementasi Web API DOM ringan bernama **[Happy DOM](../../05-lampiran/glosarium.md#happy-dom)** yang bekerja jauh lebih cepat saat mengeksekusi ratusan test komponen dibanding overhead penuh JSDOM lama.

Prinsip panduan utama **[Testing Library](../../05-lampiran/glosarium.md#testing-library)** (`@testing-library/dom`) sangat lugas: **makin mirip test Anda dengan cara pengguna nyata berinteraksi dengan aplikasi, makin tinggi keyakinan yang diberikan test tersebut**. Karena itu, urutkan prioritas query elemen dari yang paling berpusat pada aksesibilitas:

1. **`getByRole` / `queryByRole`:** Mencari tombol, alert, dialog, status, atau heading berdasarkan peran [ARIA](../../05-lampiran/glosarium.md#aria) dan nama aksesibelnya (`getByRole(container, 'button', { name: 'Daftar Antrean' })`). Otomatis membuktikan aplikasi ramah screen reader sekaligus tahan pengubahan struktur tag pembungkus CSS.
2. **`getByLabelText`:** Mencari `<input>` atau `<select>` lewat tag `<label for="...">` yang benar-benar terpasang. Jika `<label>` lupa dihubungkan ke `id` kontrolnya, test langsung gagal!
3. **`getByText`:** Memverifikasi pesan status atau teks non-interaktif yang dibaca mata manusia.
4. **Hindari `container.querySelector('.nama-class-css')` atau `data-testid`:** Simpan hanya sebagai jalan terakhir ketika elemen benar-benar tidak punya peran semantik atau teks teridentifikasi.

Selain memilih jenis atribut target, kenali pula tiga awalan perilaku query di Testing Library agar tidak salah menulis assertion:

- **`getBy*` (`getByRole`, `getByLabelText`):** Bersifat sinkron dan langsung **melempar error** apabila elemen tidak ditemukan atau ditemukan lebih dari satu; cocok dipakai ketika elemen wajib sudah tampil di layar setelah aksi sinkron.
- **`queryBy*` (`queryByRole`, `queryByText`):** Bersifat sinkron namun mengembalikan `null` apabila elemen absen; inilah pilihan tepat untuk memastikan modal dialog atau pesan error sudah hilang dari DOM (`expect(queryByRole(root, 'dialog')).toBeNull()`).
- **`findBy*` (`findByRole`, `findByText`):** Bersifat asinkron dan mengembalikan Promise karena otomatis memanggil `getBy*` secara berulang hingga elemen muncul atau melewati batas waktu timeout.

Untuk memicu interaksi dasar pada modul fondasi ini, kita menggunakan **`fireEvent`** (`fireEvent.input`, `fireEvent.change`, `fireEvent.click`) yang menembakkan satu DOM event sintetis secara langsung. Di fase track framework nanti, untuk formulir bertingkat dan pengujian navigasi keyboard penuh, Anda juga akan memadukannya dengan paket `@testing-library/user-event` yang menyimulasikan alur realistis pengguna (focus, keydown, ketikan per karakter, lalu click).

Perhatikan widget antrean aksesibel pada `kode/src/booking-widget.ts` beserta test DOM-nya pada `kode/test/booking-widget.test.ts`:

```typescript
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
```

### Menguji kode asinkron dan HTTP boundary dengan fetch mock yang bersih

Unit dan integration test komponen tidak boleh menembak server internet nyata! Selain membuat suite gagal saat offline atau kena rate limit, server sungguhan sulit memicu skenario jarang seperti `503 Service Unavailable`, JSON korup, atau [race condition](../../05-lampiran/glosarium.md#race-condition) antar-respons lambat secara konsisten.

Untuk menguji batas HTTP, tersedia dua teknik bersih sebelum melangkah ke [MSW](../../05-lampiran/glosarium.md#msw) pada fase track framework:

1. **Injeksi parameter `fetchImpl = fetch`:** Mengizinkan pemanggilan test menyuntikkan fungsi mock lokal tanpa menyentuh variabel global sama sekali—paling bersih untuk utilitas klien terisolasi dan aman dijalankan paralel tanpa efek samping antar-berkas.
2. **`vi.stubGlobal('fetch', mockFn)` + `vi.unstubAllGlobals()`:** Berguna saat kode UI memanggil `fetch()` global secara langsung, dengan syarat mutlak memanggil `vi.unstubAllGlobals()` di `afterEach` supaya fungsi asli pulih seketika bagi test suite lainnya.

Saat membangun respons simulasi untuk kedua pendekatan tersebut, selalu manfaatkan kelas Web API standar **`new Response(body, { status, headers })`** daripada menyusun objek tiruan setengah matang seperti `{ ok: true, json: async () => ... }`. Mengapa demikian? Kelas `Response` asli otomatis menyediakan perilaku header case-insensitive, stream konsumsi satu kali, dan properti `res.ok` yang realistis. Selain itu, berikan anotasi tipe eksplisit **`vi.fn<typeof fetch>(...)`** di TypeScript strict 7.0 supaya compiler mengetik parameter `.mock.calls[0]?.[0]` sebagai URL/RequestInfo secara akurat, bukan tuple kosong. Pastikan pula setiap modul pemanggil API memiliki minimal tiga skenario test: respons sukses `200`, kegagalan status HTTP (`404`/`503`) yang melempar error terstruktur, dan respons status `200` dengan payload JSON yang melanggar skema kontrak. Saat menguji pembatalan `AbortSignal`, teruskan sinyal ke fungsi `fetchImpl` mock agar test memverifikasi bahwa pembatalan di komponen UI benar-benar meneruskan status `signal.aborted === true` sampai ke lapisan jaringan, bukan sekadar membuang hasilnya di UI. Perhatikan implementasi klien katalog ber-`AbortSignal` pada `kode/src/catalog-client.ts`:

```typescript
// File: src/catalog-client.ts
export interface CatalogProduct {
  readonly id: string;
  readonly name: string;
  readonly priceIdr: number;
}

export class HttpStatusError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'HttpStatusError';
    this.status = status;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCatalogProduct(item: unknown): item is CatalogProduct {
  if (!isRecord(item)) return false;
  return (
    typeof item.id === 'string' &&
    item.id.trim().length > 0 &&
    typeof item.name === 'string' &&
    item.name.trim().length > 0 &&
    typeof item.priceIdr === 'number' &&
    Number.isSafeInteger(item.priceIdr) &&
    item.priceIdr >= 0
  );
}

export async function fetchCatalog(
  query: string,
  {
    signal,
    fetchImpl = fetch,
  }: { readonly signal?: AbortSignal; readonly fetchImpl?: typeof fetch } = {},
): Promise<readonly CatalogProduct[]> {
  const url = `https://api.nusamarket.test/products?q=${encodeURIComponent(query.trim())}`;
  const res = await fetchImpl(url, signal !== undefined ? { signal } : {});
  if (!res.ok) {
    throw new HttpStatusError(res.status, `Gagal memuat katalog: HTTP ${res.status}`);
  }

  const parsed: unknown = await res.json();
  if (!Array.isArray(parsed) || !parsed.every(isCatalogProduct)) {
    throw new TypeError('Kontrak respons katalog tidak valid.');
  }
  return parsed;
}
```

## Praktik

Pada direktori `kode/` modul F13 terdapat empat modul TypeScript terpisah yang meliputi unit murni (`pricing.ts`), debouncer berbasis timer + abort (`debounce-search.ts`), widget DOM aksesibel (`booking-widget.ts`), serta klien HTTP `fetch` (`catalog-client.ts`) yang seluruhnya diuji melalui **Vitest 5** di lingkungan **Happy DOM**.

### Langkah 1 · Amati konfigurasi Vitest 5 dan pengujian DOM + fake timer

Konfigurasi pada `kode/vitest.config.ts` mengaktifkan lingkungan browser simulasi Happy DOM dan pemulihan spy otomatis:

```typescript
// File: vitest.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'happy-dom',
    restoreMocks: true,
  },
});
```

Lalu amati bagaimana `kode/test/booking-widget.test.ts` mendorong interaksi formulir semantik dan membersihkan kontainer DOM pada `afterEach`:

```typescript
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
```

### Langkah 2 · Jalankan typecheck dan suite Vitest 5 pada folder `kode/`

```powershell
Set-Location .\00-fondasi\F13-dasar-testing-web-vitest-dan-dom-testing\kode
pnpm install
pnpm run typecheck
pnpm test
```

Untuk mode interaktif saat mengembangkan fitur baru atau me-refactor logika harga di `kode/src/pricing.ts`, jalankan mode watch lewat `pnpm run test:watch` dan tekan tombol `q` untuk keluar.

### Langkah 3 · Jalankan verifikasi menyeluruh modul F13

```powershell
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan: keempat berkas suite di `kode/` maupun `solusi/latihan-1..4` lulus cepat di Vitest 5 beserta `tsc --noEmit` hingga tercetak:

```text
SEMUA LULUS (6/6 pemeriksaan Modul F13).
```

## Konvensi & best practice production

- **Uji perilaku yang terlihat pengguna, jangan menguji detail implementasi privat:** Jangan memeriksa nama class CSS internal, jumlah render internal, atau urutan pemanggilan helper privat bila perilaku output UI tetap sama; berfokuslah pada perubahan teks aksesibel, atribut `aria-*`, disabled state, serta payload yang dikirim ke boundary API.
- **Jangan pernah menyisakan fake timer atau global mock melampaui satu test:** Selalu taruh `vi.useRealTimers()`, `vi.unstubAllGlobals()`, dan penghapusan kontainer DOM di dalam blok `afterEach`.
- **Hindari over-mocking terhadap logika bisnis lokal:** Mock hanya batas sistem eksternal (`fetch`, jam sistem/timer, browser storage, gateway pembayaran); biarkan fungsi kalkulasi murni (`kode/src/pricing.ts` dengan `calculateInvoiceSummary`) berjalan asli di dalam integration test supaya interaksi antar-modul lokal tetap teruji nyata.
- **Beri batas waktu timeout eksplisit dan pastikan setiap test bisa berjalan dalam urutan acak:** Sebuah file test harus tetap hijau baik dijalankan sendirian (`vitest run test/pricing.test.ts`) maupun bersamaan secara paralel dalam urutan acak.
- **Gunakan `waitFor` hanya untuk kondisi asinkron yang benar-benar terjadi, jangan membungkus aksi klik:** `waitFor` melakukan polling berulang hingga assertion terpenuhi; menaruh side effect mutasi atau `fireEvent` di dalam callback `waitFor` akan melepaskan klik berkali-kali!

> [!IMPORTANT]
> **Di production:** `vi.mock()` dan mock objek manual yang terlalu permisif kerap menciptakan test berstatus hijau palsu—test Anda meloloskan fungsi yang mengembalikan `{ price: 100 }` padahal API backend sebenarnya sudah berganti menjadi `{ priceIdr: 100000 }`. Selalu pasang type signature ketat (`vi.fn<typeof fetch>()`) pada mock dan validasikan payload mock menggunakan parser runtime yang sama persis dengan kode production.

## Kesalahan umum (anti-pattern)

### 1. Memakai selector CSS rapuh, tidur nyata (`setTimeout`), dan lupa reset timer/DOM di `afterEach`

Menulis test terikat struktur CSS internal dan mengandalkan tunggu waktu riil membuat suite lambat sekaligus rapuh:

```typescript
// File: test/booking-widget.test.ts (salah)
// Pseudo-code, tidak untuk dijalankan
it('test rapuh bergantung class CSS dan tidak membersihkan DOM', async () => {
  vi.useFakeTimers();
  document.body.innerHTML = '<div class="box"></div>';
  // Jika test ini gagal di baris tengah, fake timer dan div.box tetap mencemari test sesudahnya!
  const btn = document.querySelector('.box > form > button.btn-primary');
  expect(btn?.textContent).toBe('Daftar Antrean');
});
```

Akibatnya: setiap kali developer mengganti nama class CSS atau susunan tag `<div>` pembungkus, test gagal padahal tombol bagi pengguna tetap berfungsi normal; dan ketika fake timer bocor tanpa `vi.useRealTimers()` di `afterEach`, test asinkron pada file lain membeku melewati batas timeout.

Perbaikannya: taruh seluruh pembersihan di `afterEach`, gunakan `vi.advanceTimersByTimeAsync` untuk timer asinkron, dan query elemen lewat `getByRole` / `getByLabelText`:

```typescript
// File: test/debounce-search.test.ts (benar)
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDebouncedSearch } from '../src/debounce-search.ts';

describe('createDebouncedSearch (Vitest fake timers + AbortController)', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('menahan request selama jeda debounce dan hanya mengeksekusi query terakhir', async () => {
    vi.useFakeTimers();

    const searchFn = vi.fn(async (query: string) => [`hasil:${query}`]);
    const onResult = vi.fn();
    const debouncer = createDebouncedSearch({ delayMs: 300, searchFn, onResult });

    debouncer.trigger('ko');
    await vi.advanceTimersByTimeAsync(200);
    expect(searchFn).not.toHaveBeenCalled();

    debouncer.trigger('kopi gayo');
    await vi.advanceTimersByTimeAsync(299);
    expect(searchFn).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(searchFn).toHaveBeenCalledTimes(1);
    expect(searchFn.mock.calls[0]?.[0]).toBe('kopi gayo');
    expect(onResult).toHaveBeenCalledWith(['hasil:kopi gayo']);

    debouncer.dispose();
  });

  it('membatalkan AbortSignal permintaan in-flight ketika input baru diketik atau dispose() dipanggil', async () => {
    vi.useFakeTimers();

    const capturedSignals: AbortSignal[] = [];
    const searchFn = vi.fn(
      (_query: string, signal: AbortSignal) =>
        new Promise<string[]>((_resolve, reject) => {
          capturedSignals.push(signal);
          signal.addEventListener('abort', () => {
            reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
          });
        }),
    );

    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const onError = vi.fn();
    const debouncer = createDebouncedSearch({
      delayMs: 100,
      searchFn,
      onResult: vi.fn(),
      onError,
    });

    debouncer.trigger('lama');
    await vi.advanceTimersByTimeAsync(100);
    expect(capturedSignals[0]?.aborted).toBe(false);

    debouncer.trigger('baru');
    expect(capturedSignals[0]?.aborted).toBe(true);
    expect(onError).not.toHaveBeenCalled();
    expect(consoleSpy).not.toHaveBeenCalled();

    debouncer.dispose();
  });
});
```

> [!WARNING]
> **Jebakan:** memanggil versi sinkron `vi.advanceTimersByTime(300)` ketika callback di dalam `setTimeout` menjalankan fungsi `async` + `await searchFn(...)` bisa membuat `expect(onResult).toHaveBeenCalled()` di baris berikutnya **gagal** karena microtask dari `await` belum sempat dikuras! Gunakan selalu **`await vi.advanceTimersByTimeAsync(ms)`** untuk timer yang memicu Promise.

### 2. Memakai `fetch` jaringan sungguhan di unit/integration test & menaruh `fireEvent` di dalam `waitFor`

Mengandalkan koneksi internet nyata atau mengulang klik di dalam loop polling `waitFor` menciptakan kegagalan misterius di CI:

```typescript
// File: test/catalog-client.test.ts (salah)
// Pseudo-code, tidak untuk dijalankan
it('memukul API publik langsung di unit test', async () => {
  // Jika Wi-Fi CI dibatasi atau server staging down, seluruh PR ikut merah!
  const items = await fetchCatalog('kopi');
  expect(items.length).toBeGreaterThan(0);
});
```

Akibatnya: seluruh PR diblokir oleh gangguan server eksternal yang tidak berkaitan dengan kode frontend Anda, sementara error langka seperti `503` maupun JSON korup nyaris mustahil disimulasikan secara konsisten.

Perbaikannya: bungkus batas `fetch` menggunakan stub terisolasi (`vi.stubGlobal` + `vi.unstubAllGlobals()` atau parameter `fetchImpl`) agar setiap cabang sukses, error status `503`, dan JSON korup deterministik 100%:

```typescript
// File: test/catalog-client.test.ts (benar)
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HttpStatusError, fetchCatalog } from '../src/catalog-client.ts';

describe('fetchCatalog (HTTP fetch boundary mocking)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('mengirim URL query ter-encode dan mem-parse array produk valid dari stub global fetch', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(JSON.stringify([{ id: 'P1', name: 'Kopi Aceh', priceIdr: 80_000 }]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const items = await fetchCatalog(' kopi aceh ');
    expect(items).toEqual([{ id: 'P1', name: 'Kopi Aceh', priceIdr: 80_000 }]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'https://api.nusamarket.test/products?q=kopi%20aceh',
    );
  });

  it('melempar HttpStatusError pada respons 503 dan menolak payload JSON korup atau float IDR', async () => {
    const fetch503: typeof fetch = async () => new Response('Unavailable', { status: 503 });
    await expect(fetchCatalog('kopi', { fetchImpl: fetch503 })).rejects.toThrow(HttpStatusError);

    const fetchMalformed: typeof fetch = async () =>
      new Response(JSON.stringify([{ wrong: true }]), { status: 200 });
    await expect(fetchCatalog('kopi', { fetchImpl: fetchMalformed })).rejects.toThrow(TypeError);

    const fetchFloatIdr: typeof fetch = async () =>
      new Response(JSON.stringify([{ id: 'P2', name: 'Gula', priceIdr: 99.5 }]), { status: 200 });
    await expect(fetchCatalog('gula', { fetchImpl: fetchFloatIdr })).rejects.toThrow(TypeError);
  });

  it('meneruskan AbortSignal ke fetchImpl dan menghentikan request yang sudah dibatalkan', async () => {
    const controller = new AbortController();
    let receivedSignal: AbortSignal | undefined;

    const fetchSpy = vi.fn<typeof fetch>(async (_input, init) => {
      receivedSignal = init?.signal ?? undefined;
      if (init?.signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }
      return new Response(JSON.stringify([]), { status: 200 });
    });

    controller.abort(new DOMException('Batal oleh user', 'AbortError'));
    await expect(
      fetchCatalog('teh', { signal: controller.signal, fetchImpl: fetchSpy }),
    ).rejects.toThrow();
    expect(receivedSignal).toBe(controller.signal);
    expect(receivedSignal?.aborted).toBe(true);
  });
});
```

## Di dunia nyata

- **Konsol booking SaaS (AntreRapi):** Tim klinik menguji seluruh formulir check-in pasien dan slot antrean memakai Testing Library berbasis `getByRole` + `getByLabelText`; saat desain layout dirombak menggunakan subgrid CSS, seluruh puluhan integration test tetap hijau karena kontrak label serta aksesibilitasnya tidak pecah.
- **Platform e-commerce publik (NusaMarket):** Kotak pencarian katalog yang terhubung debouncer 300ms diuji deterministik memakai `vi.useFakeTimers()` dan mock `fetch` bertipe `vi.fn<typeof fetch>()`, memastikan hasil pencarian lama tidak pernah menimpa ketikan terbaru pelanggan.
- **Portal perbankan internal (FinCore):** Mesin hitung biaya admin, cicilan tenor, serta batas persetujuan Rupiah IDR diuji menggunakan unit test cepat murni tanpa DOM sehingga ratusan assertion edge case tuntas dalam kurang dari satu detik sebelum commit dikirim.

## Latihan

Setiap latihan di bawah dilengkapi implementasi referensi dan automated test Vitest 5 pada `solusi/latihan-1` hingga `solusi/latihan-4`. Kerjakan secara mandiri sebelum memeriksa referensi jawaban.

1. **[Dasar] Unit Test Kalkulator Angsuran Integer IDR (`solusi/latihan-1`)**: tulis fungsi `buildInstallmentPlan(principalIdr, months)` dan suite Vitest yang memverifikasi sisa pembagian ditempatkan pada angsuran bulan terakhir sehingga total bayar persis sama dengan pokok tanpa pecahan float.
   - *Kriteria selesai:* `tsc --noEmit` dan `vitest run` di `solusi/latihan-1` membuktikan total angsuran `1_000_000 / 3` berjumlah genap `1_000_000` dan menolak input float atau tenor di luar `1..36`.
2. **[Menengah] Pengujian Cooldown Timer dengan `vi.useFakeTimers()` & `vi.spyOn()` (`solusi/latihan-2`)**: implementasikan `createCooldownController` serta test deterministik yang memajukan simulasi `setInterval` tanpa menunggu detik nyata dan memulihkan timer asli pada `afterEach`.
   - *Kriteria selesai:* suite `solusi/latihan-2` selesai instan di bawah satu detik, memverifikasi urutan hitungan `[3, 2, 1, 0]` melalui spy, dan mengizinkan pemicu ulang sesudah waktu habis.
3. **[Menengah] Integration Test Filter Daftar & Dialog Konfirmasi DOM (`solusi/latihan-3`)**: bangun komponen `mountInventoryFilter` dan uji lewat `@testing-library/dom` (`getByLabelText`, `getByRole`, `queryByRole`, `getAllByRole`, `fireEvent`) pada lingkungan Happy DOM tanpa satu pun selector class CSS.
   - *Kriteria selesai:* test `solusi/latihan-3` berhasil menyaring item via kotak pencarian berlabel, membuka dialog `Konfirmasi Hapus`, lalu mengonfirmasi item benar-benar terhapus dari daftar DOM.
4. **[Tantangan] Integration Test Widget Pencarian Asinkron + `fetch` Mock + Race Condition (`solusi/latihan-4`)**: rancang `mountAsyncSearchWidget` beserta pengujian Vitest untuk menguji pemulihan error `HTTP 503` lewat tombol **Coba Lagi** serta pembatalan request lama via `AbortSignal` ketika query baru dikirim sebelum respons pertama tiba.
   - *Kriteria selesai:* `tsc --noEmit` dan `vitest run` di `solusi/latihan-4` membuktikan `seenSignals[0].aborted === true` dan UI akhir menampilkan hasil permintaan kedua.

## Ringkasan

- Gunakan piramida terbalik **Testing Trophy** dengan penekanan terbesar pada **integration test DOM semantik** yang mencerminkan interaksi nyata pengguna, ditopang static analysis (`tsc` + linter) dan unit test logika murni.
- Kendalikan timer serta `Date`/`Temporal` secara instan lewat `vi.useFakeTimers()` dan `await vi.advanceTimersByTimeAsync()`, lalu selalu pulihkan dengan `vi.useRealTimers()` serta `vi.unstubAllGlobals()` di `afterEach`.
- Pilih query **Testing Library** berbasis peran ARIA (`getByRole`) dan label (`getByLabelText`) pada lingkungan **Happy DOM** agar suite tahan terhadap refactor CSS sekaligus memastikan aksesibilitas UI.
- Isolasi batas jaringan dengan `fetch` mock atau injeksi `fetchImpl` bertipe ketat untuk menguji jalur sukses, error status `5xx`/`4xx`, JSON korup, dan pembatalan race condition lewat `AbortController`.

## Referensi resmi

- [Vitest Official Documentation · Mocking, Fake Timers & Configuration](https://vitest.dev/guide/)
- [Testing Library · Queries Priority & Guiding Principles](https://testing-library.com/docs/queries/about#priority)
- [Testing Library DOM (`@testing-library/dom`)](https://testing-library.com/docs/dom-testing-library/intro/)
- [Happy DOM · Documentation & GitHub Repository](https://github.com/capricorn86/happy-dom)

---

← [F12 · Tooling modern: Node.js, pnpm, bundler, Vite & linter](../F12-tooling-modern-nodejs-pnpm-bundler-vite-dan-linter/README.md) · [Fondasi](../README.md) · [Silabus](../../SILABUS.md) · [F14 · Kontrak API web: REST, RFC 9457, OpenAPI & CORS](../F14-kontrak-api-web-rest-rfc-9457-openapi-dan-cors/README.md) →
