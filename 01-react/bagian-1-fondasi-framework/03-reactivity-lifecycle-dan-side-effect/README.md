# Modul 03 · Reactivity, lifecycle & side effect

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian I:** Fondasi framework · **Level:** Pemula · **Estimasi:** ±5 jam
>
> **Prasyarat:** [02 · Komponen, komposisi & control flow](../02-komponen-komposisi-dan-control-flow/README.md)

Setelah memahami komponen murni dan komposisi, langkah berikutnya adalah menghidupkan state lokal dan menyinkronkan UI dengan dunia luar seperti timer, observer DOM, dan event jaringan browser. Di sinilah banyak codebase React mulai kusut: `useEffect` dipasang untuk menyalin total harga dari array keranjang, timer `setInterval` bocor menggandakan detak di dalam `<StrictMode>`, atau pemanggilan `setCount(count + 1)` beruntun kehilangan pembaruan karena masih menangkap nilai snapshot lama. Modul ini membedah model reaktivitas `useState` & batching updater, memisahkan derived state murni dari efek samping sejati, mempraktikkan `useEffect` cleanup, `useLayoutEffect`, fitur baru **React 19 `ref` callback cleanup function**, serta `useSyncExternalStore`.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Menjelaskan model snapshot `useState`, automatic batching update, dan kapan wajib memakai functional updater `prev => ...` untuk mencegah kehilangan pembaruan.
2. Membedakan render murni, Commit Phase, dan side effect sehingga mampu menghindari `useEffect` yang tidak perlu melalui perhitungan **derived state** langsung saat render.
3. Mengimplementasikan fungsi cleanup yang deterministik di `useEffect`, memahami fungsi `useLayoutEffect` untuk pengukuran DOM sebelum browser melukis layar, serta memanfaatkan `ref` callback cleanup function di React 19.
4. Menyambungkan store eksternal browser (`navigator.onLine`, `matchMedia`) secara aman terhadap concurrent rendering melalui `useSyncExternalStore`, sekaligus memahami padanan lifecycle class `componentDidMount`/`Update`/`Unmount` di codebase lama.

## Konsep

### Masalah yang diselesaikan

Di konsol resepsionis **AntreRapi**, sering muncul tiga kasus yang tampak sederhana namun mudah memicu bug bila salah menempatkan logika:

1. Pengguna menyaring daftar layanan lalu ingin melihat jumlah item cocok dan total tarif dasar IDR di bagian ringkasan. Bila developer menaruh `useEffect` yang memanggil `setTotal(...)` setiap kali daftar berubah, React terpaksa melakukan **dua kali render** setiap pengetikan tombol—pertama me-render nilai total lama yang salah, baru me-render ulang angka yang benar sesudah commit.
2. Operator mengklik tombol darurat yang memanggil penambahan slot sebanyak tiga kali di satu event handler; kode naif `setExtraSlots(extraSlots + 1)` tiga kali beruntun justru hanya menambah `1`, bukan `3`.
3. Halaman menyalakan timer interval atau `ResizeObserver` tanpa mengembalikan fungsi cleanup, sehingga setiap perpindahan tab atau pemanggilan ganda `<StrictMode>` meninggalkan interval hantu yang membocorkan memori dan memperlambat browser.

### `useState`, automatic batching, & functional updater

Setiap kali fungsi komponen dijalankan, `useState` memberi **snapshot tetap** bagi render tersebut—artinya memanggil `setExtraSlots(extraSlots + 1)` tidak mengubah variabel `extraSlots` di tengah eksekusi fungsi yang sedang berjalan. Selain itu, sejak React 18 dan React 19, seluruh pembaruan state di dalam event handler, `Promise`, maupun `setTimeout` dikumpulkan dalam satu gelombang **automatic batching** sehingga UI hanya di-render satu kali setelah fungsi selesai.

