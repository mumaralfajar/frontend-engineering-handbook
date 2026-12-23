# Modul 03 · Reactivity, lifecycle & side effect

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian I:** Fondasi framework · **Level:** Pemula · **Estimasi:** ±5 jam
>
> **Prasyarat:** [02 · Komponen, komposisi & control flow](../02-komponen-komposisi-dan-control-flow/README.md)

Setelah merancang komponen murni dan komposisi tampilan, langkah berikutnya adalah menghidupkan state lokal serta menyinkronkan antarmuka dengan dunia luar seperti timer, observer DOM, dan event jaringan browser. Di sinilah banyak codebase React mulai kusut: `useEffect` dipasang untuk menyalin total harga keranjang, timer `setInterval` bocor ganda di dalam `<StrictMode>`, atau pemanggilan `setExtraSlots(extraSlots + 1)` beruntun kehilangan pembaruan karena menangkap snapshot lama. Modul ini membedah model snapshot `useState` dan automatic batching, memisahkan derived state murni dari side effect, mempraktikkan cleanup `useEffect`, `useLayoutEffect`, **React 19 `ref` callback cleanup function**, serta `useSyncExternalStore`.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Menjelaskan model snapshot `useState`, lazy initializer, automatic batching di React 19, dan penggunaan functional updater `prev => ...` untuk mencegah kehilangan pembaruan.
2. Membedakan Render Phase, Commit Phase, Browser Paint, dan fase side effect untuk menghindari `useEffect` yang tidak perlu melalui [derived state](../../../05-lampiran/glosarium.md#derived-state), event handler, dan prop `key`.
3. Mengimplementasikan cleanup deterministik di `useEffect` (`clearInterval`, `AbortController`), menjelaskan fungsi `useLayoutEffect`, dan memakai React 19 `ref` callback cleanup bersama `useCallback`.
4. Menyambungkan store eksternal browser (`navigator.onLine`) secara aman terhadap [concurrency](../../../05-lampiran/glosarium.md#concurrency) dan SSR melalui `useSyncExternalStore`.
5. Menguji timer dan event browser secara deterministik di Vitest 5 dengan `vi.useFakeTimers()` serta memetakan lifecycle Class Component legacy ke Hooks modern.
6. Men-debug empat anti-pattern klasik reaktivitas React: duplikasi derived state, [stale closure](../../../05-lampiran/glosarium.md#stale-closure) interval, race condition fetch, dan ketidakstabilan dependency array `Object.is`.

## Konsep

### Masalah yang diselesaikan

Di konsol operasional **AntreRapi Console** (seperti cabang `klinik-melati.antrerapi.test` atau `barber-senja.antrerapi.test`), tiga bug klasik kerap muncul ketika logika ditempatkan di fase yang keliru:

1. **Double-render dan angka berkedip pada ringkasan tarif:** Saat resepsionis menyaring layanan, menaruh `useEffect` untuk memanggil `setTotalTariffIdr(...)` memaksa React me-render dua kali per karakter ketikan. Render pertama menampilkan total lama yang salah, browser melukis layar, baru sesudahnya `useEffect` memicu render kedua yang benar.
2. **Pembaruan hilang saat batching:** Saat operator menekan tombol darurat untuk menambah tiga slot sekaligus dalam satu klik, kode naif `setExtraSlots(extraSlots + 1)` tiga kali berurutan justru hanya menambah `1`, bukan `3`, karena ketiga pemanggilan membaca snapshot lama yang sama.
3. **Kebocoran resource dan race condition:** Timer `setInterval` atau `ResizeObserver` tanpa fungsi cleanup meninggalkan detak ganda di `<StrictMode>` dan membocorkan memori saat tab berpindah. Sementara itu, request detail layanan yang tidak dibatalkan dengan `AbortController` membuat balasan lama menimpa harga layanan baru.

Seluruh masalah tersebut bersumber dari kebiasaan memperlakukan komponen React seperti skrip imperatif, bukan fungsi deklaratif yang memetakan snapshot state ke UI.

### Model snapshot `useState`, lazy initializer, automatic batching & functional updater

Di React, **state pada satu render bersifat seperti foto snapshot, bukan variabel live yang berubah di tengah fungsi**. Saat `BookingFilterPanel` dijalankan, `useState` mengembalikan nilai beku untuk frame render tersebut. Memanggil setter `setExtraSlots(...)` tidak mengubah variabel `extraSlots` di baris bawahnya; ia hanya mengantrekan permintaan render berikutnya.

Desain snapshot menjaga konsistensi seluruh ekspresi JSX dan event handler dalam satu frame render. Karena mekanisme [closure](../../../05-lampiran/glosarium.md#closure) JavaScript, setiap handler mengunci nilai state dari render tempat ia dibuat—tepat seperti yang sedang dilihat pengguna saat tombol diklik.

Sejak React 18 dan dipertahankan di React 19, **automatic batching** aktif di semua konteks: event handler React, `Promise.then()`, `setTimeout()`, maupun event listener native. React mengumpulkan semua setter yang dipanggil dalam satu blok eksekusi, lalu menjalankan satu siklus render tunggal agar UI tidak pernah tampil setengah matang.

Saat beberapa pembaruan berurutan bergantung pada nilai terkini, bedakan dua bentuk pemanggilan setter:

- **Nilai langsung:** `setExtraSlots(extraSlots + 1)` dipanggil tiga kali ketika `extraSlots === 0` memasukkan `[1, 1, 1]` ke antrean. Hasil akhirnya tetap `1`.
- **Functional updater:** `setExtraSlots((prev) => prev + 1)` memasukkan fungsi ke antrean. React mengeksekusinya berurutan (`0 -> 1 -> 2 -> 3`) sehingga hasil akhir tepat `3`.

React membandingkan state baru dan lama memakai **`Object.is`**. Jika keduanya identik secara [referential equality](../../../05-lampiran/glosarium.md#referential-equality), React melakukan bailout tanpa memperbarui DOM. Karena itu, patuhi [immutability](../../../05-lampiran/glosarium.md#immutability): jangan memutasi array atau objek langsung di memori (`items.push(baru); setItems(items)`), melainkan buat salinan baru (`setItems((prev) => [...prev, baru])`) agar perubahan referensi terdeteksi. Satu nuance penting tentang bailout: jika sebuah komponen anak sudah telanjur dijadwalkan ikut diperiksa, React tetap mungkin mengeksekusi fungsi komponen saat ini satu kali untuk memastikan tidak ada efek turunan, namun tidak akan meneruskannya ke Commit Phase maupun me-render ulang seluruh subtree anak.

Secara internal, antrean pembaruan `useState` disimpan sebagai linked list pada node [Fiber](../../../05-lampiran/glosarium.md#fiber) milik komponen tersebut. Setiap kali React memproses antrean di render berikutnya, ia memulai dari nilai state dasar lalu mengaplikasikan setiap item antrean secara berurutan. Jika sebuah item berupa nilai biasa (misalnya `1`), React menimpa akumulator dengan `1`. Jika berupa fungsi updater (`prev => prev + 1`), React memanggilnya dengan nilai akumulator saat itu. Itulah sebabnya mencampur keduanya juga bisa mengejutkan bila tidak disadari: memanggil `setCount(5)` diikuti `setCount((prev) => prev + 1)` menghasilkan `6`, sedangkan memanggil `setCount((prev) => prev + 1)` diikuti `setCount(5)` berakhir di `5` karena nilai langsung menimpa hasil updater sebelumnya.

Untuk nilai awal mahal (misalnya membaca `localStorage` atau mem-parse JSON besar), gunakan **lazy initializer** berbentuk fungsi agar tidak dievaluasi ulang pada setiap render:

```tsx
// Eager: readBranchPreferences() tetap dieksekusi di setiap render ulang
const [prefs, setPrefs] = useState(readBranchPreferences());

// Lazy: hanya dipanggil saat mount awal (harus tetap pure function)
const [prefs, setPrefs] = useState(() => readBranchPreferences());
```

Sesuai [Rules of React](../../../05-lampiran/glosarium.md#rules-of-react), fungsi initializer wajib bersifat [pure function](../../../05-lampiran/glosarium.md#pure-function) agar aman saat `<StrictMode>` memanggilnya ganda di mode development.

### Render Phase, Commit Phase, Browser Paint & urutan eksekusi Hook

Untuk memilih antara komputasi langsung, `useLayoutEffect`, `useEffect`, atau `ref` callback, pahami garis waktu mesin [Fiber](../../../05-lampiran/glosarium.md#fiber) React:

```mermaid
flowchart LR
    REN["Render Phase: Hitung JSX dan Derived State"] --> COM["Commit Phase: Terapkan Mutasi ke DOM Nyata"]
    COM --> LAY["useLayoutEffect dan Ref Attach (Sebelum Browser Paint)"]
    LAY --> PAINT["Browser Paint: Gambar Piksel ke Layar"]
    PAINT --> EFF["useEffect: Sinkronisasi Asinkron Setelah Paint"]
    EFF -->|"Unmount atau Deps Berubah"| CLN["Jalankan Cleanup Ref dan Cleanup Effect"]
```

1. **Render Phase (murni & dapat diinterupsi):** React memanggil komponen dan menjalankan [reconciliation](../../../05-lampiran/glosarium.md#reconciliation) tanpa menyentuh DOM nyata. Pada concurrent rendering, fase ini bisa dijeda atau diulang. Karena itu, hindari mutasi global, fetch jaringan, atau akses `ref.current` di sini.
2. **Commit Phase (sinkron):** React menerapkan perubahan DOM minimal ke pohon DOM browser secara sekaligus.
3. **Ref Attach & `useLayoutEffect` (pra-paint):** Berjalan sinkron tepat sesudah mutasi DOM namun **sebelum browser melukis layar**. Pakai hanya untuk mengukur geometri (`getBoundingClientRect()`) dan menyesuaikan posisi tooltip/popover agar tidak berkedip. Jangan menaruh fetch API di sini karena memblokir frame visual.
4. **Browser Paint & `useEffect` (pasca-paint):** Browser menampilkan UI ke layar, lalu React menjalankan `useEffect` secara asinkron. Penundaan ini mencegah efek samping seperti `setInterval` atau `addEventListener` memperlambat tampilan awal.

Trade-off antara `useLayoutEffect` dan `useEffect` perlu Anda pahami secara sadar. Karena `useLayoutEffect` berjalan sebelum frame dilukis, pengguna tidak akan pernah melihat loncatan layout atau kedipan posisi tooltip. Namun harga yang dibayar adalah blokir main thread: bila di dalamnya terdapat loop berat atau pembacaan layout berulang yang memicu *layout thrashing*, responsivitas klik (INP) ikut memburuk. Sebaliknya, `useEffect` menjaga frame tetap ringan dan cepat tergambar, tetapi tidak cocok untuk mengubah posisi elemen berdasarkan ukuran DOM aktual karena pengguna mungkin sempat melihat posisi lama selama satu frame. Aturan praktisnya sederhana: selalu mulai dengan `useEffect`, lalu pindah ke `useLayoutEffect` hanya ketika Anda benar-benar mengamati kedipan visual akibat pengukuran DOM.

Saat dependency berubah atau komponen di-unmount, **fungsi cleanup selalu dijalankan sebelum setup baru** sehingga dua resource tidak hidup bersamaan. Bahkan saat unmount, React 19 menjamin cleanup `ref` callback dan cleanup `useEffect` berjalan bersih agar tidak meninggalkan referensi node DOM yang menggantung di memori (detached DOM leak).

### Kapan TIDAK membutuhkan `useEffect`: derived state, event handler & reset dengan `key`

Pertanyaan emas sebelum menulis `useEffect` adalah: **"Apakah logika ini menyinkronkan komponen dengan sistem di luar kendali React (timer, browser API, jaringan, observer DOM)?"** Jika jawabannya **tidak**, hampir pasti Anda tidak membutuhkan [effect](../../../05-lampiran/glosarium.md#effect).

- **Derived state langsung saat render:** Hitung jumlah layanan cocok, total tarif IDR, dan status aktif langsung di body komponen. Ini menjaga satu sumber kebenaran dan menghilangkan render ekstra. Jika kalkulasi benar-benar berat (ribuan baris data), bungkus dengan `useMemo` atau andalkan [React Compiler](../../../05-lampiran/glosarium.md#react-compiler) untuk [memoization](../../../05-lampiran/glosarium.md#memoization) otomatis.
- **Aksi pengguna di event handler:** Simpan mutasi booking atau kirim log analitik langsung di `onClick`/`onSubmit`, bukan dipantau lewat state flag di `useEffect`. Aksi spesifik pengguna tidak boleh berjalan ulang akibat `<StrictMode>` atau refresh komponen.
- **Reset state memakai prop `key`:** Saat berpindah dari pelanggan `CUST-101` ke `CUST-204`, pasang `<CustomerNotePanel key={customerId} customerId={customerId} />` daripada `useEffect` pembersih state. React langsung membuang instance lama dan membuat state bersih dalam satu render.
- **Penyesuaian state parsial saat prop berubah:** Jika hanya sebagian state lokal perlu mengikuti prop baru (seperti pada `CountdownSlot` di `solusi/latihan-2`), React mengizinkan perbandingan `prevInitial !== initialSeconds` saat render sebelum menyentuh DOM. Gunakan jarang; utamakan prop `key` bila seluruh state boleh di-reset.

| Kasus di AntreRapi Console | Perlu `useEffect`? | Pola tepat di React 19 |
|---|---|---|
| Menghitung total tarif IDR atau menyaring array layanan | **Tidak** | Hitung langsung saat render (**derived state** murni) |
| Menangani klik tombol tambah slot atau submit booking | **Tidak** | Jalankan langsung di event handler (`onClick`/`onSubmit`) |
| Mengosongkan state form saat ID pelanggan/cabang berganti | **Tidak** | Pasang prop `key={customerId}` pada komponen anak |
| Menjalankan `setInterval` durasi tunggu antrean | **Ya** | `useEffect` + functional updater + cleanup `clearInterval` |
| Mengambil detail layanan saat `serviceId` berubah | **Ya** | `useEffect` + [AbortController](../../../05-lampiran/glosarium.md#abort-controller) cleanup |
| Mengamati ukuran panel dengan `ResizeObserver` | **Tidak** (React 19) | Return cleanup `() => observer.disconnect()` di callback `ref` |
| Berlangganan event browser (`online`/`offline`, `matchMedia`) | **Tidak** | `useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)` |

### Anatomi `useEffect`, perbandingan `Object.is`, `<StrictMode>` & fungsi cleanup

Kualitas `useEffect` ditentukan oleh kejujuran dependency array dan ketepatan cleanup. React membandingkan setiap elemen dependency array dengan **`Object.is`**:

- Nilai primitif (`string`, `number`, `boolean`) dibandingkan berdasarkan nilai.
- Objek, array, dan fungsi dibandingkan berdasarkan alamat memori. Objek literal `{ page: 1 }` yang dibuat di dalam render selalu menghasilkan `Object.is === false` sehingga memicu effect di setiap render ulang.

Aturan `exhaustive-deps` mewajibkan semua nilai reaktif yang dibaca effect tercantum di dependency array. Menyembunyikan dependency berujung pada **stale closure**: callback terus membaca snapshot lama. Di dalam `<StrictMode>` (aktif di `kode/src/main.tsx`), React sengaja menjalankan **mount → cleanup → remount** pada mode development untuk membongkar kebocoran timer atau listener sejak awal.

Untuk request jaringan di `useEffect`, `AbortController` mencegah [race condition](../../../05-lampiran/glosarium.md#race-condition) ketika user berpindah item cepat:

```mermaid
sequenceDiagram
    participant UI as "ServiceDetailPanel (UI)"
    participant FX as "useEffect + AbortController"
    participant API as "api.antrerapi.test"
    UI->>FX: Render serviceId = "SVC-1"
    FX->>API: "GET /api/services/SVC-1 (signal A)"
    UI->>FX: Rerender serviceId = "SVC-2"
    FX-->>API: "Cleanup: controllerA.abort()"
    FX->>API: "GET /api/services/SVC-2 (signal B)"
    API-->>FX: "Respons SVC-2 (200 OK)"
    FX->>UI: Tampilkan detail SVC-2 secara akurat
```

Saat `controller.abort()` dipanggil, `fetch` melempar `'AbortError'`. Saring error tersebut agar UI tidak menampilkan pesan gagal palsu, dan periksa `!controller.signal.aborted` sebelum memanggil setter.

### `useLayoutEffect`, `useRef` non-visual & React 19 `ref` callback cleanup function

- **`useLayoutEffect`:** Dipakai hanya saat perlu mengukur dimensi DOM (`getBoundingClientRect()`) dan mengatur posisi UI sebelum browser melukis layar. Hindari fetch API atau komputasi berat karena langsung menghambat responsivitas INP.
- **`useRef` non-visual:** Mengubah `ref.current` tidak memicu render ulang. Ideal untuk menyimpan ID timer manual, instance `AbortController`, atau teknik *latest-callback ref* (`onCleanupRef` di `kode/src/components/live-queue-timer.tsx`) agar callback cleanup selalu memanggil prop fungsi terbaru tanpa melepas ulang node DOM.
- **React 19 `ref` callback cleanup function:** Di React 19, callback `ref` dapat mengembalikan fungsi pembersih secara langsung:

```tsx
const measureRef = useCallback((node: HTMLDivElement | null) => {
  if (node === null) return;
  const observer = new ResizeObserver(() => {});
  observer.observe(node);
  return () => {
    observer.disconnect();
  };
}, []);
```

Jika fungsi cleanup dikembalikan, React 19 **tidak lagi memanggil `ref(null)`** saat unmount. Wajib bungkus callback `ref` dengan `useCallback` apabila di dalamnya memanggil `setState` atau membuat observer DOM, sebab referensi fungsi baru di setiap render akan memicu siklus cleanup–attach berulang.

### Menyambungkan sumber data eksternal browser dengan `useSyncExternalStore`

Menyalin event browser (`navigator.onLine`, `matchMedia`, event `storage`) memakai `useState` + `useEffect` rentan terhadap dua masalah: **visual tearing** (separuh komponen di concurrent render membaca `"Online"`, separuhnya membaca `"Offline"` pada frame yang sama) dan kehilangan transisi event di antara render awal serta pemasangan effect.

Hook **`useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)`** menyelesaikan keduanya:

- `subscribe(callback)`: mendaftarkan listener eksternal dan mengembalikan fungsi unsubscribe.
- `getSnapshot()`: membaca nilai terkini. **Wajib stabil secara `Object.is`**—jangan mengembalikan objek baru seperti `{ online: navigator.onLine }` di setiap pemanggilan agar tidak memicu loop render. Apabila store eksternal Anda memang berbentuk objek komposit (misalnya status jaringan beserta timestamp terakhir sinkron), simpan salinan snapshot di luar komponen dan hanya buat objek baru ketika data sumbernya benar-benar berubah.
- `getServerSnapshot()`: mengembalikan nilai fallback aman selama [SSR](../../../05-lampiran/glosarium.md#ssr) ketika `window` belum tersedia, sekaligus mencegah hydration mismatch.

Di aplikasi SPA berbasis React + Vite seperti modul ini, `getServerSnapshot` memang tidak langsung dipanggil selama CSR berjalan di browser. Namun membiasakan diri menuliskannya sejak awal memberi keuntungan arsitektural besar: custom hook store Anda tetap portabel bila suatu hari diadopsi oleh proyek SSR (seperti Next.js) atau halaman marketing yang di-pre-render di server. Selain itu, dengan memisahkan `subscribe` dan `getSnapshot` ke file store murni, Anda bisa menguji kontrak perubahan data di Vitest 5 hanya dengan mengganti properti sumber dan memancarkan event DOM tanpa perlu melakukan mocking internal React.

### Legacy Bridge Note

Saat memelihara codebase React lama berbasis **Class Component**, `ReactDOM.render`, atau **Create React App / Webpack**, gunakan pemetaan berikut menuju React 19 modern:

| Pola legacy | Padanan React 19 modern | Catatan migrasi |
|---|---|---|
| `ReactDOM.render(<App />, el)` | `createRoot(el).render(<StrictMode><App /></StrictMode>)` | Mengaktifkan automatic batching & concurrent rendering |
| `componentDidMount` + `componentWillUnmount` | Satu `useEffect` dengan `return () => cleanup()` | Setup dan cleanup hidup bersebelahan per concern |
| `componentDidUpdate(prevProps)` untuk nilai turunan | **Derived state** saat render atau prop `key` | Hindari menerjemahkan `componentDidUpdate` mentah ke `useEffect` |
| `getDerivedStateFromProps` | Prop `key` atau perbandingan `prevProp` saat render | Jaga tetap satu sumber kebenaran |
| `shouldComponentUpdate` | Profiling dulu, lalu `React.memo` / React Compiler | Jangan optimasi prematur sebelum mengukur |
| Callback `ref` `void` + cek `node === null` | **React 19 `ref` callback cleanup** | Hapus `useRef` + `useEffect` khusus untuk `observer.disconnect()` |
| `forwardRef` | Terima `ref` langsung sebagai prop biasa | Di React 19, `ref` adalah prop standar |
| `eslint-disable react-hooks/exhaustive-deps` | Dependency array jujur + pisahkan logika non-reaktif | Menonaktifkan aturan menyembunyikan [stale closure](../../../05-lampiran/glosarium.md#stale-closure) |

Saat bermigrasi dari CRA/Webpack ke Vite 8 dan `<StrictMode>`, jangan menghapus `<StrictMode>` hanya karena effect tampak berjalan dua kali—perbaiki fungsi cleanup-nya. Pada proyek legacy berukuran besar, pendekatan migrasi paling aman adalah **bertahap per fitur**: biarkan Class Component yang stabil tetap berjalan sementara, konversi komponen baru ke Function Component + Hooks + derived state murni, dan ganti `forwardRef` secara bertahap ketika komponen UI bersama disentuh pada refactor berikutnya. Pendekatan ini meminimalkan risiko regresi dibanding menulis ulang seluruh aplikasi dalam satu sprint.

## Praktik

Direktori `kode/` membangun aplikasi mini **AntreRapi Console · Status & Siklus Reaktif** dengan **React 19.3.1**, **Vite 8.4.2**, **TypeScript 7.0.2** strict, dan **Vitest 5.1.2** ([Happy DOM](../../../05-lampiran/glosarium.md#happy-dom)).

### Langkah 1 · Derived state murni & functional updater (`booking-filter-panel.tsx`)

Perhatikan bahwa komponen ini tidak mengimpor `useEffect`. Nilai `filtered`, `totalTariffIdr` (integer Rupiah tanpa floating-point), dan `formattedTotal` dihitung langsung saat render, sementara `handleAddThreeSlots` merangkai tiga functional updater:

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

### Langkah 2 · Cleanup interval `useEffect` & React 19 `ref` cleanup (`live-queue-timer.tsx`)

`LiveQueueTimer` memadukan *latest-callback ref* (`onCleanupRef`), cleanup `window.clearInterval`, serta `measureBannerRef` yang distabilkan dengan `useCallback` dan mengembalikan fungsi cleanup React 19:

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

### Langkah 3 · Store konektivitas browser (`network-store.ts`)

Ketiga helper `useSyncExternalStore` diletakkan di luar hook agar referensinya tetap statis lintas render:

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

### Langkah 4 · Integrasi aplikasi & pengujian fake timer (`app.tsx`, `main.tsx`, `reactivity.test.tsx`)

`src/app.tsx` menyatukan ketiga modul dan menyediakan toggle **Sembunyikan Timer** / **Tampilkan Timer**, sementara `src/main.tsx` mengaktifkan `<StrictMode>` lewat `createRoot`:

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

```tsx
// File: src/main.tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app.tsx';
import './styles.css';

const rootEl = document.getElementById('root');
if (rootEl === null) {
  throw new Error('Elemen #root tidak ditemukan.');
}

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

Pada pengujian, `vi.useFakeTimers()` dan `vi.advanceTimersByTime(3000)` dari [Vitest](../../../05-lampiran/glosarium.md#vitest) memungkinkan simulasi [fake timer](../../../05-lampiran/glosarium.md#fake-timers) deterministik dalam hitungan milidetik bersama [Testing Library](../../../05-lampiran/glosarium.md#testing-library):

```tsx
// File: test/reactivity.test.tsx
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/app.tsx';

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

describe('Modul 03 React · Derived state, batching, ref cleanup & useSyncExternalStore', () => {
  it('menghitung derived state tanpa useEffect dan mengeksekusi batching 3x updater dengan akurat', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByTestId('derived-summary').textContent).toContain('2 layanan cocok');
    expect(screen.getByTestId('derived-summary').textContent).toMatch(/Rp\s*205\.000/);

    await user.type(screen.getByLabelText('Saring layanan'), 'Creambath');
    expect(screen.getByTestId('derived-summary').textContent).toContain('1 layanan cocok');
    expect(screen.getByTestId('derived-summary').textContent).toMatch(/Rp\s*120\.000/);

    await user.click(screen.getByRole('button', { name: 'Tambah 3 Slot Darurat' }));
    expect(screen.getByTestId('extra-slots').textContent).toBe('Slot tambahan: 3');
  });

  it('membersihkan interval useEffect dan memanggil ref callback cleanup saat unmount', () => {
    vi.useFakeTimers();
    const onCleanup = vi.fn();

    render(<App onTimerRefCleanup={onCleanup} />);
    expect(screen.getByTestId('ref-tag').textContent).toContain('div');

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByTestId('elapsed-seconds').textContent).toBe('Waktu aktif antrean: 3 detik');
    expect(onCleanup).not.toHaveBeenCalled();

    act(() => {
      screen.getByRole('button', { name: 'Sembunyikan Timer' }).click();
    });
    expect(onCleanup).toHaveBeenCalledTimes(1);
  });

  it('useSyncExternalStore merespons event offline dan online secara sinkron', () => {
    render(<App />);
    const navDescriptor = Object.getOwnPropertyDescriptor(window.navigator, 'onLine');
    try {
      Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => false });
      act(() => {
        window.dispatchEvent(new Event('offline'));
      });
      expect(screen.getByTestId('network-badge').textContent).toBe('Koneksi: Offline');

      Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => true });
      act(() => {
        window.dispatchEvent(new Event('online'));
      });
      expect(screen.getByTestId('network-badge').textContent).toBe('Koneksi: Online');
    } finally {
      if (navDescriptor !== undefined) {
        Object.defineProperty(window.navigator, 'onLine', navDescriptor);
      }
    }
  });
});
```

### Menjalankan dan menguji

Buka terminal PowerShell, masuk ke folder `kode/`, lalu jalankan dev server untuk mengamati perilaku aplikasi secara langsung di browser:

```powershell
Set-Location .\01-react\bagian-1-fondasi-framework\03-reactivity-lifecycle-dan-side-effect\kode
pnpm install
pnpm run dev
```

Saat aplikasi terbuka di browser, lakukan tiga percobaan singkat untuk memvalidasi mental model Anda:

1. Ketik `Creambath` pada kotak **Saring layanan** dan amati jumlah layanan berubah seketika dari `2` menjadi `1` serta total tarif turun dari `Rp 205.000` menjadi `Rp 120.000` tanpa kedipan angka `0`.
2. Klik **Tambah 3 Slot Darurat** satu kali dan pastikan penghitung meloncat tepat dari `0` menjadi `3` berkat antrean functional updater.
3. Tunggu beberapa detik hingga **Waktu aktif antrean** naik, klik **Sembunyikan Timer** (memicu unmount, `clearInterval`, dan React 19 `ref` callback cleanup), lalu klik **Tampilkan Timer** agar hitungan mulai bersih kembali dari `0`. Buka juga DevTools → tab *Network* → ubah koneksi ke *Offline* untuk melihat badge berubah menjadi `Koneksi: Offline` secara instan.

Setelah selesai mengamati, jalankan seluruh rangkaian verifikasi otomatis: `typecheck` (dengan opsi ketat TypeScript 7 seperti `exactOptionalPropertyTypes: true` dan `noUncheckedIndexedAccess: true` di `kode/tsconfig.json`), `build` produksi Vite 8, suite test Vitest 5, serta `uji.ps1`:

```powershell
pnpm run typecheck
pnpm run build
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan:

```text
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (tsc --noEmit, vite build & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, dokumentasi README, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Build production Vite 8 + React 19.3 terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 03 React).
```

## Konvensi & best practice production

- **Jadikan "Tanpa `useEffect` secara default" sebagai standar review:** Setiap `useEffect` baru harus menyebutkan sistem eksternal apa yang sedang disinkronkan; bila tidak ada, pindah ke derived state atau event handler.
- **Jangan menyalin `props` ke `useState` lalu menyinkronkannya lewat `useEffect`:** Hindari dua sumber kebenaran; gunakan `props` langsung atau reset komponen memakai prop `key`.
- **Pastikan setiap resource memiliki cleanup simetris dan idempotent:** Timer, `addEventListener`, `ResizeObserver`, `EventSource`, `WebSocket`, dan `AbortController` wajib dibersihkan saat unmount atau dependency berubah.
- **Wajibkan functional updater saat state bergantung pada nilai lama:** Khususnya pada interval, callback asinkron, atau multiple update dalam satu event handler.
- **Stabilkan dependency array dan `ref` callback:** Ekstrak nilai primitif ke dependency array alih-alih objek literal baru, pindahkan konstanta statis ke luar komponen, dan bungkus `ref` callback pemanggil state dengan `useCallback`.
- **Pisahkan langganan event browser ke file store `useSyncExternalStore`:** Melindungi dari visual tearing, mempermudah unit test, dan siap SSR melalui `getServerSnapshot`.
- **Gunakan fake timer dan pulihkan global di `afterEach`/`finally`:** Hindari `sleep` sungguhan di suite Vitest agar CI tetap cepat dan bebas flaky. Pada pengujian `useSyncExternalStore` di `kode/test/reactivity.test.tsx`, deskriptor asli `window.navigator.onLine` selalu disimpan dan dikembalikan di blok `finally` supaya status global browser virtual tidak bocor ke test lain meskipun assertion sebelumnya gagal.
- **Format Rupiah dari integer & aktifkan TypeScript strict:** Simpan tarif sebagai integer (`priceIdr: 85_000`) lalu format dengan `Intl.NumberFormat('id-ID', ...)` di layer tampilan guna menghindari galat floating-point pada penjumlahan tarif. Biarkan `exactOptionalPropertyTypes` dan `noUncheckedIndexedAccess` aktif agar prop callback opsional seperti `onRefCleanup?: (() => void) | undefined` selalu diperiksa dengan disiplin sejak compile time.

> [!IMPORTANT]
> **Di production:** memanggil `fetch` di dalam `useEffect` tanpa `AbortController` cleanup saat user berpindah cepat antar halaman layanan (`SVC-1` lalu `SVC-2`) menyebabkan **race condition** klasik: bila respons jaringan `SVC-1` tiba lebih lambat daripada `SVC-2`, layar detail layanan `SVC-2` tiba-tiba tertimpa judul dan harga milik `SVC-1`! Selalu batalkan request lama di fungsi cleanup `useEffect` dan saring `AbortError`.

## Kesalahan umum (anti-pattern)

### 1. Memasang `useEffect` untuk menyalin atau memfilter derived state

```tsx
// File: src/components/booking-filter-panel.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
function BrokenSummary({ services }: { readonly services: readonly { priceIdr: number }[] }) {
  const [total, setTotal] = useState(0);
  useEffect(() => {
    setTotal(services.reduce((a, b) => a + b.priceIdr, 0)); // Render ke-1 menampilkan 0!
  }, [services]);
  return <p>Total: {total}</p>;
}
```

**Akibatnya:** komponen selalu berkedip menampilkan `0` atau nilai lama selama satu Commit Phase sebelum me-render ulang total yang benar. Saat beban komponen membesar, satu interaksi pengguna dapat memicu rantai `useEffect` berjenjang (effect waterfall) yang makin sulit ditelusuri asal perubahannya. **Perbaikannya:** hitung `const total = services.reduce(...)` langsung saat render seperti di `kode/src/components/booking-filter-panel.tsx`.

### 2. Membuat `setInterval` tanpa cleanup atau membaca state langsung di closure interval

```tsx
// File: src/components/live-queue-timer.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
function BrokenTimer() {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    setInterval(() => {
      setSec(sec + 1); // Stale closure! sec selalu 0 sehingga selalu mengisi 1!
    }, 1000);
    // Tidak ada return () => clearInterval(...)!
  }, []);
  return <p>{sec}</p>;
}
```

**Akibatnya:** hitungan macet di angka `1` akibat stale closure, sementara `<StrictMode>` meninggalkan dua interval aktif selamanya walau komponen sudah dilepas. Dalam jangka panjang pada tab operasional yang dibuka sepanjang shift kerja 8 jam, interval yatim tersebut terus menumpuk dan memperberat konsumsi CPU maupun baterai tablet outlet. **Perbaikannya:** pakai `setSec((prev) => prev + 1)` dan `return () => window.clearInterval(timerId)` seperti di `kode/src/components/live-queue-timer.tsx`.

### 3. Mengirim `fetch` di `useEffect` tanpa `AbortController`

```tsx
// Pseudo-code, tidak untuk dijalankan
function BrokenDetail({ serviceId }: { readonly serviceId: string }) {
  const [title, setTitle] = useState('Memuat...');
  useEffect(() => {
    fetch(`https://api.antrerapi.test/api/services/${serviceId}`)
      .then((res) => res.json())
      .then((data) => setTitle(data.name));
  }, [serviceId]);
  return <h2>{title}</h2>;
}
```

**Akibatnya:** balasan `SVC-1` yang lebih lambat dapat datang setelah `SVC-2` dan menimpa tampilan harga layanan aktif. Tanpa mekanisme pembatalan, resepsionis bisa mengutip harga layanan yang keliru kepada pelanggan di depan meja kasir tanpa adanya pesan error di console. **Perbaikannya:** pasang `new AbortController()`, kirim `signal` ke `fetch`, abaikan `AbortError`, dan panggil `controller.abort()` di cleanup seperti `solusi/latihan-4/src/service-detail-panel.tsx`.

### 4. Menaruh objek literal baru di dependency array `useEffect`

```tsx
// Pseudo-code, tidak untuk dijalankan
function BrokenObserver({ tenantSlug }: { readonly tenantSlug: string }) {
  const config = { tenantSlug, includeArchived: false }; // Referensi baru setiap render!
  useEffect(() => {
    const id = connectTenantStream(config);
    return () => disconnectTenantStream(id);
  }, [config]);
  return <div />;
}
```

**Akibatnya:** `Object.is` selalu menganggap `config` berubah sehingga stream diputus dan disambung ulang di setiap render komponen. Jika effect tersebut turut memanggil `setState` saat koneksi tersambung, aplikasi langsung terjebak dalam infinite render loop dan membekukan browser. **Perbaikannya:** letakkan nilai primitif `[tenantSlug]` di dependency array dan bentuk objek `config` di dalam tubuh `useEffect`.

> [!WARNING]
> **Jebakan:** menyetel `ref={(node) => { setState(...); return () => cleanup(); }}` **tanpa membungkusnya dengan `useCallback`** menciptakan referensi fungsi baru di setiap render ulang! React 19 akan menjalankan cleanup lama lalu memanggil ref callback baru terus-menerus—yang jika memanggil `setState` di dalamnya memicu loop render tak terbatas. Selalu stabilkan callback `ref` pemanggil state dengan `useCallback`.

## Di dunia nyata

Pada konsol SaaS booking multi-tenant seperti **AntreRapi Console**, disiplin siklus hidup reaktif menjaga kestabilan operasional harian:

- **Monitor koneksi tablet meja depan:** Memakai `useSyncExternalStore` untuk menampilkan banner **Koneksi Offline** secara konsisten tanpa visual tearing ketika Wi-Fi outlet terputus. Saat koneksi kembali, status ini dapat dipadukan dengan [Page Visibility API](../../../05-lampiran/glosarium.md#page-visibility-api) agar tab tersembunyi tidak membebani server sekaligus—strategi yang juga membantu menghindari lonjakan traffic bersama seperti pola [exponential backoff](../../../05-lampiran/glosarium.md#exponential-backoff) di lapisan jaringan.
- **Penghitung mundur tahan slot lintas zona waktu:** Outlet `klinik-melati.antrerapi.test` (`Asia/Jakarta`), `salon-makassar.antrerapi.test` (`Asia/Makassar`), dan `studio-jayapura.antrerapi.test` (`Asia/Jayapura`) menahan slot booking sementara sebelum dikembalikan ke daftar publik. Timer `useEffect` ber-functional updater dan cleanup `clearInterval` memastikan hitung mundur akurat dan tidak mengganda saat staf berpindah panel jadwal atau membuka beberapa tab cabang bersamaan.
- **Pratinjau layanan berlatensi tinggi:** Cleanup `AbortController` bersama pasangan state `{ serviceId, title }` memastikan pergantian kartu layanan oleh resepsionis di jaringan seluler tidak pernah menukar tarif akibat respons yang tiba tidak berurutan. Pola penjagaan ini sangat penting di aplikasi multi-tenant agar data tenant atau layanan sebelumnya tidak pernah sempat tampil meski hanya sedetik.
- **Penataan ulang grafik dengan `ResizeObserver`:** React 19 `ref` callback cleanup memutus observer secara otomatis ketika sidebar navigasi dilipat atau operator berpindah ke halaman laporan tanpa boilerplate `useRef` + `useEffect` tambahan.
- **Rollout disiplin di codebase tim:** Tim yang bermigrasi dari arsitektur lama berbasis Class Component biasanya menerapkan linting `react-hooks/exhaustive-deps` sebagai gate wajib di CI, sehingga bug stale closure dan dependency hilang tertangkap sebelum masuk branch utama.

## Latihan

Empat latihan mandiri beserta proyek **TypeScript 7** dan unit test **Vitest 5** tersedia di `solusi/latihan-1` hingga `solusi/latihan-4`. Verifikasi setiap latihan lewat `pnpm install`, `pnpm run typecheck`, dan `pnpm test` di folder latihan terkait.

1. **[Dasar] Refaktor Derived State Tanpa `useEffect` (`solusi/latihan-1`)**: bangun komponen `BookingSummary` di `src/booking-summary.tsx` yang menghitung jumlah layanan dan total tarif IDR (`Intl.NumberFormat('id-ID', ...)`) langsung saat render tanpa state tambahan maupun `useEffect`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-1` lulus; pembaruan `items` langsung mengubah jumlah (`1 layanan dipilih` → `2 layanan dipilih`) dan nominal (`Rp 80.000` → `Rp 200.000`) dalam sekali render.
2. **[Menengah] Timer `CountdownSlot` Tahan `<StrictMode>` (`solusi/latihan-2`)**: implementasikan `CountdownSlot` di `src/countdown-slot.tsx` menggunakan functional updater `prev => ...`, cleanup `window.clearInterval`, penanganan perubahan prop `initialSeconds` tanpa `useEffect`, lalu uji memakai `vi.useFakeTimers()` di dalam `<StrictMode>`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-2` lulus; timer menghitung mundur tepat `1` detik per interval (tidak ganda) dan berhenti bersih di `'Batas tahan slot habis'`.
3. **[Menengah] Hook Status Jaringan Memakai `useSyncExternalStore` (`solusi/latihan-3`)**: tulis `useOnlineStatus` di `src/use-online-status.ts` yang mendaftarkan event `online`/`offline`, membersihkan listener di unsubscribe, dan menyertakan `getServerSnapshot` untuk SSR.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-3` lulus; simulasi transisi `online -> offline` langsung mengubah keluaran dari `'ONLINE'` ke `'OFFLINE'` tanpa error.
4. **[Tantangan] `AbortController` + React 19 `ref` Cleanup (`solusi/latihan-4`)**: buat `ServiceDetailPanel` pada `src/service-detail-panel.tsx` yang membatalkan fetch lama dengan `AbortController` saat `serviceId` berubah (menyaring `AbortError`), serta memutus `ResizeObserver` langsung melalui return value callback `ref` React 19.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-4` lulus; URL `/api/services/SVC-1` ter-abort saat prop berganti ke `SVC-2`, judul `'Hair Spa Premium'` tampil tepat, dan `onObserverDisconnect` terpanggil tepat satu kali saat unmount.

## Ringkasan

- `useState` memberi snapshot tetap per render dengan automatic batching; gunakan **functional updater** (`prev => ...`) saat state bergantung pada nilai lama dan **lazy initializer** (`useState(() => ...)`) untuk nilai awal mahal.
- Garis waktu React terdiri dari **Render Phase** (murni) → **Commit Phase** (DOM) → **Ref Attach & `useLayoutEffect`** (pra-paint) → **Browser Paint & `useEffect`** (pasca-paint).
- Hitung **derived state** saat render, taruh aksi pengguna di event handler, dan gunakan prop `key` untuk reset state—jangan menyalahgunakan `useEffect`.
- Jaga dependency array jujur berdasarkan `Object.is`, manfaatkan `<StrictMode>` untuk memvalidasi cleanup (`clearInterval`, `controller.abort()`), dan selalu saring `AbortError`.
- Gunakan **React 19 `ref` callback cleanup function** (dibungkus `useCallback` bila mengubah state) untuk resource DOM seperti `ResizeObserver`.
- Sambungkan store eksternal browser memakai **`useSyncExternalStore`** lengkap dengan `getServerSnapshot` agar bebas visual tearing di concurrent rendering dan aman SSR.
- Di codebase lama, `componentDidMount` + `componentWillUnmount` berpasangan menjadi satu `useEffect` ber-cleanup, sementara `componentDidUpdate` umumnya cukup diganti derived state atau prop `key`.

## Referensi resmi

- [React Docs · State as a Snapshot](https://react.dev/learn/state-as-a-snapshot)
- [React Docs · You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect)
- [React Docs · Synchronizing with Effects](https://react.dev/learn/synchronizing-with-effects)
- [React Docs · `useSyncExternalStore`](https://react.dev/reference/react/useSyncExternalStore)
- [React Docs · `useLayoutEffect`](https://react.dev/reference/react/useLayoutEffect)
- [React 19 Blog · Cleanup functions for `ref` callbacks](https://react.dev/blog/2024/12/05/react-19#cleanup-functions-for-refs)
- [MDN Web Docs · `AbortController`](https://developer.mozilla.org/en-US/docs/Web/API/AbortController)
- [Vitest Docs · Mocking Timers](https://vitest.dev/guide/mocking/timers.html)

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M1):

- [ ] Seluruh ringkasan total harga (integer Rupiah via `Intl.NumberFormat('id-ID', ...)`), jumlah antrean menunggu, dan filter jadwal dihitung sebagai derived state murni tanpa `useEffect` redundant.
- [ ] Pembaruan counter atau antrean berurutan memakai functional updater `prev => ...`, serta form edit di-reset menggunakan prop `key`.
- [ ] Timer tahan slot dan `ResizeObserver` memiliki cleanup deterministik (termasuk React 19 `ref` cleanup ber-`useCallback`) dan lulus uji `<StrictMode>` dengan `vi.useFakeTimers()`.
- [ ] Pencarian pelanggan/slot menggunakan `AbortController` cleanup di side effect (bersiap dipasangkan dengan `useTransition` di Modul 07), serta status koneksi outlet dipantau via `useSyncExternalStore`.

---

← [02 · Komponen, komposisi & control flow](../02-komponen-komposisi-dan-control-flow/README.md) · [Bagian I](../README.md) · [Silabus](../../../SILABUS.md) · [04 · Dependency sharing & code reuse](../04-dependency-sharing-dan-code-reuse/README.md) →
