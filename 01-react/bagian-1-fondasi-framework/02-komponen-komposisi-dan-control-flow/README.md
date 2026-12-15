# Modul 02 · Komponen, komposisi & control flow

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian I:** Fondasi framework · **Level:** Pemula · **Estimasi:** ±4 jam
>
> **Prasyarat:** [01 · Anatomi project & mental model rendering](../01-anatomi-project-dan-mental-model-rendering/README.md)

Di Modul 01 Anda telah melihat bahwa setiap komponen React adalah fungsi murni yang mengembalikan objek `ReactElement`. Ketika UI **AntreRapi Console** mulai menampung kartu antrean, kolom pencarian dengan tombol fokus cepat, tombol aksi di pojok kanan panel, serta pesan kosong saat hasil saring nihil, muncul tantangan desain berikutnya: **bagaimana merancang komponen agar tetap lentur tanpa menimbun puluhan prop boolean atau merusak state DOM saat daftar berubah?** Modul ini membedah kontrak `props` dan callback terketik, cara baru React 19 meneruskan `ref` langsung sebagai prop biasa tanpa `forwardRef`, pola komposisi `children`, slot props, serta render props, hingga teknik conditional dan list rendering dengan `key` stabil.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Merancang kontrak `props` dan callback handler yang terketik ketat, termasuk meneruskan `ref` langsung sebagai prop komponen di React 19 tanpa `forwardRef`.
2. Menerapkan komposisi `children`, named slot props (`actions`, `emptyState`), dan render props (`renderBadge`) guna mencegah komponen raksasa yang penuh konfigurasi kaku.
3. Mencegah bug klasik conditional rendering (`{count && ...}` mencetak angka `0`) menggunakan ekspresi boolean eksplisit atau operator ternary.
4. Memilih `key` stabil berbasis identitas domain untuk list rendering sehingga state DOM dan fokus input tidak pernah tertukar ketika daftar diurutkan ulang atau disisipi item baru.

## Konsep

### Masalah yang diselesaikan

Dalam pengembangan dashboard operasional, godaan terbesar bagi developer adalah membangun satu komponen serbaguna bernama `BookingCard` lalu menjejalkan prop seperti `showFilter`, `showEmptyIcon`, `badgeText`, `buttonLabel`, `hasBorder`, dan `inputRef`. Setiap kali tim desain meminta tombol sekunder di sebelah kotak cari, semua pemanggil lain harus menanggung tambahan prop baru yang tidak mereka pakai. Masalah kedua jauh lebih halus: saat daftar antrean menampilkan nol item yang menunggu, kode naif `{pendingCount && <Badge />}` justru mencetak angka `0` mentah di atas judul halaman, sementara memakai `key={index}` pada daftar menyebabkan catatan resepsionis pada baris pertama ikut berpindah ke pelanggan baru ketika ada booking VIP masuk di awal daftar.

### Props, callback props & `ref` langsung sebagai prop React 19

Komunikasi antar-komponen React mengalir satu arah dari komponen induk ke anak melalui `props` (bersifat read-only alias tidak boleh dimutasi oleh penerima). Untuk aksi dari anak ke induk—misalnya tombol Check-in pada baris daftar—komponen anak menerima callback prop seperti `onCheckIn: (bookingId: string) => void`.

Mulai **React 19**, Anda tidak perlu lagi membungkus komponen input dengan utilitas tambahan hanya untuk menyalurkan `ref` ke elemen `<input>` di dalamnya. `ref` kini adalah **prop biasa** (`readonly ref?: Ref<HTMLInputElement>`). Amati penerapannya pada `kode/src/components/search-input.tsx`:

