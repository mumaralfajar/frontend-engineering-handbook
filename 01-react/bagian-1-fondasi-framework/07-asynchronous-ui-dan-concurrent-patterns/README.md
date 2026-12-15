# Modul 07 · Asynchronous UI & concurrent patterns

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian I:** Fondasi framework · **Level:** Pemula · **Estimasi:** ±4 jam · **Prasyarat:** [Modul 06 · Forms & validasi kompleks](../06-forms-dan-validasi-kompleks/README.md), Node.js `>= 26`, dan pnpm `>= 10`

Di meja depan **AntreRapi** (`PT Antre Rapi Nusantara`), resepsionis mengetik nama pelanggan di kotak pencarian sambil berpindah tenant (`salon-melati.antrerapi.test` dan `klinik-sehat.antrerapi.test`) di tengah jaringan Wi-Fi yang tidak stabil. Tanpa mekanisme pembatalan request yang benar, respons pencarian yang lebih lambat dapat tiba belakangan dan menimpa hasil ketikan terbaru ([race condition](../../../05-lampiran/glosarium.md#race-condition)). Di sisi lain, penyaringan daftar panjang secara sinkron dapat membuat kotak input terasa tersendat ([INP](../../../05-lampiran/glosarium.md#inp) `> 200ms`).

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Membedakan **transisi mendesak** (ketikan input) dengan **pembaruan non-mendesak** memakai `useTransition` dan `useDeferredValue` dalam model [Concurrency / Concurrent rendering](../../../05-lampiran/glosarium.md#concurrency).
2. Mencegah **race condition** out-of-order pada pencarian cepat atau perpindahan tenant memakai [AbortController](../../../05-lampiran/glosarium.md#abort-controller) dan cleanup `useEffect`.
3. Membaca Promise secara deklaratif dengan **React 19 [`use()` API](../../../05-lampiran/glosarium.md#use-api)** di dalam batas [`<Suspense>`](../../../05-lampiran/glosarium.md#streaming-ssr) tanpa membuat ulang Promise pada setiap render.
4. Menangkap rejection Promise pada `use()` memakai **`ErrorBoundary`** beserta tombol pemulihan (`Coba lagi`).
5. Mengganti pola flag boolean `isCancelled` lama di `useEffect` menjadi `AbortController` dan `use()`.

---

## Konsep

```mermaid
flowchart LR
    A["Input Cepat / Ganti Tenant"] --> B["useDeferredValue & useTransition"]
    B --> C["useEffect + AbortController"]
    C -->|"signal.aborted = true"| D["Request Lama Dibatalkan"]
    C -->|"Request Terbaru Selesai"| E["UI Konsisten Tanpa Race Condition"]
    F["Promise Cache (tenant, slotId)"] --> G["React 19 use() + Suspense"]
    G -->|"Fulfilled"| H["Detail Slot Tampil"]
    G -->|"Rejected"| I["AsyncErrorBoundary + Coba lagi"]
```

### Masalah yang diselesaikan

Aplikasi frontend yang mengambil data secara asinkron menghadapi dua persoalan berbeda sekaligus. Pertama, **persoalan jaringan dan urutan waktu**: dua request berurutan bisa selesai tidak sesuai urutan kirim, sehingga respons usang menimpa tampilan terbaru. Kedua, **persoalan responsivitas main thread**: pembaruan daftar atau perpindahan tab berat memblokir event ketikan pengguna apabila dijalankan dengan prioritas yang sama dengan input.

### 1. Concurrent Rendering: `useTransition` dan `useDeferredValue`

Model penjadwalan React Fiber membedakan **urgent updates** (ketikan huruf, klik tombol) dari **transition updates** (mengganti tab jadwal berat atau mem-filter ratusan baris). Dua hook bawaan memfasilitasi pemisahan ini:

- **`useTransition()`** mengembalikan `[isPending, startTransition]`. Bungkus pembaruan state yang memicu render berat atau pergantian tab dengan `startTransition(() => setTenantSlug(next))` agar UI tetap responsif terhadap interaksi pengguna sembari menampilkan indikator `isPending`. Ketika pengguna mengklik tab lain di tengah render transisi sebelumnya, React dapat menginterupsi pekerjaan render lama dan langsung beralih ke tab terbaru.
- **`useDeferredValue(value)`** menerima nilai cepat (seperti `query` dari `<input>`) dan menghasilkan versi tertunda (`deferredQuery`). React me-render ulang input seketika dengan nilai terbaru, lalu menjadwalkan render daftar hasil dengan `deferredQuery` di latar belakang. Saat `query !== deferredQuery`, komponen dapat menampilkan petunjuk visual bahwa daftar sedang diperbarui.

### 2. Pembatalan `fetch` & Pencegahan Race Condition (`AbortController`)

`useDeferredValue` memperhalus render, tetapi **tidak membatalkan request jaringan yang sudah terbang**. Jika resepsionis mengetik `"A"` (server lambat 500ms) lalu `"Ayu"` (server cepat 40ms), respons `"A"` bisa datang terakhir dan menimpa daftar `"Ayu"`.

Solusi deterministiknya adalah membuat `const controller = new AbortController()` di dalam `useEffect`, meneruskan `controller.signal` ke fungsi fetch/API, lalu memanggil `controller.abort()` di fungsi cleanup `useEffect`. Saat `AbortError` (`DOMException` dengan `name === 'AbortError'`) tertangkap di blok `.catch()`, abaikan error tersebut agar tidak menimpa UI atau memicu pesan gagal palsu. Pada perpindahan tenant, cleanup tersebut juga mencegah hasil request tenant lama bocor masuk ke tampilan tenant baru (`BR-01`).

### 3. `<Suspense>` dan React 19 `use()` API

React 19 memperkenalkan fungsi **`use(resource)`** yang dapat membaca `Promise` atau `Context` langsung di dalam fungsi render (bahkan di dalam percabangan `if`, tidak seperti hook klasik). Saat `use(slotPromise)` menerima Promise berstatus pending, React menunda render komponen anak dan menampilkan `fallback` dari `<Suspense>` induk terdekat.

Dua aturan krusial saat memakai `use()` di client component:

1. **Jangan buat Promise baru di dalam badan render komponen tanpa cache.** Jika `use(fetchSlot(id))` dipanggil langsung tanpa cache, setiap kali komponen re-render akan tercipta Promise baru yang memicu loop suspend tanpa henti. Simpan Promise di **Promise cache** terindeks `(tenantSlug, slotId)` atau di router/state induk.
2. **Pasangkan `<Suspense>` dengan `ErrorBoundary`.** Jika Promise di-reject, `use()` melempar error ke `ErrorBoundary` terdekat. Sediakan tombol `Coba lagi` yang membersihkan entri cache gagal dan me-reset state error boundary agar percobaan ulang membuat Promise segar.

### Legacy Bridge Note

Pada kode React klasik sebelum React 18/19, race condition di dalam `useEffect` umumnya ditangani dengan pola flag boolean lokal:

```ts
// Pseudo-code, tidak untuk dijalankan
useEffect(() => {
  let isCancelled = false;
  fetchSlots(query).then((data) => {
    if (!isCancelled) setResults(data);
  });
  return () => { isCancelled = true; };
}, [query]);
```

Pola `isCancelled` hanya **mengabaikan hasil** di memori, tetapi request HTTP tetap berjalan hingga selesai dan membebani jaringan maupun server. Menggantinya dengan **`AbortController`** membatalkan request di tingkat browser/transport sekaligus menjaga kebersihan state. Untuk pembacaan data komponen detail, **`<Suspense>` + `use()` + `ErrorBoundary`** juga menghilangkan boilerplate tiga state manual (`data`, `isLoading`, `error`) yang dulu wajib ditulis di setiap komponen.

---

## Praktik

Proyek pendamping di direktori [`kode/`](kode/README.md) (`antrerapi-m07-async-concurrent`) menyatukan pencarian slot anti race condition dan panel detail berbasis React 19 `use()`.

### Langkah 1 · API Pencarian Abortable & Promise Cache

```ts
// File: src/domain/slot-search-api.ts
// ...
export function defaultSearchSlots({
  tenantSlug,
  query,
  signal,
}: {
  tenantSlug: TenantSlug;
  query: string;
  signal: AbortSignal;
}): Promise<readonly SlotRecord[]> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Pencarian dibatalkan', 'AbortError'));
      return;
    }

    const timerId = setTimeout(() => {
      const normalized = query.trim().toLowerCase();
      const matched = SLOT_CATALOG.filter((item) => {
        if (item.tenantSlug !== tenantSlug) {
          return false;
        }
        if (normalized.length === 0) {
          return true;
        }
        return (
          item.customerName.toLowerCase().includes(normalized) ||
          item.serviceName.toLowerCase().includes(normalized) ||
          item.stylistName.toLowerCase().includes(normalized)
        );
      });
      resolve(matched);
    }, 30);

    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timerId);
        reject(new DOMException('Pencarian dibatalkan', 'AbortError'));
      },
      { once: true },
    );
  });
}
```

### Langkah 2 · Pencarian Concurrent (`useTransition`, `useDeferredValue`, `AbortController`)

```tsx
// File: src/components/concurrent-slot-search.tsx
// ...
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [results, setResults] = useState<readonly SlotRecord[]>([]);
  const [isFetching, setIsFetching] = useState(false);
  const [isPendingTenant, startTransition] = useTransition();

  useEffect(() => {
    const controller = new AbortController();
    setIsFetching(true);

    searchFetcher({
      tenantSlug,
      query: deferredQuery,
      signal: controller.signal,
    })
      .then((items) => {
        if (!controller.signal.aborted) {
          setResults(items);
          setIsFetching(false);
        }
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        setIsFetching(false);
      });

    return () => {
      controller.abort();
    };
  }, [tenantSlug, deferredQuery, searchFetcher]);
```

### Langkah 3 · React 19 `use()`, `<Suspense>`, dan `AsyncErrorBoundary`

```tsx
// File: src/components/slot-detail-suspense.tsx
// ...
function SlotDetailContent({ slotPromise }: { slotPromise: Promise<SlotRecord> }) {
  const slot = use(slotPromise);

  return (
    <article aria-label={`Detail slot ${slot.id}`}>
      <h3>{slot.serviceName}</h3>
      <p>
        Pelanggan: <strong>{slot.customerName}</strong> ({maskPhoneNumber(slot.customerPhone)})
      </p>
      <p>
        Staf: {slot.stylistName} · Pukul {formatSlotTime(slot.startIsoUtc, slot.timeZone)} (
        {slot.timeZone}) · Tarif {formatRupiah(slot.priceRupiah)}
      </p>
    </article>
  );
}

export function SlotDetailSuspense({
  slotPromise,
  onRetry,
}: {
  slotPromise: Promise<SlotRecord>;
  onRetry?: () => void;
}) {
  return (
    <section className="panel" aria-labelledby="slot-detail-heading">
      <h2 id="slot-detail-heading">Detail Slot via React 19 use() &amp; Suspense</h2>
      <AsyncErrorBoundary onRetry={onRetry}>
        <Suspense fallback={<p role="status">Memuat detail slot...</p>}>
          <SlotDetailContent slotPromise={slotPromise} />
        </Suspense>
      </AsyncErrorBoundary>
    </section>
  );
}
```

### Menjalankan dan menguji proyek pendamping

```powershell
cd 01-react/bagian-1-fondasi-framework/07-asynchronous-ui-dan-concurrent-patterns/kode
pnpm install --frozen-lockfile
pwsh -NoProfile -File .\uji.ps1
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jangan pernah membuat `Promise` baru secara langsung di dalam fungsi render komponen yang memanggil `use(promise)` tanpa cache. Gunakan Promise cache terindeks (`${tenantSlug}:${slotId}`), loader router, atau library query agar React 19 `use()` tidak memicu loop suspend tanpa henti.

- **Selalu teruskan `AbortSignal` sampai ke lapisan transport (`fetch(..., { signal })`):** Membatalkan request lama menghemat bandwidth sekaligus menghilangkan race condition out-of-order.
- **Pasangkan setiap `<Suspense>` data dengan `ErrorBoundary`:** Kegagalan Promise pada `use()` selalu dilempar ke `ErrorBoundary` terdekat; tombol `Coba lagi` harus membersihkan cache gagal sebelum me-reset error state.
- **Pisahkan prioritas input vs daftar berat:** Jaga agar kotak ketik tetap sinkron, sementara penyaringan ratusan baris memakai `useDeferredValue` atau `useTransition`.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Menangani `AbortError` seperti error jaringan biasa di blok `.catch()` akan memunculkan banner gagal setiap kali pengguna mengetik huruf baru dengan cepat. Selalu abaikan `error instanceof DOMException && error.name === 'AbortError'`.

### 1. Memanggil `use(fetch(...))` langsung di dalam fungsi render

```tsx
// Pseudo-code, tidak untuk dijalankan
function DetailTanpaCache({ slotId }: { slotId: string }) {
  const data = use(fetch(`/api/slots/${slotId}`).then((r) => r.json())); // Membuat Promise baru tiap render!
  return <p>{data.serviceName}</p>;
}
```

**Akibatnya:** Setiap kali React me-render ulang setelah suspend, fungsi membuat Promise baru sehingga komponen terjebak loop suspend tanpa akhir. **Perbaikannya:** Simpan Promise di cache terindeks seperti `getSlotDetailPromise(tenantSlug, slotId)` atau teruskan dari parent/loader.

### 2. Mengandalkan `let isCancelled = false` tanpa `AbortController`

```ts
// Pseudo-code, tidak untuk dijalankan
useEffect(() => {
  let isCancelled = false;
  fetch(`/api/search?q=${query}`).then((res) => { if (!isCancelled) setData(res); });
  return () => { isCancelled = true; };
}, [query]);
```

**Akibatnya:** Request HTTP lama tetap menghabiskan koneksi browser dan kuota backend hingga selesai. **Perbaikannya:** Teruskan `controller.signal` ke `fetch` dan panggil `controller.abort()` di cleanup.

### 3. Menguji `<Suspense>` + `use()` di Vitest tanpa `await act(async () => ...)`

**Akibatnya:** Komponen yang langsung suspend saat mount awal tidak menyelesaikan attachment microtask listener di lingkungan test dan tertahan di fallback. **Perbaikannya:** Bungkus `render(...)` dan aksi resolusi Promise dengan `await act(async () => { ... })`.

---

## Di dunia nyata

Di aplikasi resepsionis seperti AntreRapi maupun dashboard analitik real-time, pengguna sering berpindah filter atau mengetik cepat di tengah koneksi Wi-Fi tidak stabil. Menggabungkan `AbortController`, `useTransition`, `useDeferredValue`, dan `<Suspense>` + `use()` mencegah bug klasik "hasil ketikan lama menimpa ketikan baru" sebelum berpindah ke TanStack Query pada Bagian II.

---

## Latihan

Seluruh latihan berada di folder `solusi/latihan-1` sampai `solusi/latihan-4`:

1. **[Dasar]** Bungkus pola `AbortController` + pengabaian `AbortError` ke custom hook `useAbortableSearch` dan buktikan request out-of-order tidak menimpa query baru (`solusi/latihan-1/`).
   - *Kriteria selesai:* `signal.aborted === true` untuk query pertama saat query kedua dikirim, dan UI hanya menampilkan hasil query terbaru.
2. **[Menengah]** Bangun perpindahan tab jadwal outlet WIB/WITA memakai `useTransition` yang menampilkan indikator `isPending` tanpa memblokir interaksi (`solusi/latihan-2/`).
   - *Kriteria selesai:* Klik tab Klinik Sehat menampilkan jadwal `WITA` dan test `tenant-schedule-tabs.test.tsx` lulus.
3. **[Menengah]** Saring daftar 500 antrean memakai `useDeferredValue` dan tandai UI ketika `query !== deferredQuery` (`solusi/latihan-3/`).
   - *Kriteria selesai:* Input `Nadia Kusuma` menyaring `BK-043 — Nadia Kusuma` dari 500 baris dan lulus `pnpm test`.
4. **[Tantangan]** Baca Promise memakai React 19 `use()` di dalam `<Suspense>` serta tangkap error Promise dengan `ErrorBoundary` (`solusi/latihan-4/`).
   - *Kriteria selesai:* Fallback `<Suspense>` muncul saat pending, data tampil saat resolve, dan `role="alert"` tampil saat Promise reject.

---

## Ringkasan

- Gunakan **`useTransition`** untuk pembaruan transisi UI non-mendesak dan **`useDeferredValue`** untuk menunda pemrosesan nilai input cepat tanpa memblokir ketikan.
- Selalu pasangkan pencarian asinkron di `useEffect` dengan **`AbortController`** agar request lama dibatalkan deterministik dan bebas race condition.
- Gunakan **React 19 `use(promise)`** bersama **Promise cache**, **`<Suspense>`**, dan **`ErrorBoundary`** untuk pembacaan data asinkron yang deklaratif dan aman terhadap kegagalan.

---

## Referensi resmi

- [React 19 `use()` API Reference](https://react.dev/reference/react/use)
- [React `useTransition`](https://react.dev/reference/react/useTransition)
- [React `useDeferredValue`](https://react.dev/reference/react/useDeferredValue)
- [MDN `AbortController`](https://developer.mozilla.org/en-US/docs/Web/API/AbortController)

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M1):

- [ ] Pencarian slot/pelanggan AntreRapi membatalkan request lama memakai `AbortController` dan menjaga input responsif memakai `useTransition` + `useDeferredValue`.
- [ ] Panel detail booking memakai React 19 `use()` di dalam `<Suspense>` + `ErrorBoundary` tanpa membuat Promise baru pada setiap render.

---

← [06 · Forms & validasi kompleks](../06-forms-dan-validasi-kompleks/README.md) · [Bagian I](../README.md) · [Silabus](../../../SILABUS.md) · [08 · Client state & state machine](../../bagian-2-state-data-dan-ui/08-client-state-dan-state-machine/README.md) →
