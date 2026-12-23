# P03 · Reactivity & Rendering Model (Fiber vs RSC vs Signals)

> **Bagian:** 04 · Perbandingan · **Level:** Lanjut · **Estimasi:** ±4 jam  
> **Prasyarat:** Menguasai rendering model pada minimal dua track framework.

Modul ini membandingkan mesin rekonsiliasi top-down React [Fiber](../../05-lampiran/glosarium.md#fiber) (bersama [React Compiler](../../05-lampiran/glosarium.md#react-compiler)), model dual-environment [RSC](../../05-lampiran/glosarium.md#rsc) di Next.js 16.5, dan graf reaktif [Signal](../../05-lampiran/glosarium.md#signal) granular pada mode [Zoneless](../../05-lampiran/glosarium.md#zoneless) Angular 22. Tujuannya agar Anda memahami mekanisme internal untuk mengendalikan [Stale closure](../../05-lampiran/glosarium.md#stale-closure), ukuran bundel, dan [INP](../../05-lampiran/glosarium.md#inp) di produksi.

---

## Tujuan pembelajaran

Setelah mempelajari modul ini, Anda mampu:

1. **Membandingkan** arsitektur penjadwalan dan unit pembaruan antara React Fiber, RSC di Next.js 16.5, dan Angular Signals dalam mode Zoneless.
2. **Menjelaskan** mengapa [Stale closure](../../05-lampiran/glosarium.md#stale-closure) mudah muncul di React Hooks namun minim pada pembacaan getter `signal()` di Angular.
3. **Mengevaluasi** trade-off CPU client, payload jaringan, biaya [Hydration](../../05-lampiran/glosarium.md#hydration), dan dampak [INP](../../05-lampiran/glosarium.md#inp) pada UI padat interaksi maupun berorientasi konten.
4. **Memilih** batas eksekusi dan strategi lokalisasi state yang tepat pada React 19.3 + Vite 8, Next.js 16.5, dan Angular 22.
5. **Merancang** ADR model reaktivitas yang selaras dengan perangkat pengguna dan realitas tim engineering.

---

## Konsep

### Masalah yang diselesaikan

Setiap aplikasi web menghadapi persoalan mendasar yang sama: ketika data berubah akibat interaksi pengguna, respons API, atau pesan WebSocket, bagaimana memperbarui DOM secara akurat tanpa membuang siklus CPU dan tanpa membebani pengembang dengan sinkronisasi manual?

Tiga baseline dalam buku ini menjawab persoalan tersebut dengan tiga filosofi berbeda:

- **React 19.3 + Vite 8** memodelkan UI sebagai fungsi murni dari state (`UI = f(state)`). Perubahan state menjadwalkan evaluasi ulang dari pemilik state ke bawah lewat [Fiber](../../05-lampiran/glosarium.md#fiber), lalu mengandalkan [Reconciliation](../../05-lampiran/glosarium.md#reconciliation) dan [React Compiler](../../05-lampiran/glosarium.md#react-compiler) untuk memangkas pekerjaan yang tidak perlu.
- **Next.js 16.5 (App Router)** memperluas model React melintasi jaringan. Pohon tanpa interaktivitas browser dieksekusi sekali di server sebagai [Server component](../../05-lampiran/glosarium.md#server-component), sedangkan state dan event handler dibatasi dalam [Client component](../../05-lampiran/glosarium.md#client-component) untuk menekan biaya parse dan [Hydration](../../05-lampiran/glosarium.md#hydration) JavaScript.
- **Angular 22 (Signals + Zoneless, `OnPush` default)** meninggalkan pemindaian menyeluruh berbasis `Zone.js` ([NgZone](../../05-lampiran/glosarium.md#ngzone)) menuju graf dependensi reaktif fine-grained. Perubahan [Signal](../../05-lampiran/glosarium.md#signal) hanya menandai view yang membacanya, menghilangkan pemeriksaan ulang subtree yang tidak relevan.

### Diagram alur pembaruan lintas model

Diagram berikut memetakan jalur dari perubahan state hingga browser menggambar frame berikutnya:

```mermaid
flowchart LR
    A["Event atau Data Baru"] --> B["React 19.3 (Fiber + Compiler)"]
    A --> C["Next.js 16.5 (RSC + Client Island)"]
    A --> D["Angular 22 (Signals + Zoneless)"]

    B --> B1["Render Phase: evaluasi ulang subtree"]
    B1 --> B2["Commit Phase: patch DOM minimal"]

    C --> C1["Mutasi Server: RSC render ulang di server"]
    C1 --> C2["Flight Payload di-merge tanpa buang state client"]
    C --> C3["Interaksi lokal: jalur Fiber di Client Island"]

    D --> D1["Push: tandai consumer dirty secara lazy"]
    D1 --> D2["Pull: evaluasi computed dan local view check"]
    D2 --> D3["Patch binding DOM terkait saja"]
```

React bekerja top-down per batas komponen. Next.js membelah pekerjaan secara spasial antara server dan browser. Angular berjalan langsung di sepanjang edge graf dependensi dari sumber data ke binding template terkait.

### React 19.3 Fiber dan React Compiler: snapshot top-down yang cerdas

[Fiber](../../05-lampiran/glosarium.md#fiber) membagi pembaruan menjadi dua fase tegas. Pertama, **render phase** membangun pohon elemen baru secara murni dan bersifat interruptible; scheduler React memetakan setiap pembaruan ke lane prioritas sehingga pekerjaan berat seperti memfilter ratusan baris dapat dijeda atau dibatalkan ketika pengguna mengetik lewat mekanisme [Concurrency](../../05-lampiran/glosarium.md#concurrency) seperti `useTransition` dan `useDeferredValue`. Kedua, **commit phase** menerapkan diff minimum ke DOM secara sinkron agar pengguna tidak pernah melihat tampilan yang setengah berubah.

Dulu, kelemahan model top-down memaksa pengembang menebak di mana harus menaruh `useMemo`, `useCallback`, dan `React.memo`. Pada React 19.3, [React Compiler](../../05-lampiran/glosarium.md#react-compiler) melakukan analisis aliran data statis saat build lalu menyisipkan cache memoization granular per ekspresi dan JSX selama kode mematuhi [Rules of React](../../05-lampiran/glosarium.md#rules-of-react). Komponen anak dengan props bernilai stabil otomatis di-skip tanpa boilerplate manual. Namun perlu dipahami bahwa compiler tidak mengubah arsitektur React menjadi fine-grained signal: komponen pemilik state tetap dieksekusi ulang penuh sebagai snapshot variabel lokal baru melalui mekanisme [Closure](../../05-lampiran/glosarium.md#closure). Apabila suatu komponen sengaja melanggar aturan kemurnian—misalnya memutasi objek props atau menulis variabel luar saat render—compiler akan mundur secara aman (bail out) pada komponen tersebut sehingga performanya kembali bergantung pada disiplin manual.

Selain itu, React 19.3 melengkapi model renderingnya dengan primitif asinkron seperti hook `use()` untuk membaca Promise atau Context secara deklaratif di dalam batas `<Suspense>`, serta [useOptimistic](../../05-lampiran/glosarium.md#use-optimistic) agar UI langsung menampilkan hasil aksi sementara permintaan jaringan berjalan di latar belakang. Kombinasi tersebut mengurangi kebutuhan sinkronisasi state loading manual yang dulu sering memicu cascading render.

```tsx
// React 19.3 + React Compiler — komponen pure tanpa useMemo manual
import { useState, useDeferredValue } from "react";

interface QueueSlot {
  id: string;
  label: string;
  remaining: number;
}

export function SlotBoard({ slots }: { slots: QueueSlot[] }) {
  const [keyword, setKeyword] = useState("");
  const deferredKeyword = useDeferredValue(keyword);

  const visibleSlots = slots.filter((slot) =>
    slot.label.toLowerCase().includes(deferredKeyword.toLowerCase())
  );

  return (
    <section>
      <input
        value={keyword}
        onChange={(e) => setKeyword(e.target.value)}
        placeholder="Cari loket atau jam..."
      />
      <p>Menampilkan {visibleSlots.length} slot</p>
      <ul>
        {visibleSlots.map((slot) => (
          <li key={slot.id}>
            {slot.label} — sisa {slot.remaining}
          </li>
        ))}
      </ul>
    </section>
  );
}
```

### Next.js 16.5 RSC: dua lingkungan, satu pohon komponen

[RSC](../../05-lampiran/glosarium.md#rsc) memindahkan sebagian pohon Fiber ke server. Di App Router, setiap file default-nya adalah [Server component](../../05-lampiran/glosarium.md#server-component) yang dapat mengambil data internal langsung tanpa membocorkan credential ke browser, men-serialize pohon hasilnya menjadi Flight payload, dan mengirimkannya lewat [Streaming SSR](../../05-lampiran/glosarium.md#streaming-ssr) tanpa menambah satu kilobyte pun kode komponen tersebut ke bundel JavaScript client.

Cabang yang membutuhkan state, hook browser, atau event handler ditandai direktif `"use client"`. Satu kesalahpahaman umum adalah menganggap [Client component](../../05-lampiran/glosarium.md#client-component) hanya berjalan di browser. Faktanya, pada permintaan awal, Client component tetap di-render menjadi HTML statis di server agar [LCP](../../05-lampiran/glosarium.md#lcp) cepat, lalu di-hydrate di browser agar menjadi interaktif. Segala nilai yang melintasi batas server ke client harus bersifat serializable—fungsi biasa, instance class kompleks, atau koneksi database tidak boleh diteruskan sebagai props langsung.

Lewat pola donut (slot `children`), Client component boleh membungkus Server component selama Server component tersebut dikirim sebagai props dari induk server, bukan di-import di dalam file `"use client"`. Pada Next.js 16.5, arsitektur ini diperkuat oleh Cache Components dan [PPR](../../05-lampiran/glosarium.md#ppr) untuk memadukan shell statis yang di-cache di CDN dengan lubang konten dinamis berbasis `<Suspense>` sehingga halaman terasa instan sekalipun ada bagian data personal yang harus di-fetch per request.

```mermaid
flowchart TD
    S["Server Tree: Layout + ProductSpecs (RSC)"] --> P["Flight Payload (Stream)"]
    S --> C["Client Island: AddToCartButton ('use client')"]
    C -. "slot children (RSC sudah ter-render)" .-> I["Server Card: ShippingEstimate"]
    P --> B["Browser Reconciliation tanpa buang state island"]
```

```tsx
// Next.js 16.5 App Router — app/produk/[slug]/page.tsx (Server Component)
import { Suspense } from "react";
import { AddToCartIsland } from "./add-to-cart-island";
import { SellerReviews } from "./seller-reviews";

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await fetchProductFromCatalog(slug);

  return (
    <article>
      <h1>{product.name}</h1>
      <AddToCartIsland productId={product.id} price={product.price} />
      <Suspense fallback={<p>Memuat ulasan terbaru...</p>}>
        <SellerReviews productId={product.id} />
      </Suspense>
    </article>
  );
}
```

Saat [Server actions](../../05-lampiran/glosarium.md#server-actions) atau `router.refresh()` selesai, server mengirim Flight payload terbaru yang di-merge React tanpa membuang state lokal di Client islands.

### Angular 22 Signals dan Zoneless: graf push-pull granular

[Change detection](../../05-lampiran/glosarium.md#change-detection) Angular kini beralih penuh dari `Zone.js` ke mode [Zoneless](../../05-lampiran/glosarium.md#zoneless) dengan `OnPush` default. Graf [Signal](../../05-lampiran/glosarium.md#signal) bekerja secara **push-pull**:

1. **Fase push:** `source.set(nilaiBaru)` yang lolos cek ketidaksamaan (`Object.is`) menandai consumer `computed()` dan view terkait sebagai dirty secara lazy tanpa langsung menghitung ulang.
2. **Fase pull:** `computed()` baru dievaluasi saat benar-benar dibaca oleh binding template atau efek aktif, lalu hasilnya di-memoize hingga dependensi berubah lagi.
3. **Glitch-free:** Pada diamond dependency (`A -> B`, `A -> C`, `B+C -> D`), consumer hanya melihat hasil akhir yang konsisten tanpa state setengah jadi.

```ts
// Angular 22 — Standalone, Signals, Zoneless, OnPush default
import { Component, computed, input, signal } from "@angular/core";

interface TxRow {
  id: string;
  amount: number;
}

@Component({
  selector: "fc-approval-row",
  template: `
    <tr>
      <td>{{ row().id }}</td>
      <td>{{ formattedAmount() }}</td>
      <td>
        <button type="button" (click)="toggleSelect()">
          {{ selected() ? "Dipilih" : "Pilih" }}
        </button>
      </td>
    </tr>
  `,
})
export class ApprovalRowComponent {
  readonly row = input.required<TxRow>();
  readonly selected = signal(false);

  readonly formattedAmount = computed(() =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
    }).format(this.row().amount)
  );

  toggleSelect(): void {
    this.selected.update((curr) => !curr);
  }
}
```

Klik tombol hanya menandai view `ApprovalRowComponent` tersebut sebagai dirty. Dalam mode Zoneless, scheduler internal Angular mendengarkan notifikasi eksplisit—pembacaan Signal di template, event listener template, `AsyncPipe`, `markForCheck()`, atau pembaruan input komponen—lalu menjalankan local view check hanya pada jalur menuju view tersebut tanpa memindai baris saudara. Apabila sebuah `effect()` perlu membaca signal lain tanpa mendaftarkannya sebagai dependensi reaktif, Angular menyediakan `untracked()` agar efek tidak ikut terpicu oleh perubahan yang tidak diinginkan.

Untuk derived state yang dapat di-override pengguna secara lokal (misalnya pilihan filter default yang ikut berubah saat parent mengganti kategori), Angular menyediakan [linkedSignal](../../05-lampiran/glosarium.md#linked-signal). Sementara untuk aliran event asinkron kompleks seperti WebSocket, HTTP race cancellation, atau debounce pencarian, Angular tetap mengandalkan interoperabilitas RxJS melalui `toSignal()` dan `toObservable()` sehingga masing-masing alat dipakai pada kekuatan terbaiknya. Pada sisi SSR, kombinasi [Non-destructive hydration](../../05-lampiran/glosarium.md#non-destructive-hydration), [Event replay](../../05-lampiran/glosarium.md#event-replay), [TransferState](../../05-lampiran/glosarium.md#transfer-state), dan [Incremental hydration](../../05-lampiran/glosarium.md#incremental-hydration) (`@defer (hydrate on viewport)`) memberi manfaat penundaan pengunduhan JavaScript serupa islands tanpa membelah model komponen menjadi dua lingkungan eksekusi.

### Tabel perbandingan arsitektural

| Dimensi | React 19.3 + Vite 8 | Next.js 16.5 (RSC) | Angular 22 (Signals) |
|---|---|---|---|
| **Model pembaruan** | Top-down snapshot (`UI = f(state)`). | Server render untuk RSC, Fiber di Client islands. | Graf push-pull granular ke binding terkait. |
| **Unit kerja minimum** | Satu komponen (dan subtree tanpa bail-out). | Route segment di server; Client component di browser. | Satu view lokal pembaca signal. |
| **Optimasi default** | Memoization build-time React Compiler + lanes Fiber. | Zero-JS RSC + streaming + [PPR](../../05-lampiran/glosarium.md#ppr). | `OnPush` default + local view check Zoneless. |
| **Risiko stale closure** | Sedang–tinggi bila dependensi hook keliru. | Sama di `"use client"`; nol di RSC. | Sangat rendah (getter selalu terbaru). |
| **Derived state** | Hitung di body render (di-cache compiler). | Di server untuk RSC; di body untuk Client. | `computed()` atau `linkedSignal()`. |
| **Kelebihan bundel & LCP** | Ringkas untuk SPA di belakang login. | Unggul untuk halaman publik & katalog SEO. | Tanpa `Zone.js` + `@defer` hydration. |
| **Tantangan produksi** | State ditaruh terlalu tinggi / melanggar Rules of React. | Waterfall data, serialisasi, kebocoran `"use client"`. | Interop RxJS vs Signals & disiplin immutability. |

### Stale closure, kesetaraan nilai, dan konsekuensi INP

Pada React, setiap render membentuk lexical scope baru. Jika `setInterval` atau listener WebSocket dibuat pada render pertama, closure menangkap snapshot variabel render tersebut dan menjadi usang kecuali diperbarui lewat array dependensi atau `useRef`. Pada Angular, `this.filter` adalah objek Signal tetap sehingga `this.filter()` selalu membaca nilai mutakhir.

```ts
// Pseudo-code, tidak untuk dijalankan
// Snapshot closure (React bila dependensi kosong) vs getter reaktif (Angular)

// 1. React Hook: `filter` terkunci pada render saat interval dibuat
const timerReact = setInterval(() => sendAuditLog(filter), 5000);

// 2. Angular Signal: getter () selalu mengembalikan nilai terkini
const timerAngular = setInterval(() => sendAuditLog(this.filter()), 5000);
```

Untuk deteksi perubahan, React dan Angular Signals sama-sama memakai [Referential equality](../../05-lampiran/glosarium.md#referential-equality) (`Object.is`) berbiaya `O(1)` ketimbang perbandingan mendalam `O(n)`. Karena itu [Immutability](../../05-lampiran/glosarium.md#immutability) wajib dijaga di ketiga ekosistem. Pada sisi [INP](../../05-lampiran/glosarium.md#inp), penyebab lonjakan yang paling sering ditemukan di lapangan berbeda di tiap stack:

- **React 19.3:** evaluasi subtree besar secara sinkron akibat state terlalu tinggi di pohon komponen, atau [Layout reflow](../../05-lampiran/glosarium.md#layout-reflow) karena ratusan node DOM berubah serentak tanpa `useDeferredValue` maupun [Virtualization](../../05-lampiran/glosarium.md#virtualization).
- **Next.js 16.5:** biaya hydration pada Client island yang terlalu gemuk serta round-trip server yang memblokir umpan balik visual karena tidak memakai [useOptimistic](../../05-lampiran/glosarium.md#use-optimistic).
- **Angular 22:** pembaruan ratusan pesan WebSocket per detik ke `signal()` tanpa mekanisme [Backpressure](../../05-lampiran/glosarium.md#backpressure) seperti `auditTime` atau `bufferTime`, yang tetap membebani tahap paint dan compositing browser.

Untuk mendiagnosis akar masalah tersebut secara objektif, hindari mengandalkan perkiraan semata. Gunakan panel Performance di Chrome DevTools untuk memeriksa Long Animation Frames (LoAF) yang mengurai apakah keterlambatan terjadi pada script execution, style/layout, atau paint, lalu padukan dengan [React DevTools Profiler](../../05-lampiran/glosarium.md#react-devtools-profiler) atau Angular DevTools flame graph untuk melihat komponen maupun view mana yang menyedot durasi terbesar.

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jaga [INP](../../05-lampiran/glosarium.md#inp) persentil ke-75 di bawah 200 ms pada perangkat pengguna nyata. Pada aplikasi berfrekuensi pembaruan tinggi (ticker kurs atau papan antrean live), lokalisasikan state ke komponen daun (React) atau `signal()` per baris (Angular), terapkan [Virtualization](../../05-lampiran/glosarium.md#virtualization) untuk daftar panjang, serta pasang [Backpressure](../../05-lampiran/glosarium.md#backpressure) agar update background tidak memblokir input.

1. **Colocation state dan batas komponen ramping:** Di React 19.3, taruh state sedekat mungkin dengan pemakainya agar fungsi induk tidak dievaluasi ulang tiap ketikan. Di Next.js 16.5, dorong `"use client"` ke komponen daun agar layout dan konten tetap menjadi [Server component](../../05-lampiran/glosarium.md#server-component). Di Angular 22, pecah tabel menjadi komponen baris standalone agar notifikasi dirty terisolasi.
2. **Derived state murni tanpa efek sinkronisasi:** Jangan menyalin nilai turunan lewat `useEffect` atau `effect()`. Hitung langsung saat render di React/Next.js, dan gunakan `computed()` atau `linkedSignal()` di Angular. Batasi efek hanya untuk jembatan menuju API eksternal seperti canvas, chart, atau `localStorage`.
3. **Immutability dan custom equality bila perlu:** Selalu buat referensi array/objek baru saat mengubah state. Jika polling JSON di Angular selalu menghasilkan referensi baru padahal isinya identik, pasang opsi `equal` khusus pada `signal()` agar `computed()` dan DOM tidak ikut terpicu.
4. **Kontrol payload lintas batas RSC:** Setiap props dari Server ke Client component di-serialize ke Flight payload HTML. Kirim DTO ringkas berisi field yang benar-benar di-render, bukan seluruh entitas database, serta gunakan `useOptimistic` untuk umpan balik instan saat mutasi server.
5. **Backpressure dan observabilitas rutin:** Pisahkan laju pesan WebSocket dari laju render DOM—pakai batching/`requestAnimationFrame` di React/Next.js atau `auditTime`/`bufferTime` + `toSignal()` di Angular. Lacak INP via [RUM](../../05-lampiran/glosarium.md#rum) dan audit rutin memakai [React DevTools Profiler](../../05-lampiran/glosarium.md#react-devtools-profiler) maupun Angular DevTools.
6. **Jaga kompatibilitas compiler dan mode strict:** Aktifkan lint rule React Compiler agar tidak ada mutasi saat render yang menyebabkan optimasi bail out diam-diam. Di Angular 22, hindari memanggil `markForCheck()` atau `detectChanges()` sebagai tambalan cepat; periksa apakah ada properti class biasa yang seharusnya sudah menjadi `signal()`.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Mengandalkan mutasi objek di tempat (in-place mutation) tanpa membuat referensi baru akan memutus deteksi perubahan pada `Object.is` di React maupun kesetaraan default `signal()` di Angular. Bug ini sering tampak acak karena UI baru ikut ter-render ketika state lain yang tidak terkait kebetulan berubah.

### 1. Mutasi langsung pada array atau objek state

**Salah:** Memanggil `items.push(newItem)` lalu mengirim referensi array yang sama ke `setItems(items)` atau `this.items.set(items)`.

```ts
// Pseudo-code, tidak untuk dijalankan
items.push(newItem);
setItems(items);        // Salah: Object.is(prev, next) === true
this.items.set(items);  // Salah: notifikasi dirty diabaikan
```

**Akibatnya:** DOM membeku dan cache React Compiler berpotensi menampilkan data usang.

**Benar:** Buat referensi baru secara immutable: `setItems((prev) => [...prev, newItem])` dan `this.items.update((prev) => [...prev, newItem])`.

### 2. Menyalin derived state lewat `useEffect` atau `effect()`

**Salah:** Menyimpan `filteredList` atau `totalAmount` sebagai state terpisah lalu menyinkronkannya di dalam `useEffect` atau `effect()`.

**Akibatnya:** Terjadi cascading render tambahan, frame sempat berkedip dengan nilai usang, dan di Angular muncul godaan memakai `allowSignalWrites` yang menandakan aliran data keliru.

**Benar:** Hitung langsung di body komponen React atau gunakan `computed()` / `linkedSignal()` di Angular 22.

### 3. Menaruh `"use client"` di root atau memicu `router.refresh()` untuk UI murni

**Salah:** Memberi direktif `"use client"` pada `layout.tsx` Next.js 16.5 hanya demi satu tombol toggle, atau memanggil `router.refresh()` saat membuka modal dan mengganti tab filter klien.

**Akibatnya:** Seluruh pohon impor ikut masuk ke bundel browser sehingga keuntungan zero-JS RSC hilang dan biaya hydration melonjak. Pemanggilan `router.refresh()` membuang round-trip jaringan serta menaikkan INP.

**Benar:** Isolasi interaksi di komponen daun Client component dan simpan state transien secara lokal; picu refresh server hanya ketika membutuhkan data otoritatif terbaru.

### 4. Menganggap React Compiler atau Zoneless menghapus kebutuhan virtualisasi dan backpressure

**Salah:** Me-render 5.000 baris transaksi langsung ke DOM atau mendorong ratusan event WebSocket per detik tanpa throttling karena merasa compiler dan Signals sudah cukup cepat.

**Akibatnya:** Browser tetap terbebani perhitungan layout, paint, dan compositing ribuan node DOM sehingga INP perangkat kelas menengah melampaui 500 ms.

**Benar:** Gabungkan [Virtualization](../../05-lampiran/glosarium.md#virtualization) atau pagination server dengan [Throttle](../../05-lampiran/glosarium.md#throttle) / `auditTime` sebelum state UI diperbarui.

---

## Di dunia nyata

Ketiga domain baseline menunjukkan bagaimana karakter beban kerja menentukan pilihan model reaktivitas:

- **AntreRapi Console (`PT Antre Rapi Nusantara`, `*.antrerapi.test`) — React 19.3 + Vite 8 + TypeScript 7.0 strict:** Digunakan staf klinik dan bank cabang dalam sesi panjang di belakang autentikasi tanpa kebutuhan SEO. Overhead server RSC tidak sebanding manfaatnya, sehingga tim memakai Fiber + `useDeferredValue` untuk filter ratusan slot jadwal dan `useOptimistic` saat memanggil nomor antrean. React Compiler menghapus banyak `useMemo`/`useCallback` manual sementara state tetap dilokalkan per loket.
- **NusaMarket (`PT Nusa Niaga Digital`, `*.nusamarket.test`) — Next.js 16.5 App Router + React 19.3 + TypeScript 7.0 strict:** Katalog e-commerce publik diakses jutaan pengguna melalui jaringan seluler yang tidak merata. Deskripsi produk, spesifikasi, dan breadcrumb tetap di Server component (nol JS ke browser), sedangkan varian SKU, tombol keranjang, dan chat penjual diisolasi sebagai Client islands dengan [Streaming SSR](../../05-lampiran/glosarium.md#streaming-ssr), Cache Components, dan `revalidateTag`.
- **FinCore Portal (`Bank Nusantara Digital`, `*.fincore.test`) — Angular 22 Standalone + Signals + Zoneless + TypeScript 6.0 strict:** Portal back-office ini menyajikan grid persetujuan transaksi dan kurs realtime. Mode Zoneless + `OnPush` default memastikan pembaruan satu sel hanya memeriksa view baris terkait. Stream WebSocket masuk lewat RxJS `auditTime(150)` sebelum mendorong snapshot immutable ke `signal()`, menjaga tombol Approve/Reject responsif di bawah 100 ms saat jam sibuk.

Di tim engineering Indonesia, tiga realitas lapangan ikut membentuk keputusan teknis:

1. **Perangkat kelas menengah dominan:** Penghematan JS dari RSC maupun eliminasi `Zone.js` dan `@defer` hydration terasa signifikan pada smartphone RAM terbatas dan koneksi 4G fluktuatif.
2. **Migrasi bertahap dari sistem lama:** Daripada rewrite serentak dari Angular `Zone.js` atau React 17/18, tim sebaiknya mengaktifkan lint React Compiler atau mengadopsi Signals secara inkremental pada rute dengan INP terburuk.
3. **Keseimbangan disiplin lintas senioritas:** Model snapshot React cepat dipahami oleh engineer baru namun rawan stale closure saat logika asinkron membesar; Signals sangat eksplisit tetapi menuntut batasan jelas kapan memakai RxJS untuk stream kompleks. Selain itu, banyak tim produk di Indonesia mengandalkan engineer lintas level pengalaman dalam siklus rilis mingguan yang ketat. Oleh karena itu, standar code review sederhana—seperti memeriksa penempatan `"use client"`, larangan derived state di efek, kewajiban immutability, dan target INP di pipeline pengujian—jauh lebih berdampak bagi stabilitas produksi daripada sekadar mengejar skor benchmark sintetis terbaru.

---

## Latihan

1. **`[Dasar]` Bedah closure snapshot vs getter Signal**  
   Buat sketsa timer hitung mundur 10 detik dengan tombol "Jeda" dan "Kirim Log Filter Saat Ini" pada React 19.3 dan Angular 22. Tandai satu baris berisiko [Stale closure](../../05-lampiran/glosarium.md#stale-closure) di React, lalu jelaskan mengapa Angular 22 tidak memerlukan array dependensi.
   - *Kriteria selesai:* Terdapat perbandingan berdampingan dua implementasi, penjelasan mekanisme snapshot vs getter sepanjang maksimal 2 paragraf, serta perbaikan React yang tidak mengirim filter usang setelah filter diubah dua kali.

2. **`[Menengah]` Refactor batas `"use client"` halaman produk**  
   Diberikan `page.tsx` Next.js 16.5 yang seluruhnya bertanda `"use client"` demi galeri dan tombol keranjang. Rancang ulang menjadi Server component utama dengan minimal dua Client islands ramping dan satu slot `children` Server component.
   - *Kriteria selesai:* Struktur file atau diagram menunjukkan pemisahan RSC vs `"use client"`, mencantumkan DTO serializable yang melintasi batas, dan memastikan tidak ada impor Server component langsung di dalam file `"use client"`.

3. **`[Menengah]` Rencana backpressure dan audit INP grid transaksi**  
   Untuk grid 1.000 baris transaksi yang menerima 40 pesan WebSocket/detik (pilih React 19.3 atau Angular 22), susun rencana optimasi tiga lapis: pembatasan DOM, peredaman stream, dan isolasi unit pembaruan.
   - *Kriteria selesai:* Rencana mencantumkan angka konkret (interval throttle/`auditTime` dan ukuran window virtualisasi), menjaga immutability pada update baris, serta menyebut alat profiling untuk membuktikan INP persentil ke-75 di bawah 200 ms.

4. **`[Tantangan]` Susun ADR pemilihan model reaktivitas**  
   Tulis [ADR](../../05-lampiran/glosarium.md#adr) 1–2 halaman bagi startup fintech di Jakarta yang membangun dashboard rekonsiliasi real-time sekaligus halaman pendaftaran merchant ramah SEO. Bandingkan satu stack tunggal terhadap arsitektur hibrida.
   - *Kriteria selesai:* ADR mencakup Konteks, minimal 3 opsi yang mewakili ketiga baseline, matriks trade-off (bundel, INP, stale closure, kompleksitas deploy, kesiapan hiring di Indonesia), Keputusan Akhir, dan mitigasi risikonya.

---

## Ringkasan

- **Tiga filosofi berbeda:** React 19.3 mengeksekusi ulang subtree berbasis snapshot dengan [Fiber](../../05-lampiran/glosarium.md#fiber) dan [React Compiler](../../05-lampiran/glosarium.md#react-compiler); Next.js 16.5 memisahkan [RSC](../../05-lampiran/glosarium.md#rsc) di server dari Client islands; Angular 22 memakai graf push-pull [Signal](../../05-lampiran/glosarium.md#signal) dalam mode [Zoneless](../../05-lampiran/glosarium.md#zoneless).
- **Compiler bukan Signal:** React Compiler mengotomatiskan memoization tanpa mengubah model mental eksekusi top-down berbasis closure.
- **`"use client"` tetap di-pre-render:** Direktif ini menandai batas bundel dan [Hydration](../../05-lampiran/glosarium.md#hydration), bukan CSR murni; dorong ke komponen daun.
- **Stale closure bersifat struktural:** Rentan muncul di hook React bila dependensi kurang, namun minim pada getter `signal()` di Angular.
- **Deteksi `O(1)` menuntut immutability:** Mutasi langsung mematahkan `Object.is` di React maupun Angular Signals.
- **INP melampaui framework:** [Virtualization](../../05-lampiran/glosarium.md#virtualization) dan [Backpressure](../../05-lampiran/glosarium.md#backpressure) tetap wajib untuk daftar besar dan stream cepat.
- **Pilih sesuai beban kerja:** RSC unggul untuk katalog publik; React + Vite pas untuk SPA internal panjang; Angular 22 Zoneless kuat untuk grid tabular granular.

---

## Referensi resmi

- [React Docs: Render and Commit](https://react.dev/learn/render-and-commit)
- [React Docs: React Compiler](https://react.dev/learn/react-compiler)
- [Next.js Docs: Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)
- [Next.js Docs: Caching and Revalidating](https://nextjs.org/docs/app/getting-started/caching-and-revalidating)
- [Angular Docs: Angular Signals](https://angular.dev/guide/signals)
- [Angular Docs: Zoneless Change Detection](https://angular.dev/guide/zoneless)
- [web.dev: Optimize Interaction to Next Paint (INP)](https://web.dev/articles/optimize-inp)
- [MDN Web Docs: Closures](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Closures)

---

**Navigasi:** [← P02 · Rosetta Stone: Pola UI & Kode](../P02-rosetta-stone-pola-ui-dan-kode-di-tiga-framework/README.md) · [Perbandingan](../README.md) · [Silabus](../../SILABUS.md) · [P04 · Routing, Data Fetching & Caching →](../P04-routing-data-fetching-dan-caching/README.md)