```tsx
// File: src/components/search-input.tsx
import type { Ref } from 'react';

export interface SearchInputProps {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly placeholder?: string | undefined;
  readonly onChange: (nextValue: string) => void;
  readonly ref?: Ref<HTMLInputElement> | undefined;
}

export function SearchInput({
  id,
  label,
  value,
  placeholder = 'Cari nama pelanggan atau layanan...',
  onChange,
  ref,
}: SearchInputProps) {
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <input
        ref={ref}
        id={id}
        type="search"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
    </div>
  );
}
```

Perhatikan juga nilai default `placeholder = 'Cari nama pelanggan atau layanan...'` yang langsung ditulis memakai default parameter JavaScript modern—jelas, aman untuk inferensi TypeScript 7 (`exactOptionalPropertyTypes`), dan langsung berfungsi tanpa mekanisme tambahan.

Untuk alur data antar-komponen di UI **AntreRapi**, kita menerapkan pola **lifting state up**: state pencarian (`query`) dan daftar antrean (`items`) ditaruh di komponen induk terdekat yang membutuhkannya (`App`), lalu nilai saat ini dialirkan ke bawah lewat `props` sementara permintaan perubahan dialirkan ke atas melalui callback (`onChange`, `onCheckIn`). Dengan satu sumber kebenaran di induk, komponen kotak pencarian dan daftar baris antrean selalu sinkron sempurna dan jauh lebih mudah diuji secara terisolasi.

Pada komponen `SearchInput`, kita juga menerapkan pola **controlled input**: nilai kotak teks diikat langsung ke state `query` (`value={value}`) dan setiap ketikan memperbarui state melalui `onChange`. Sebaliknya, pada kolom catatan cepat per baris di `BookingList` kita memakai **uncontrolled input** tanpa `value` prop sehingga browser menyimpan teks lokal secara langsung di node DOM—itulah mengapa kestabilan `key={item.bookingId}` sangat krusial agar teks yang diketik resepsionis tidak berpindah pemilik. Terakhir, berhati-hatilah saat memakai prop spreading (`{...restProps}`) ke elemen HTML native karena atribut kustom non-HTML berisiko lolos ke DOM dan memicu peringatan React di console; selalu destrukturisasi prop secara eksplisit.

### Komposisi `children`, slot props & render props

Alih-alih membebani komponen wadah (`PanelLayout`) dengan pengetahuan tentang bagaimana cara mencari data atau bagaimana cara menata tombol aksi, kita membalik kendali melalui **komposisi**. Ada tiga variasi komposisi utama yang sering dipadukan di React:

| Teknik komposisi | Tipe prop TypeScript | Kapan digunakan | Keuntungan utama |
|---|---|---|---|
| **`children`** | `readonly children: ReactNode` | Konten utama di dalam wadah/panel/dialog | Pemanggil bebas menaruh subtree JSX apa pun tanpa diketahui induk |
| **Named slot props** | `readonly actions?: ReactNode` | Komponen butuh beberapa area tata letak terpisah | Menghindari puluhan prop boolean konfigurasi header/footer |
| **Render props** | `readonly renderBadge?: (item: BookingEntry) => ReactNode` | Induk mengatur iterasi/logika data, pemanggil mengatur tampilan tiap baris | Kustomisasi per-item tanpa memotong akses terhadap data lokal loop |

Kapan sebaiknya memilih slot prop dibanding render prop? Gunakan **named slot prop** (`actions?: ReactNode`, `emptyState: ReactNode`) apabila fragmen JSX tidak membutuhkan data internal milik komponen wadah—cukup dirakit langsung oleh pemanggil dan ditempelkan di slot tertentu. Gunakan **render prop** (`renderBadge?: (item: BookingEntry) => ReactNode`) hanya ketika pemanggil perlu mengustomisasi tampilan tiap item berdasarkan data atau state yang dikelola di dalam perulangan komponen anak (yang nantinya dapat juga diekstrak menjadi Custom Hook pada Modul 04).

Amati bagaimana `kode/src/components/panel-layout.tsx` menggabungkan `children` bersama slot props `actions` dan `emptyState`, serta conditional rendering aman untuk badge antrean:

```tsx
// File: src/components/panel-layout.tsx
import type { ReactNode } from 'react';

export interface PanelLayoutProps {
  readonly title: string;
  readonly pendingCount: number;
  readonly actions?: ReactNode | undefined;
  readonly emptyState: ReactNode;
  readonly isEmpty: boolean;
  readonly children: ReactNode;
}

export function PanelLayout({
  title,
  pendingCount,
  actions,
  emptyState,
  isEmpty,
  children,
}: PanelLayoutProps) {
  return (
    <section className="panel" aria-label={title}>
      <header className="panel-header">
        <div>
          <h1>{title}</h1>
          {pendingCount > 0 ? (
            <span data-testid="pending-badge">{pendingCount} antrean menunggu</span>
          ) : null}
        </div>
        {actions !== undefined ? <div>{actions}</div> : null}
      </header>
      {isEmpty ? emptyState : children}
    </section>
  );
}
```

### Conditional rendering aman (`0` vs ternary) & aturan `key` stabil

React mengabaikan nilai `false`, `true`, `null`, dan `undefined` ketika di-render di dalam ekspresi JSX `{...}`. Namun angka **`0` dan `NaN` dianggap nilai teks yang sah dan tetap dicetak ke DOM!** Jika Anda menulis `{pendingCount && <Badge />}`, saat `pendingCount` bernilai `0`, hasil ekspresi JavaScript short-circuit `0 && <Badge />` adalah `0`, sehingga huruf `0` langsung muncul di layar. Solusi terbaik ialah selalu menuliskan perbandingan boolean eksplisit memakai operator ternary (`pendingCount > 0 ? ... : null`). String kosong `""` di sebelah kiri `&&` juga sama berbahayanya di React Native dan mudah membingungkan pembaca kode, sehingga konversi eksplisit ke boolean (`items.length > 0`) adalah kebiasaan terbaik.