Apabila pembaruan berikutnya bergantung langsung pada nilai state terkini (bukan nilai tetap), Anda wajib mengoper **updater function** (`setExtraSlots((prev) => prev + 1)`). React memasukkan fungsi tersebut ke dalam antrean pembaruan dan selalu menyuplai hasil perhitungan terbaru sebagai parameter `prev`. Selain memakai updater function, perlu diingat bahwa untuk nilai awal mahal (misalnya membaca `localStorage` atau mem-parse daftar besar satu kali saja saat komponen pertama kali dipasang), `useState` menerima **lazy initializer** berbentuk fungsi `useState(() => readInitialConfig())` agar komputasi tersebut tidak dijalankan ulang setiap kali komponen di-render ulang.

### Membedakan render, Commit Phase, & side effect: kapan TIDAK membutuhkan `useEffect`

Pertanyaan emas sebelum menulis `useEffect` ialah: **"Apakah logika ini sedang menyinkronkan komponen dengan sistem di luar kendali React (timer, browser API, jaringan, observer DOM)?"** Jika jawabannya **tidak**, hampir pasti Anda **tidak membutuhkan `useEffect`!** Sebagai contoh nyata, apabila Anda ingin mengirim event analitik atau menyimpan log mutasi begitu pengguna menekan tombol **Tambah Booking**, letakkan pemanggilan tersebut langsung di dalam handler `onClick` / `onSubmit` karena aksi tersebut dipicu oleh interaksi spesifik, bukan oleh tampilnya komponen ke layar. Memindahkan logika aksi tombol ke `useEffect` hanya akan membuatnya ikut berjalan tidak terduga saat halaman di-refresh atau saat `<StrictMode>` menguji siklus mount ganda.

| Kasus di komponen | Perlu `useEffect`? | Cara tepat di React 19 |
|---|---|---|
| Menghitung total harga atau menyaring daftar dari `props`/`state` | **Tidak** | Hitung langsung saat render (**derived state** murni) |
| Menangani klik tombol kirim form atau tambah slot | **Tidak** | Jalankan langsung di dalam event handler (`onClick`/`onSubmit`) |
| Me-reset sebagian state saat ID item/prop berganti | **Tidak** | Taruh prop `key={itemId}` pada komponen agar React membuat ulang state bersih |
| Menjalankan `setInterval`, `AbortController` fetch, atau `window.addEventListener` | **Ya** | Pasang di `useEffect` dan kembalikan fungsi cleanup yang membatalkan/membersihkan resource |

Amati bagaimana `kode/src/components/booking-filter-panel.tsx` menggabungkan derived state murni (tanpa `useEffect`) dengan functional updater batching tiga kali berurutan:

```tsx
// File: src/components/booking-filter-panel.tsx
import { useState } from 'react';

export interface ServiceOption {
  readonly id: string;
  readonly name: string;
  readonly priceIdr: number;
}

export interface BookingFilterPanelProps {
  readonly services: readonly ServiceOption[];
}

export function BookingFilterPanel({ services }: BookingFilterPanelProps) {
  const [query, setQuery] = useState('');
  const [extraSlots, setExtraSlots] = useState(0);

  // Derived state murni: dihitung langsung saat render tanpa useEffect redundant
  const normalized = query.trim().toLowerCase();
  const filtered = services.filter((svc) =>
    normalized.length === 0 || svc.name.toLowerCase().includes(normalized),
  );
  const totalTariffIdr = filtered.reduce((sum, svc) => sum + svc.priceIdr, 0);

  const formattedTotal = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(totalTariffIdr);

  const handleAddThreeSlots = () => {
    // Functional updater menjamin ketiga update berurutan tidak menimpa snapshot lama
    setExtraSlots((prev) => prev + 1);
    setExtraSlots((prev) => prev + 1);
    setExtraSlots((prev) => prev + 1);
  };

  return (
    <section className="card" aria-label="Filter Layanan & Slot Tambahan">
      <div>
        <label htmlFor="filter-service">Saring layanan</label>
        <input
          id="filter-service"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.currentTarget.value)}
        />
      </div>
      <p data-testid="derived-summary">
        {filtered.length} layanan cocok · Total tarif dasar: {formattedTotal}
      </p>
      <div>
        <span data-testid="extra-slots">Slot tambahan: {extraSlots}</span>{' '}
        <button type="button" onClick={handleAddThreeSlots}>
          Tambah 3 Slot Darurat
        </button>
      </div>
    </section>
  );
}
```

### Siklus `useEffect` cleanup, `useLayoutEffect`, React 19 `ref` cleanup & `useSyncExternalStore`

Berikut urutan waktu eksekusi Hook terhadap proses pengecatan layar browser:

```mermaid
flowchart LR
    REN["Render Phase: Hitung JSX + Derived State"] --> COM["Commit Phase: Terapkan ke DOM Nyata"]
    COM --> LAY["useLayoutEffect + Ref Attach (Sebelum Browser Paint)"]
    LAY --> PAINT["Browser Paint Layar ke Pengguna"]
    PAINT --> EFF["useEffect (Asinkron Setelah Paint)"]
    EFF -->|Unmount / Deps Berubah| CLN["Jalankan Cleanup Ref & Cleanup Effect"]
```

Setiap mekanisme memiliki tugas presisi masing-masing:

- **`useEffect` & cleanup:** Berjalan asinkron sesudah browser selesai melukis layar sehingga tidak menunda tampilan awal. React membandingkan setiap elemen di dependency array memakai **`Object.is`**: apabila Anda menaruh objek literal `{ page: 1 }` atau fungsi baru yang diciptakan langsung di dalam render sebagai dependency, `Object.is` selalu menganggapnya berubah dan menjalankan ulang effect di setiap render! Selalu kembalikan fungsi cleanup (`() => window.clearInterval(id)` atau `() => controller.abort()`). Pada `<StrictMode>`, React sengaja menjalankan pasang → cleanup → pasang ulang satu kali di mode development untuk membuktikan logika cleanup Anda bebas kebocoran.
- **`useLayoutEffect`:** Berjalan sinkron tepat setelah mutasi DOM tetapi **sebelum browser melukis piksel ke layar**. Gunakan hanya saat perlu mengukur dimensi DOM (`getBoundingClientRect()`) guna menggeser posisi tooltip/popover agar tidak berkedip; jangan melakukan fetch API maupun komputasi berat di dalamnya karena langsung memblokir visual frame browser.
- **`useRef` untuk nilai mutable non-visual & React 19 `ref` callback cleanup function:** Selain memegang node DOM, `useRef` cocok menyimpan nilai mutable antar-render yang **tidak memicu re-render** saat berubah (misalnya menyimpan ID timer manual atau instance `AbortController`). Di sisi lain, untuk elemen DOM, fitur baru React 19 memungkinkan callback `ref` mengembalikan fungsi pembersih (`return () => observer.disconnect()`) persis seperti `useEffect`! Saat elemen DOM dilepas atau callback `ref` berubah, React otomatis memanggil cleanup tersebut (dan tidak lagi memanggil `ref(null)` jika fungsi cleanup dikembalikan). Bungkus callback `ref` dengan `useCallback` apabila di dalamnya memicu pembaruan state agar cleanup tidak terpanggil berulang pada setiap render.

Perhatikan penerapan `useEffect` cleanup bersama React 19 `ref` callback cleanup di `kode/src/components/live-queue-timer.tsx`:

```tsx
// File: src/components/live-queue-timer.tsx
import { useCallback, useEffect, useRef, useState } from 'react';

export interface LiveQueueTimerProps {
  readonly intervalMs?: number | undefined;
  readonly onRefCleanup?: (() => void) | undefined;
}

export function LiveQueueTimer({ intervalMs = 1000, onRefCleanup }: LiveQueueTimerProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [attachedTag, setAttachedTag] = useState<string>('belum terpasang');
  const onCleanupRef = useRef(onRefCleanup);

  useEffect(() => {
    onCleanupRef.current = onRefCleanup;
  }, [onRefCleanup]);

  useEffect(() => {
    const timerId = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, intervalMs);

    return () => {
      window.clearInterval(timerId);
    };
  }, [intervalMs]);

  const measureBannerRef = useCallback((node: HTMLDivElement | null) => {
    if (node === null) return;
    setAttachedTag(node.tagName.toLowerCase());
    // React 19 ref callback cleanup function otomatis dipanggil saat unmount
    return () => {
      onCleanupRef.current?.();
    };
  }, []);

  return (
    <div className="card" ref={measureBannerRef} data-testid="live-timer-card">
      <p data-testid="elapsed-seconds">Waktu aktif antrean: {elapsedSeconds} detik</p>
      <p data-testid="ref-tag">Elemen ref aktif: {attachedTag}</p>
    </div>
  );
}
```