Untuk me-render array data menjadi daftar elemen dengan `.map()`, React **[Fiber](../../../05-lampiran/glosarium.md#fiber)** mengandalkan atribut **`key`** guna melacak setiap item di antara satu render ke render berikutnya:

```mermaid
flowchart LR
    OLD["Render Lama: key BK-101 (Input A), key BK-102 (Input B)"] -->|Sisipkan BK-100 di depan| DIFF["Fiber Cocokkan Key"]
    DIFF -->|Key BK-100 Baru| NEW["Buat DOM Baru untuk BK-100"]
    DIFF -->|Key BK-101 Cocok| KEEP["Pindahkan Input A milik BK-101 ke bawah"]
```

Bila kita memakai `key={index}`, indeks `0` pada render baru langsung dicocokkan dengan elemen indeks `0` lama sehingga state input DOM yang tidak terkontrol, posisi kursor, atau fokus tombol jatuh ke pelanggan yang salah! Gunakan selalu pengenal unik dan stabil milik data domain (seperti `booking.bookingId` pada `kode/src/components/booking-list.tsx`):

```tsx
// File: src/components/booking-list.tsx
import type { ReactNode } from 'react';

export interface BookingEntry {
  readonly bookingId: string;
  readonly customerName: string;
  readonly serviceName: string;
  readonly status: 'waiting' | 'checked-in';
}

export interface BookingListProps {
  readonly items: readonly BookingEntry[];
  readonly onCheckIn: (bookingId: string) => void;
  readonly renderBadge?: ((item: BookingEntry) => ReactNode) | undefined;
}

export function BookingList({ items, onCheckIn, renderBadge }: BookingListProps) {
  return (
    <ul>
      {items.map((item) => (
        <li key={item.bookingId} className="booking-row" data-booking-id={item.bookingId}>
          <div>
            <strong>{item.customerName}</strong> — {item.serviceName}{' '}
            {renderBadge !== undefined ? renderBadge(item) : null}
          </div>
          <div>
            <input
              type="text"
              aria-label={`Catatan resepsionis untuk ${item.customerName}`}
              placeholder="Catatan..."
            />{' '}
            {item.status === 'waiting' ? (
              <button type="button" onClick={() => onCheckIn(item.bookingId)}>
                Check-in
              </button>
            ) : (
              <span>Sudah check-in</span>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
```

### Legacy Bridge Note

Saat membaca codebase React 16–18 di proyek yang sudah berjalan lama, Anda akan bertemu dua sintaksis lama yang kini sudah disederhanakan pada React 19:

1. **`React.forwardRef`:** Dahulu, meneruskan `ref` ke Function Component mewajibkan pembungkus `forwardRef<HTMLInputElement, SearchInputProps>((props, ref) => ...)`. Di React 19, `forwardRef` tidak lagi dibutuhkan untuk komponen baru dan berencana dideprekasi di versi mendatang karena `ref` dapat didestrukturkan langsung bersama `props` lain.
2. **`Component.defaultProps`:** Pada Function Component, `defaultProps` telah dihapus dukungannya mulai React 19! Ganti selalu dengan default parameter di destrukturisasi fungsi (`placeholder = 'Cari...'`). Jika bertemu kode lama yang memakai `MyInput.defaultProps = { ... }`, segera pindahkan nilai default tersebut ke parameter fungsi saat merawat berkasnya.

## Praktik

Direktori `kode/` modul 02 mengimplementasikan panel antrean **AntreRapi Console** lengkap dengan fitur pencarian, tombol fokus menggunakan `ref` prop langsung React 19, komposisi `PanelLayout`, serta pengujian interaksi nyata memakai `@testing-library/user-event`.

### Langkah 1 · Amati cara `src/app.tsx` menyatukan `SearchInput`, `PanelLayout`, dan `BookingList`

Buka `kode/src/app.tsx` lalu perhatikan bagaimana komponen induk memegang state daftar antrean, mengirimkan `searchInputRef` ke prop `ref` milik `<SearchInput />` untuk tombol Fokus Cari, mengoper `emptyState` maupun `actions` sebagai slot JSX ke `<PanelLayout>`, serta meneruskan fungsi render kustom `renderBadge` ke `<BookingList>`:

```tsx
// File: src/app.tsx
import { useRef, useState } from 'react';
import { BookingList, type BookingEntry } from './components/booking-list.tsx';
import { PanelLayout } from './components/panel-layout.tsx';
import { SearchInput } from './components/search-input.tsx';

export const INITIAL_BOOKINGS: readonly BookingEntry[] = [
  { bookingId: 'BK-101', customerName: 'Siti Rahma', serviceName: 'Potong Rambut', status: 'waiting' },
  { bookingId: 'BK-102', customerName: 'Budi Santoso', serviceName: 'Creambath', status: 'waiting' },
];

export function App({ initialItems = INITIAL_BOOKINGS }: { readonly initialItems?: readonly BookingEntry[] }) {
  const [items, setItems] = useState<readonly BookingEntry[]>(initialItems);
  const [query, setQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  const filtered = items.filter((item) => {
    const q = query.trim().toLowerCase();
    return q.length === 0 || item.customerName.toLowerCase().includes(q) || item.serviceName.toLowerCase().includes(q);
  });
  const pendingCount = items.filter((item) => item.status === 'waiting').length;

  const handleCheckIn = (bookingId: string) => {
    setItems((prev) =>
      prev.map((entry) => (entry.bookingId === bookingId ? { ...entry, status: 'checked-in' } : entry)),
    );
  };

  return (
    <main>
      <PanelLayout
        title="Antrean Cabang Hari Ini"
        pendingCount={pendingCount}
        isEmpty={filtered.length === 0}
        actions={
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'end' }}>
            <SearchInput
              ref={searchInputRef}
              id="booking-search"
              label="Cari antrean"
              value={query}
              onChange={setQuery}
            />
            <button type="button" onClick={() => searchInputRef.current?.focus()}>
              Fokus Cari
            </button>
          </div>
        }
        emptyState={<p data-testid="empty-state">Tidak ada jadwal booking yang cocok.</p>}
      >
        <BookingList
          items={filtered}
          onCheckIn={handleCheckIn}
          renderBadge={(item) => <span>[{item.status === 'waiting' ? 'Menunggu' : 'Hadir'}]</span>}
        />
      </PanelLayout>
    </main>
  );
}
```

Amati pula berkas pengujian `kode/test/composition.test.tsx`: selain mengecek fokus via `ref` prop langsung dan memverifikasi nol kebocoran angka `0`, suite test memakai `@testing-library/user-event` (`user.type`, `user.click`) guna meniru urutan event nyata pengguna di browser alih-alih sekadar menembakkan event tunggal sintetik.

### Langkah 2 · Jalankan server pengembangan lokal dan uji di browser

```powershell
Set-Location .\01-react\bagian-1-fondasi-framework\02-komponen-komposisi-dan-control-flow\kode
pnpm install
pnpm run dev
```

Cobalah skenario interaksi berikut di browser:
1. Klik tombol **Fokus Cari** → kursor langsung masuk ke kolom input pencarian.
2. Ketik nama yang tidak ada lalu amati slot `emptyState` tampil bersih menggantikan daftar.
3. Kosongkan kolom cari lalu klik tombol **Check-in** pada seluruh baris hingga `pendingCount === 0` dan pastikan tidak ada angka `0` bocor di bagian header.

### Langkah 3 · Eksekusi typecheck, build production, Vitest, dan `uji.ps1`

```powershell
pnpm run typecheck
pnpm run build
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan: kompilasi TypeScript strict, bundling Vite 8, unit test interaksi `@testing-library/user-event`, serta empat latihan solusi lulus dengan penutup:

```text
SEMUA LULUS (7/7 pemeriksaan Modul 02 React).
```

## Konvensi & best practice production

- **Gunakan komposisi slot `ReactNode` untuk menghindari komponen monolitik:** Bila sebuah komponen UI mulai memiliki lebih dari 7 prop konfigurasi visual (`leftIcon`, `rightButtonText`, `onRightClick`), segera ubah menjadi slot prop seperti `actions?: ReactNode` agar komponen tetap ramping.
- **Jangan pernah membungkus komponen baru dengan `forwardRef` di React 19:** Terima `ref?: Ref<HTMLElement>` secara langsung pada definisi interface props sehingga pemanggilan dan inspeksi tipe TypeScript menjadi lebih bersih.
- **Kunci nilai `key` di dalam `.map()` ke ID unik data bisnis:** Bila suatu data daftar statis kebetulan belum memiliki ID dari backend, bentuk kunci komposit deterministik yang unik atau perbaiki kontrak API agar setiap entitas punya ID stabil, bukan mengandalkan `index` array ataupun `Math.random()`.
- **Hindari mendeklarasikan definisi komponen baru di dalam tubuh komponen lain:** Mendefinisikan `function RowBadge()` di dalam komponen `App()` akan membuat referensi tipe fungsi baru pada setiap render sehingga Fiber membongkar lalu memasang ulang seluruh subtree DOM di bawahnya dan menghancurkan state lokal maupun fokus keyboard.
- **Selalu pasangkan `<label htmlFor={id}>` pada komponen input kustom:** Memungkinkan pengujian memakai `screen.getByLabelText(...)` sekaligus memenuhi standar aksesibilitas WCAG 2.2 AA yang telah dipelajari pada Modul F02.

> [!IMPORTANT]
> **Di production:** menggunakan `key={Math.random()}` atau `key={crypto.randomUUID()}` di dalam `.map()` adalah bug performa dan UX fatal! Karena nilai `key` selalu baru di setiap pemanggilan render, React dipaksa menghancurkan seluruh node DOM baris lama dan membangun ulang node DOM baru dari awal—menghapus nilai input pengguna yang sedang mengetik serta memutus fokus pembaca layar dan animasi CSS.

## Kesalahan umum (anti-pattern)

### 1. Memakai short-circuit `{count && ...}` pada nilai numerik

Menulis ekspresi `&&` langsung dengan angka di kiri sangat sering menghasilkan artefak `'0'` nyasar di layar UI:

```tsx
// File: src/components/panel-layout.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
function BrokenHeader({ pendingCount }: { pendingCount: number }) {
  return (
    <div>
      <h1>Antrean</h1>
      {pendingCount && <span>{pendingCount} menunggu</span>}
    </div>
  );
}
```

Akibatnya: ketika `pendingCount` bernilai `0`, layar justru menampilkan `Antrean0` kepada pengguna!

Perbaikannya: ubah sisi kiri menjadi boolean eksplisit atau gunakan ternary (`pendingCount > 0 ? <span>...</span> : null`) seperti pada `kode/src/components/panel-layout.tsx`. Tim profesional sering pula menyalakan aturan linter `react/jsx-no-leaked-render` supaya ekspresi short-circuit non-boolean langsung gagal di CI sebelum PR masuk.

### 2. Menggunakan `key={index}` pada daftar yang dapat disisipi, di-filter, atau diurutkan ulang

Memakai posisi indeks array sebagai `key` tampak tidak berbahaya selama daftar statis, namun merusak asosiasi DOM begitu daftar berubah:

```tsx
// File: src/components/booking-list.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
function BrokenList({ items }: { items: { bookingId: string; customerName: string }[] }) {
  return (
    <ul>
      {items.map((item, index) => (
        <li key={index}>
          <span>{item.customerName}</span>
          <input type="text" />
        </li>
      ))}
    </ul>
  );
}
```

Akibatnya: jika item baru disisipkan di posisi indeks `0`, teks yang sudah diketik resepsionis pada input baris pertama berpindah menempel pada pelanggan baru tersebut.

Perbaikannya: gunakan selalu `key={item.bookingId}` agar identitas setiap elemen daftar terikat ke entitas bisnisnya.

> [!WARNING]
> **Jebakan:** di proyek React 19 dengan `tsconfig.json` ketat (`exactOptionalPropertyTypes: true`), meneruskan `ref={undefined}` ke properti bertipe `ref?: RefObject<HTMLInputElement>` tanpa menyertakan `| undefined` atau `Ref<HTMLInputElement>` dari `'react'` dapat ditolak compiler! Gunakan tipe `readonly ref?: Ref<HTMLInputElement>` dan `aria-describedby={hasError ? errorId : undefined}` dengan aman sesuai definisi `@types/react` 19.3.

## Di dunia nyata

- **Konsol resepsionis multi-cabang (`AntreRapi`):** Komponen `PanelLayout` dan `SearchInput` berbasis React 19 `ref` prop langsung memungkinkan satu kerangka panel dipakai ulang lintas halaman antrean harian, daftar staf, dan riwayat pembayaran dengan slot aksi berbeda tanpa prop drilling.
- **Tabel dinamis pada aplikasi SaaS B2B:** Penetapan aturan linter melarang `react/no-array-index-key` pada seluruh daftar interaktif menyelamatkan operator gudang dari salah mengetik catatan pengiriman saat baris pesanan baru masuk secara real-time di urutan teratas.

## Latihan

Empat latihan di bawah tersedia lengkap dengan implementasi referensi dan unit test **Vitest 5** pada `solusi/latihan-1` hingga `solusi/latihan-4`. Selesaikan secara mandiri terlebih dahulu sebelum memeriksa jawaban.

1. **[Dasar] Memperbaiki Kebocoran Angka `0` di Conditional Rendering (`solusi/latihan-1`)**: perbaiki komponen `QueueBadge` di `src/queue-badge.tsx` agar saat `pendingCount === 0` tidak mencetak karakter `'0'` ke DOM.
   - *Kriteria selesai:* `tsc --noEmit` dan `vitest run` di `solusi/latihan-1` membuktikan `pendingCount={0}` hanya me-render nama outlet tanpa badge maupun angka `0`.
2. **[Menengah] Input Aksesibel dengan `ref` Prop Langsung React 19 (`solusi/latihan-2`)**: bangun `FocusableField` di `src/focusable-field.tsx` yang menerima `ref?: Ref<HTMLInputElement>` langsung tanpa `forwardRef`, serta menghubungkan `aria-invalid` dan `aria-describedby` saat `errorMessage` terisi.
   - *Kriteria selesai:* test `solusi/latihan-2` berhasil memanggil `.focus()` lewat `createRef` dan memverifikasi atribut aksesibilitas pesan error.
3. **[Menengah] Komposisi `DataCard` Memakai Slot Props (`solusi/latihan-3`)**: rancang `DataCard` pada `src/data-card.tsx` yang memadukan `children`, slot `toolbar?: ReactNode`, dan `emptyFallback: ReactNode` tanpa membocorkan detail anak ke wadah.
   - *Kriteria selesai:* test `solusi/latihan-3` lolos memverifikasi tombol `toolbar` tampil dan `emptyFallback` menggantikan `children` saat `isEmpty={true}`.
4. **[Tantangan] Kestabilan State Input Daftar dengan `key` Unik (`solusi/latihan-4`)**: bangun `ReorderableQueue` di `src/reorderable-queue.tsx` yang memakai `key={booking.bookingId}` agar nilai input catatan tetap melekat ke pelanggan yang sama setelah booking VIP baru disisipkan ke indeks `0`.
   - *Kriteria selesai:* test `@testing-library/user-event` di `solusi/latihan-4` membuktikan teks `'Alergi parfum'` tetap menempel pada input milik Rina setelah item VIP masuk di urutan pertama.

## Ringkasan

- Gunakan **React 19 `ref` sebagai prop biasa** (`ref?: Ref<HTMLInputElement>`) dan **default parameter JS** untuk menggantikan `forwardRef` dan `defaultProps` warisan.
- Rancang komponen UI yang fleksibel menggunakan komposisi **`children`**, **named slot props**, dan **render props** alih-alih menimbun puluhan prop boolean.
- Selalu gunakan perbandingan boolean eksplisit atau ternary (`count > 0 ? ... : null`) di JSX agar angka `0` tidak pernah ikut ter-render ke layar.
- Ikatkan `key` list rendering ke pengenal bisnis unik (`item.bookingId`), jangan pernah memakai indeks array untuk daftar dinamis maupun nilai acak per render.

## Referensi resmi

- [React Docs · Passing Props to a Component & `ref` in React 19](https://react.dev/blog/2024/12/05/react-19#ref-as-a-prop)
- [React Docs · Conditional Rendering](https://react.dev/learn/conditional-rendering)
- [React Docs · Rendering Lists & Keeping Keys Stable](https://react.dev/learn/rendering-lists)
- [Testing Library · User Event (`@testing-library/user-event`)](https://testing-library.com/docs/user-event/intro/)

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M1):

- [ ] Seluruh komponen input form & filter memakai `ref` sebagai prop React 19 dengan `<label htmlFor>` aksesibel tanpa `forwardRef`.
- [ ] Daftar staf, layanan, dan jadwal booking di konsol menggunakan komposisi slot layout serta `key` ID domain unik tanpa kebocoran angka `0` saat filter kosong.

---

← [01 · Anatomi project & mental model rendering](../01-anatomi-project-dan-mental-model-rendering/README.md) · [Bagian I](../README.md) · [Silabus](../../../SILABUS.md) · [03 · Reactivity, lifecycle & side effect](../03-reactivity-lifecycle-dan-side-effect/README.md) →