Sedangkan untuk berlangganan sumber data eksternal browser seperti status jaringan (`window.navigator.onLine`), hindari menyalin event listener secara manual ke `useState` + `useEffect`. Gunakan **`useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)`** yang menjamin pembacaan konsisten tanpa visual tearing saat concurrent rendering aktif, seperti pada `kode/src/stores/network-store.ts`:

```typescript
// File: src/stores/network-store.ts
import { useSyncExternalStore } from 'react';

function subscribeOnlineStatus(callback: () => void): () => void {
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function getOnlineSnapshot(): boolean {
  return window.navigator.onLine;
}

function getServerOnlineSnapshot(): boolean {
  return true;
}

export function useNetworkOnlineStatus(): boolean {
  return useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getServerOnlineSnapshot,
  );
}
```

### Legacy Bridge Note

Di codebase React lama berbasis Class Component, Anda akan menjumpai tiga method lifecycle terpisah yang sering membelah satu fitur ke beberapa tempat berjauhan:

| Method Class Component | Padanan mental model modern | Catatan migrasi |
|---|---|---|
| `componentDidMount` + `componentWillUnmount` | Satu blok `useEffect(() => { ... return () => cleanup(); }, [])` | Logika setup dan cleanup hidup bersebelahan dalam satu hook |
| `componentDidUpdate(prevProps)` untuk hitung ulang turunan | **Derived state** langsung di render (atau `key` untuk reset state) | Sebagian besar kondisi `prevProps.id !== this.props.id` tidak butuh `useEffect` sama sekali |
| `useEffect` tanpa array dependensi / membohongi dependency array linter | Lengkapi dependency array jujur + pisahkan logika non-reaktif | Jangan menonaktifkan aturan `exhaustive-deps` dengan komentar `eslint-disable`; itu hampir selalu menyembunyikan **[stale closure](../../../05-lampiran/glosarium.md#stale-closure)** |

## Praktik

Direktori `kode/` modul 03 menunjukkan cara menghindari `useEffect` untuk derived state, cara kerja batching updater tiga kali berturut-turut, pembersihan timer dan React 19 `ref` cleanup saat komponen di-unmount, serta hook `useSyncExternalStore` untuk status jaringan.

### Langkah 1 · Telusuri pemisahan `booking-filter-panel.tsx`, `live-queue-timer.tsx`, dan `network-store.ts`

Buka ketiga berkas di `kode/src/` dan perhatikan bagaimana `src/app.tsx` menyatukan ketiganya sekaligus menyediakan tombol **Sembunyikan Timer** / **Tampilkan Timer** agar Anda bisa mengamati siklus mount → interval → unmount → ref cleanup secara nyata:

```tsx
// File: src/app.tsx
import { useState } from 'react';
import { BookingFilterPanel, type ServiceOption } from './components/booking-filter-panel.tsx';
import { LiveQueueTimer } from './components/live-queue-timer.tsx';
import { useNetworkOnlineStatus } from './stores/network-store.ts';

const SERVICES: readonly ServiceOption[] = [
  { id: 'S-1', name: 'Potong Rambut', priceIdr: 85_000 },
  { id: 'S-2', name: 'Creambath Herbal', priceIdr: 120_000 },
];

export function App({ onTimerRefCleanup }: { readonly onTimerRefCleanup?: (() => void) | undefined }) {
  const isOnline = useNetworkOnlineStatus();
  const [showTimer, setShowTimer] = useState(true);

  return (
    <main className="layout">
      <header className="card">
        <h1>AntreRapi Console · Status & Siklus Reaktif</h1>
        <p data-testid="network-badge">Koneksi: {isOnline ? 'Online' : 'Offline'}</p>
        <button type="button" onClick={() => setShowTimer((prev) => !prev)}>
          {showTimer ? 'Sembunyikan Timer' : 'Tampilkan Timer'}
        </button>
      </header>
      <BookingFilterPanel services={SERVICES} />
      {showTimer ? <LiveQueueTimer onRefCleanup={onTimerRefCleanup} /> : null}
    </main>
  );
}
```

Selain itu, pelajari `kode/test/reactivity.test.tsx` untuk melihat cara menguji timer `useEffect` secara deterministik dalam hitungan milidetik memakai `vi.useFakeTimers()` dan `vi.advanceTimersByTime(3000)`—tanpa pernah memperlambat test dengan menunggu tiga detik sungguhan—serta bagaimana `Object.defineProperty(window.navigator, 'onLine', ...)` dibersihkan di blok `finally`.

### Langkah 2 · Jalankan dev server Vite 8 dan amati perilaku reaktif di browser

```powershell
Set-Location .\01-react\bagian-1-fondasi-framework\03-reactivity-lifecycle-dan-side-effect\kode
pnpm install
pnpm run dev
```

Coba ketik `"Creambath"` di kotak saring, tekan **Tambah 3 Slot Darurat** (angka naik dari `0` menjadi `3` dalam satu klik), tunggu hitungan detik bertambah, lalu klik **Sembunyikan Timer** dan tekan **Tampilkan Timer** lagi untuk melihat waktu mulai ulang bersih dari `0`.

### Langkah 3 · Eksekusi typecheck, build, suite test fake timer Vitest 5, dan `uji.ps1`

```powershell
pnpm run typecheck
pnpm run build
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan: uji fake timer, event offline/online, batching updater, ref cleanup, dan seluruh solusi latihan lulus dengan keluaran akhir:

```text
SEMUA LULUS (7/7 pemeriksaan Modul 03 React).
```

## Konvensi & best practice production

- **Jadikan "Tanpa `useEffect` secara default" sebagai prinsip kerja tim:** Sebelum menambahkan `useEffect`, pastikan terlebih dahulu apakah kebutuhan tersebut bisa diselesaikan dengan menghitung derived value saat render atau langsung di dalam event handler tombol/form.
- **Jangan pernah menyalin `props` ke `useState`:** Menyimpan `useState(props.items)` lalu menyinkronkannya lewat `useEffect` menciptakan dua sumber kebenaran yang rentan tidak sinkron; cukup turunkan langsung dari `props.items` atau pakai `key` untuk reset state.
- **Selalu kembalikan fungsi cleanup untuk setiap resource berjangka hidup:** Timer (`setInterval`/`setTimeout`), `EventSource`, `WebSocket`, `ResizeObserver`, `window.addEventListener`, dan `AbortController` wajib dibersihkan saat unmount maupun ketika dependency effect berubah.
- **Gunakan functional updater setiap kali nilai state baru bergantung pada nilai lama:** Khususnya di dalam callback asinkron, interval, atau batching beberapa pembaruan dalam satu event handler.
- **Jangan jadikan objek atau array yang diciptakan di dalam render sebagai dependency `useEffect`:** Jika terpaksa membutuhkan objek konfigurasi di dalam `useEffect`, deklarasikan nilainya sebagai konstanta di luar komponen atau turunkan nilai primitif (`string`/`number`/`boolean`) ke dalam array dependensi sehingga `Object.is` membandingkan nilai secara stabil dan tidak memicu eksekusi ulang tanpa henti.
- **Bungkus event browser sinkron dengan `useSyncExternalStore`:** Hindari menulis boiler-plate `useEffect` + `useState` hanya untuk mendengarkan `online`/`offline`, `localStorage` cross-tab, atau `matchMedia`. Memakai `useSyncExternalStore` juga mempermudah isolasi pengujian unit karena seluruh langganan browser berada di satu berkas store terpisah.

> [!IMPORTANT]
> **Di production:** memanggil `fetch` di dalam `useEffect` tanpa `AbortController` cleanup saat user berpindah cepat antar halaman layanan (`SVC-1` lalu `SVC-2`) menyebabkan **race condition** klasik: bila respons jaringan `SVC-1` tiba lebih lambat daripada `SVC-2`, layar detail layanan `SVC-2` tiba-tiba tertimpa judul dan harga milik `SVC-1`! Selalu batalkan request lama di fungsi cleanup `useEffect`.

## Kesalahan umum (anti-pattern)

### 1. Memasang `useEffect` untuk menyalin atau memfilter derived state

Menyimpan hasil filter atau total harga ke state tambahan lalu memperbaruinya di dalam `useEffect` membuang siklus render berlebih:

```tsx
// File: src/components/booking-filter-panel.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
function BrokenSummary({ services }: { services: { priceIdr: number }[] }) {
  const [total, setTotal] = useState(0);
  useEffect(() => {
    setTotal(services.reduce((a, b) => a + b.priceIdr, 0)); // Render ke-1 menampilkan 0, baru render ulang!
  }, [services]);
  return <p>Total: {total}</p>;
}
```

Akibatnya: komponen selalu berkedip me-render angka `0` terlebih dahulu setelah `services` berubah, dan memaksa React menjalankan dua kali Commit Phase tanpa alasan.

Perbaikannya: hitung `const total = services.reduce(...)` langsung di dalam fungsi komponen seperti di `kode/src/components/booking-filter-panel.tsx`.

### 2. Membuat `setInterval` tanpa fungsi cleanup atau membaca state langsung di closure interval

Menuliskan interval tanpa `clearInterval` dan tanpa functional updater membuat timer bertumpuk dan membeku pada angka lama:

```tsx
// File: src/components/live-queue-timer.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
function BrokenTimer() {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    setInterval(() => {
      setSec(sec + 1); // Stale closure! sec selalu 0 sehingga setSec selalu mengisi 1!
    }, 1000);
    // Tidak ada return () => clearInterval(...)!
  }, []);
  return <p>{sec}</p>;
}
```

Akibatnya: hitungan berhenti selamanya di angka `1` akibat stale closure, sedangkan di `<StrictMode>` terdapat dua interval yang terus hidup selamanya walau komponen sudah dilepas.

Perbaikannya: pakai `setSec((prev) => prev + 1)` bersama `return () => window.clearInterval(timerId)` seperti di `kode/src/components/live-queue-timer.tsx`.

> [!WARNING]
> **Jebakan:** menyetel `ref={(node) => { setState(...); return () => cleanup(); }}` **tanpa membungkusnya dengan `useCallback`** menyebabkan referensi fungsi baru tercipta pada setiap render ulang! Akibatnya React 19 menjalankan fungsi cleanup lama lalu memanggil ref callback baru terus-menerus di setiap render—yang jika memanggil `setState` di dalamnya akan memicu loop render tak terbatas. Selalu stabilkan callback `ref` pemanggil state dengan `useCallback`.

## Di dunia nyata

- **Antrean check-in meja depan (`AntreRapi`):** Menggunakan `useSyncExternalStore` untuk menampilkan banner peringatan **Koneksi Offline** seketika saat Wi-Fi outlet terputus, sementara panel hitung mundur penahanan slot booking memakai functional updater + cleanup interval agar tidak pernah meleset ganda.
- **Layar pratinjau layanan ber-latency tinggi:** Memasangkan `AbortController` di fungsi cleanup `useEffect` memastikan perpindahan klik antar-kartu layanan oleh resepsionis tidak pernah tertukar harganya akibat balasan server yang datang tidak berurutan.

## Latihan

Empat latihan berikut tersedia lengkap beserta unit test **Vitest 5** pada `solusi/latihan-1` hingga `solusi/latihan-4`. Kerjakan secara mandiri sebelum memeriksa solusi.

1. **[Dasar] Refaktor Derived State Tanpa `useEffect` (`solusi/latihan-1`)**: bangun komponen `BookingSummary` di `src/booking-summary.tsx` yang menghitung jumlah item terpilih dan total tarif IDR langsung saat render tanpa state tambahan maupun `useEffect`.
   - *Kriteria selesai:* `tsc --noEmit` dan `vitest run` di `solusi/latihan-1` membuktikan pembaruan `items` langsung mengubah jumlah dan nominal Rupiah dalam sekali render.
2. **[Menengah] Timer `CountdownSlot` Tahan `<StrictMode>` (`solusi/latihan-2`)**: implementasikan `CountdownSlot` di `src/countdown-slot.tsx` menggunakan functional updater `prev => ...` dan cleanup `window.clearInterval`, lalu uji memakai `vi.useFakeTimers()` di dalam `<StrictMode>`.
   - *Kriteria selesai:* test `solusi/latihan-2` memverifikasi timer menghitung mundur tepat `1` detik per interval (tidak ganda) dan berhenti bersih di `'Batas tahan slot habis'`.
3. **[Menengah] Hook Status Jaringan Memakai `useSyncExternalStore` (`solusi/latihan-3`)**: tulis `useOnlineStatus` di `src/use-online-status.ts` yang mendaftarkan event `online`/`offline` dan menyediakan `getServerSnapshot` untuk SSR.
   - *Kriteria selesai:* test `solusi/latihan-3` menyimulasikan transisi `online -> offline` dan memastikan komponen langsung memperbarui status tanpa error.
4. **[Tantangan] `AbortController` + React 19 Ref Cleanup (`solusi/latihan-4`)**: buat `ServiceDetailPanel` pada `src/service-detail-panel.tsx` yang membatalkan request fetch lama dengan `AbortController` saat `serviceId` berubah, sekaligus memutus `ResizeObserver` langsung melalui return value callback `ref` React 19.
   - *Kriteria selesai:* test `solusi/latihan-4` membuktikan URL lama `SVC-1` ter-abort saat prop berganti ke `SVC-2` dan callback `onObserverDisconnect` dipanggil tepat satu kali ketika komponen di-unmount.

## Ringkasan

- Gunakan **functional updater** (`prev => ...`) ketika state baru bergantung pada nilai sebelumnya agar aman terhadap automatic batching dan stale closure.
- Hitung **derived state** langsung selama render atau proses aksi di event handler—jangan menyalahgunakan `useEffect` untuk menyalin nilai dari props/state lain.
- Kembalikan fungsi pembersih di `useEffect` (`clearInterval`, `controller.abort()`) serta manfaatkan **React 19 `ref` callback cleanup function** (dibungkus `useCallback` bila mengubah state) untuk resource DOM.
- Sambungkan state eksternal browser ke React 19 menggunakan **`useSyncExternalStore`** agar tetap konsisten pada mode concurrent maupun SSR.

## Referensi resmi

- [React Docs · You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect)
- [React Docs · Synchronizing with Effects & Cleanup](https://react.dev/learn/synchronizing-with-effects)
- [React 19 Blog · Cleanup functions for `ref` callbacks](https://react.dev/blog/2024/12/05/react-19#cleanup-functions-for-refs)
- [React Docs · `useSyncExternalStore`](https://react.dev/reference/react/useSyncExternalStore)

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M1):

- [ ] Seluruh ringkasan total harga, jumlah antrean menunggu, dan filter jadwal dihitung sebagai derived state murni tanpa `useEffect` redundant.
- [ ] Pencarian pelanggan/slot menggunakan `AbortController` cleanup di side effect (bersiap dipasangkan dengan `useTransition` di Modul 07), serta status koneksi outlet dipantau via `useSyncExternalStore`.

---

← [02 · Komponen, komposisi & control flow](../02-komponen-komposisi-dan-control-flow/README.md) · [Bagian I](../README.md) · [Silabus](../../../SILABUS.md) · [04 · Dependency sharing & code reuse](../04-dependency-sharing-dan-code-reuse/README.md) →
