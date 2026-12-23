# Modul 02 · Komponen, komposisi & control flow

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian I:** Fondasi framework · **Level:** Pemula · **Estimasi:** ±4 jam
>
> **Prasyarat:** [01 · Anatomi project & mental model rendering](../01-anatomi-project-dan-mental-model-rendering/README.md)

Di Modul 01 Anda telah melihat bahwa komponen React adalah fungsi murni yang mengembalikan objek `ReactElement`, dan mesin [Fiber](../../../05-lampiran/glosarium.md#fiber) menghitung perubahan DOM minimal darinya. Saat UI **AntreRapi Console** menampung kartu antrean, kolom pencarian dengan fokus cepat, area aksi panel, status kosong, dan catatan per pelanggan, muncul tantangan utama: merancang kontrak antar-komponen agar tetap lentur tanpa menimbun puluhan prop boolean atau merusak state DOM saat daftar berubah. Modul ini membahas alur data satu arah lewat `props`, `ref` langsung sebagai prop React 19 tanpa `forwardRef`, komposisi (`children`, slot props, render props), conditional rendering aman, serta `key` stabil untuk list rendering.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Merancang kontrak `props` dan callback handler read-only di TypeScript 7, termasuk mendukung `exactOptionalPropertyTypes: true` dan meneruskan `ref` langsung sebagai prop React 19 tanpa `forwardRef`.
2. Membedakan trade-off `children`, named slot props (`actions`, `emptyState`), dan render props (`renderBadge`) untuk mencegah prop explosion maupun prop drilling.
3. Mengombinasikan lifting state up, penghitungan [derived state](../../../05-lampiran/glosarium.md#derived-state) saat render, dan pemilihan tepat antara [controlled vs uncontrolled](../../../05-lampiran/glosarium.md#controlled-vs-uncontrolled) input.
4. Mencegah kebocoran angka `0` atau `NaN` dari ekspresi short-circuit `&&` dengan perbandingan boolean eksplisit dan operator ternary.
5. Memilih `key` stabil berbasis identitas domain agar [reconciliation](../../../05-lampiran/glosarium.md#reconciliation) Fiber mempertahankan node DOM, nilai input lokal, dan fokus saat daftar berubah.
6. Menguji fokus via `ref`, state kosong, dan kestabilan `key` menggunakan Vitest 5 serta `@testing-library/user-event` di `happy-dom`.

## Konsep

### Masalah yang diselesaikan

Pada konsol multi-tenant seperti **AntreRapi Console** (misalnya `kemang.antrerapi.test` atau `dago.antrerapi.test`), dua masalah arsitektural cepat muncul saat UI bertumbuh. Pertama adalah **prop explosion dan kopling kaku**: satu komponen `BookingCard` ditumpuki prop seperti `showFilter`, `showSearchButton`, `searchButtonLabel`, `showEmptyIcon`, `badgeText`, `hasBorder`, dan `inputRef`. Tiap permintaan tombol baru memaksa seluruh pemanggil menanggung kontrak prop yang tidak mereka pakai.

Masalah kedua tidak terdeteksi TypeScript dan baru tampak saat runtime: saat antrean kosong, `{pendingCount && <Badge />}` mencetak judul `Antrean Cabang Hari Ini0`. Sementara itu, saat resepsionis mengetik catatan `"Minta kapster Andi"` di baris pertama lalu booking VIP masuk di indeks `0`, penggunaan `key={index}` membuat catatan lama menempel pada pelanggan baru. Keduanya berakar dari kepemilikan UI (komposisi), tipe nilai JSX, dan identitas node di mesin rekonsiliasi.

### Kontrak props, aliran data satu arah, dan `ref` langsung di React 19

Data React mengalir satu arah dari induk ke anak lewat `props` yang bersifat **read-only**. Aturan ini menjaga [Rules of React](../../../05-lampiran/glosarium.md#rules-of-react) agar fase render murni dan idempotent: input sama selalu menghasilkan deskripsi elemen sama tanpa efek samping. Untuk melapor aksi ke induk (misalnya tombol Check-in), anak memanggil callback prop seperti `onCheckIn: (bookingId: string) => void`. Data turun lewat props, niat perubahan naik lewat callback.

Di TypeScript 7, penanda `readonly` (termasuk `readonly BookingEntry[]`) mencegah mutasi tak sengaja seperti `.push()` atau `.sort()` saat render. Proyek `kode/` juga mengaktifkan `exactOptionalPropertyTypes: true` yang membedakan prop **tidak dikirim** dengan prop **bernilai `undefined`**. Karena itu, prop opsional yang dapat menerima ekspresi kondisional harus ditulis eksplisit seperti `readonly placeholder?: string | undefined`.

Mulai **React 19**, **`ref` adalah prop biasa**—tidak perlu lagi membungkus Function Component dengan `React.forwardRef`. Anda cukup menulis `readonly ref?: Ref<HTMLInputElement> | undefined` pada interface props, melakukan destrukturisasi `ref`, lalu meneruskannya ke `<input ref={ref} />`. Nilai default prop juga cukup memakai default parameter JavaScript (`placeholder = 'Cari nama pelanggan atau layanan...'`). Amati `kode/src/components/search-input.tsx`:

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

Dua detail penting di `SearchInput`: pertama, `event.currentTarget.value` menjamin tipe `string` langsung pada elemen `<input>` tanpa casting (berbeda dengan `event.target`). Kedua, hindari prop spreading `{...props}` agar prop non-HTML tidak bocor ke DOM dan memicu peringatan runtime React.

### Lifting state up, derived state, dan controlled vs uncontrolled input

Pola **lifting state up** menempatkan state pada **common ancestor terdekat** yang membutuhkannya. Di **AntreRapi Console**, `query` dan `items` tinggal di `App` agar `SearchInput` dan `BookingList` selalu sinkron lewat satu sumber kebenaran: `SearchInput` menerima `query` dan `onChange`, sedangkan `BookingList` menerima `filtered` dan `onCheckIn`.

Nilai `filtered` dan `pendingCount` **tidak disimpan di `useState` terpisah**. Keduanya adalah **derived state** yang dihitung deterministik langsung saat render. Menyalin hasil saringan ke state lain menciptakan risiko desinkronisasi saat status booking berubah lewat Check-in. Untuk puluhan hingga ratusan jadwal harian, `.filter()` berjalan sangat cepat dan jauh lebih aman dibanding state bayangan.

Modul ini juga memperlihatkan perbedaan **controlled input** vs **uncontrolled input**:

- **`SearchInput` (controlled):** `value={value}` mengikat tampilan ke state `query`. Tiap ketikan memicu `onChange` dan langsung menyaring daftar. Gunakan pola ini saat butuh validasi atau reaksi instan per karakter.
- **Catatan di `BookingList` (uncontrolled):** `<input type="text">` tidak memiliki `value`, sehingga browser menyimpan teks langsung di node DOM tanpa me-render ulang seluruh daftar tiap huruf. Trade-off-nya: **identitas node DOM bergantung penuh pada stabilitas `key`**. Jika `key` salah, teks catatan bisa hilang atau berpindah pemilik.

Aliran data dan event antar-komponen di modul ini dapat divisualisasikan sebagai siklus satu arah berikut:

```mermaid
flowchart TD
    APP["App (Owner state: items, query, searchInputRef)"]
    DERIVED["Derived state saat render: filtered & pendingCount"]
    PANEL["PanelLayout (slots: actions, emptyState, children)"]
    SEARCH["SearchInput (controlled input + ref prop)"]
    LIST["BookingList (key: item.bookingId + uncontrolled catatan)"]

    APP --> DERIVED
    APP --> PANEL
    DERIVED --> PANEL
    PANEL --> SEARCH
    PANEL --> LIST
    SEARCH -.->|"onChange(nextValue)"| APP
    LIST -.->|"onCheckIn(bookingId)"| APP
```

Meski `<SearchInput />` tampil di dalam `<header>` milik `PanelLayout`, `PanelLayout` tidak mengetahui `query` maupun `searchInputRef`—hasil dari komposisi di bawah ini.

### Komposisi UI: `children`, named slot props, dan render props

React mendorong **inversion of control** melalui komposisi: komponen wadah menyediakan ruang berstandar jelas tanpa perlu tahu detail domain anaknya. Ini memutus **prop drilling** dan menjaga API komponen tetap ringkas.

| Teknik komposisi | Tipe TypeScript | Kapan dipilih | Trade-off utama |
|---|---|---|---|
| **`children`** | `readonly children: ReactNode` | Satu area konten utama di panel/kartu/modal | Alami di JSX; terbatas untuk banyak area |
| **Named slot props** | `readonly actions?: ReactNode \| undefined` | Beberapa area terpisah (header toolbar, empty state) | Bebas prop kaku; state tetap di pemanggil |
| **Render props** | `readonly renderBadge?: ((item: BookingEntry) => ReactNode) \| undefined` | Anak mengatur iterasi, pemanggil mengatur tampilan tiap item | Fleksibel per-baris; sintaksis sedikit panjang |

Aturan memilihnya sederhana: gunakan **named slot prop** bila fragmen JSX tidak memerlukan data internal komponen anak (`actions`, `emptyState` pada `PanelLayout`). Gunakan **render prop** hanya bila tampilan membutuhkan data lokal perulangan atau state anak (`item` di dalam `BookingList`).

Gunakan tipe `ReactNode` (bukan `JSX.Element`) karena ia mencakup elemen JSX, string, angka, array, `null`, `undefined`, dan boolean sehingga kompatibel dengan conditional rendering. Amati `kode/src/components/panel-layout.tsx`:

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

Trade-off-nya: komponen pemanggil (`App`) sedikit lebih panjang dibanding satu tag monolitik. Namun sebagai gantinya, halaman "Riwayat Transaksi" dapat memakai ulang `PanelLayout` dengan pemilih tanggal dan tombol unduh CSV di slot `actions` tanpa menyentuh `panel-layout.tsx`.

### Conditional rendering aman dan semantik falsy di JSX

React memperlakukan nilai **falsy** JavaScript secara berbeda di dalam `{...}`:

| Nilai ekspresi JSX | Output DOM | Alasan |
|---|---|---|
| `false` / `true` | Kosong | Boolean diabaikan |
| `null` / `undefined` | Kosong | Penanda eksplisit tanpa elemen |
| `0` / `NaN` | Teks `"0"` / `"NaN"` | Tipe `number` dianggap teks valid |
| `""` | Kosong di web | Aman di web, berisiko error di React Native |

Karena operator `&&` mengembalikan operan kiri saat falsy, `{pendingCount && <span>...</span>}` langsung mencetak angka `0` ketika `pendingCount === 0`. Biasakan menulis perbandingan boolean eksplisit dengan operator ternary:

```tsx
// Contoh ilustratif: perbandingan pola conditional rendering
{pendingCount > 0 ? <span>{pendingCount} antrean menunggu</span> : null}
{actions !== undefined ? <div>{actions}</div> : null}
{isEmpty ? emptyState : children}
```

Untuk slot `ReactNode`, perbandingan `actions !== undefined` juga aman bila pemanggil mengirim angka atau teks valid. Untuk banyak status booking (misalnya `'waiting'`, `'checked-in'`, `'cancelled'`), gunakan lookup object bertipe `Record<BookingStatus, string>` agar JSX bebas ternary bersarang.

### Rekonsiliasi daftar, algoritma diffing Fiber, dan aturan `key` stabil

Saat me-render array via `.map()`, [reconciliation](../../../05-lampiran/glosarium.md#reconciliation) [Fiber](../../../05-lampiran/glosarium.md#fiber) memakai **`key`** untuk mencocokkan elemen render lama dan baru. `key` cukup unik di antara sibling dalam satu daftar, dan React tidak meneruskannya sebagai prop ke anak—ID domain tetap harus dikirim eksplisit bila dipakai handler.

Diagram berikut menunjukkan apa yang terjadi saat `BK-100` disisipkan di indeks `0`:

```mermaid
flowchart LR
    OLD["Render Lama: BK-101 (Input Siti), BK-102 (Input Budi)"] -->|"Sisipkan BK-100 di indeks 0"| DIFF["Fiber Cocokkan Key"]
    DIFF -->|"key BK-100 tidak ada sebelumnya"| NEW["Buat DOM dan state baru untuk BK-100"]
    DIFF -->|"key BK-101 cocok di indeks 1"| KEEP1["Pertahankan DOM dan catatan Input Siti"]
    DIFF -->|"key BK-102 cocok di indeks 2"| KEEP2["Pertahankan DOM dan catatan Input Budi"]
```

Dengan `key={item.bookingId}`, Fiber memindahkan node `<input>` Siti beserta catatannya ke indeks `1`. Sebaliknya, `key={index}` mencocokkan indeks `0` lama (`Siti`) dengan `BK-100`, sehingga catatan `"Minta kapster Andi"` diam-diam menempel pada pelanggan baru. Anda juga dapat memanfaatkan `key` untuk me-reset form editor saat pengguna berpindah item (misalnya `<BookingNoteForm key={selectedBookingId} />`) tanpa `useEffect`, tetapi jangan pernah memakai `Math.random()` atau UUID baru per render karena hal itu menghancurkan subtree DOM setiap kali state berubah. Lihat implementasinya di `kode/src/components/booking-list.tsx`:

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

Di codebase React 16–18, Anda akan sering menjumpai empat pola warisan yang kini digantikan oleh React 19 dan TypeScript 7:

1. **`React.forwardRef` → `ref` prop biasa:** Pembungkus `forwardRef<HTMLInputElement, Props>((props, ref) => ...)` mengacaukan inferensi generik dan menambah nesting DevTools. Di React 19, `ref` didestrukturisasi langsung sebagai prop biasa dan `forwardRef` direncanakan dideprekasi.
2. **`Component.defaultProps` → default parameter:** Dukungan `defaultProps` pada Function Component telah **dihapus di React 19**. Pindahkan nilai default langsung ke parameter fungsi (`placeholder = 'Cari...'`).
3. **`prop-types` → TypeScript:** Pengecekan runtime `propTypes` pada Function Component diabaikan di React 19. Validasi kontrak internal ditangani TypeScript saat kompilasi; payload API/form eksternal divalidasi di boundary memakai schema validator.
4. **Class Component & string refs:** Pola `class BookingList extends React.Component` dengan `componentDidMount` dan binding manual `this` sebaiknya di-refactor bertahap per leaf component menjadi Function Component terketik sambil menjaga test perilaku tetap hijau.

## Praktik

Direktori `kode/` menjalankan layar **Antrean Cabang Hari Ini** pada stack React 19.3.1, Vite 8.4.2, TypeScript 7.0.2 strict, Vitest 5.1.2, dan `@testing-library/user-event` 14.6.15.

### Langkah 1 · Memeriksa arsitektur proyek dan konfigurasi TypeScript 7

Periksa `kode/package.json` (`typecheck`, `build`, `test`) dan `kode/tsconfig.json`. Konfigurasi compiler mengaktifkan `exactOptionalPropertyTypes: true`, `verbatimModuleSyntax: true` (mewajibkan `import type`), `erasableSyntaxOnly: true`, dan `noUncheckedIndexedAccess: true`. Entry point `kode/src/main.tsx` memasang `<App />` dengan `createRoot` dan `StrictMode` (tanpa `ReactDOM.render`).

Empat berkas utama di `src/` memiliki tanggung jawab jelas:

- `src/components/search-input.tsx`: controlled input dengan `ref` prop langsung React 19 dan `<label htmlFor>`.
- `src/components/panel-layout.tsx`: wadah komposisi dengan slot `actions`, `emptyState`, `children`, dan ternary aman.
- `src/components/booking-list.tsx`: daftar baris ber-`key={item.bookingId}`, uncontrolled catatan, dan render prop `renderBadge`.
- `src/app.tsx`: pemilik state (`items`, `query`, `searchInputRef`) yang merakit seluruh komponen.

### Langkah 2 · Menyatukan komponen melalui `src/app.tsx`

Buka `kode/src/app.tsx` dan telusuri bagaimana komponen induk mengoordinasikan aliran data satu arah tanpa memuat detail markup baris maupun struktur header panel:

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

Perhatikan beberapa keputusan desain penting pada berkas ini. Pertama, `App` menerima prop opsional `initialItems = INITIAL_BOOKINGS` sehingga test otomatis dapat langsung menyuntikkan skenario antrean yang seluruhnya sudah check-in (`pendingCount === 0`) tanpa melakukan mock module rumit. Kedua, `handleCheckIn` menggunakan bentuk pembaruan fungsional `setItems((prev) => prev.map(...))` untuk menghasilkan array dan objek baru secara immutable tanpa memutasi `entry` lama. Ketiga, `<SearchInput ref={searchInputRef} ... />` dan tombol **Fokus Cari** dirakit langsung di dalam slot `actions` milik `PanelLayout`, sehingga `searchInputRef` tidak pernah bocor sebagai prop milik komponen wadah.

### Langkah 3 · Memverifikasi interaksi nyata lewat `test/composition.test.tsx`

Buka `kode/test/composition.test.tsx` untuk melihat cara menguji perilaku dari sudut pandang pengguna menggunakan `@testing-library/user-event`, bukan detail implementasi internal state React:

```tsx
// File: test/composition.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { App, INITIAL_BOOKINGS } from '../src/app.tsx';
import { BookingList } from '../src/components/booking-list.tsx';

afterEach(() => {
  cleanup();
});

describe('Modul 02 React · Komposisi, ref prop React 19 & Control Flow', () => {
  it('meneruskan ref langsung sebagai prop tanpa forwardRef dan memfilter dengan aman', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Fokus Cari' }));
    const searchBox = screen.getByLabelText('Cari antrean');
    expect(document.activeElement).toBe(searchBox);

    await user.type(searchBox, 'Siti');
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByText(/Siti Rahma/)).toBeTruthy();

    await user.clear(searchBox);
    await user.type(searchBox, 'TidakAda');
    expect(screen.getByTestId('empty-state').textContent).toContain('Tidak ada jadwal booking');
  });

  it('tidak membocorkan angka 0 saat pendingCount === 0 dan menjaga key item saat urutan berubah', async () => {
    const user = userEvent.setup();
    const checkedInOnly = INITIAL_BOOKINGS.map((entry) => ({
      ...entry,
      status: 'checked-in' as const,
    }));

    render(<App initialItems={checkedInOnly} />);
    expect(screen.queryByTestId('pending-badge')).toBeNull();
    expect(screen.getByRole('banner').textContent).not.toContain('0');

    // Uji penyisipan item baru di indeks 0 langsung pada BookingList dengan key={bookingId}
    cleanup();
    const { rerender } = render(<BookingList items={INITIAL_BOOKINGS} onCheckIn={() => {}} />);
    const noteSiti = screen.getByLabelText('Catatan resepsionis untuk Siti Rahma') as HTMLInputElement;
    await user.type(noteSiti, 'Minta kapster Andi');
    expect(noteSiti.value).toBe('Minta kapster Andi');

    rerender(
      <BookingList
        items={[
          { bookingId: 'BK-100', customerName: 'Dewi Baru', serviceName: 'Hair Spa', status: 'waiting' },
          ...INITIAL_BOOKINGS,
        ]}
        onCheckIn={() => {}}
      />,
    );
    expect(screen.getByText(/Dewi Baru/)).toBeTruthy();
    expect((screen.getByLabelText('Catatan resepsionis untuk Siti Rahma') as HTMLInputElement).value).toBe(
      'Minta kapster Andi',
    );
  });
});
```

Mengapa pengujian ini memilih `userEvent.setup()` alih-alih `fireEvent.change()`? Karena `user.type()` dan `user.click()` mensimulasikan urutan event browser yang utuh—mulai dari `pointerDown`, `focus`, `keyDown`, `input`, hingga `keyUp`. Selain itu, pemilihan elemen memakai query semantik aksesibel (`getByRole`, `getByLabelText`) sehingga otomatis memverifikasi bahwa `<label htmlFor>` dan `aria-label` benar-benar terpasang. Test kedua juga membuktikan langsung skenario produksi tersulit di modul ini: menyisipkan `BK-100` di indeks `0` sambil memastikan teks `'Minta kapster Andi'` tetap melekat pada input milik Siti Rahma.

### Menjalankan dan menguji

Buka PowerShell di root repositori, masuk ke direktori `kode/`, pasang dependensi, lalu jalankan dev server untuk mengeksplorasi perilaku UI secara langsung di browser:

```powershell
Set-Location .\01-react\bagian-1-fondasi-framework\02-komponen-komposisi-dan-control-flow\kode
pnpm install
pnpm run dev
```

Setelah dev server aktif, coba tiga skenario interaksi berikut di browser:

1. Klik tombol **Fokus Cari** dan pastikan kursor langsung berpindah ke kolom pencarian melalui `ref` prop langsung React 19.
2. Ketik nama layanan yang tidak ada (misalnya `"Massage"`), lalu amati bagaimana slot `emptyState` menggantikan isi daftar tanpa menghilangkan header pencarian.
3. Kosongkan kotak pencarian, ketik catatan lokal di baris **Siti Rahma**, lalu klik **Check-in** pada seluruh baris hingga `pendingCount === 0` dan pastikan tidak ada angka `0` bocor di dalam `<header>`.

Selanjutnya jalankan validasi menyeluruh yang mencakup pengecekan tipe TypeScript strict, build production Vite 8, suite pengujian Vitest 5, serta skrip verifikasi `uji.ps1` untuk memeriksa `kode/` maupun `solusi/latihan-1` hingga `solusi/latihan-4`:

```powershell
pnpm run typecheck
pnpm run build
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan apabila seluruh pemeriksaan modul dan empat solusi latihan berhasil adalah:

```text
=== Menguji Modul 02 React · Komponen, Komposisi & Control Flow ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (tsc --noEmit, vite build & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, dokumentasi README, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Build production Vite 8 + React 19.3 terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 02 React).
```

## Konvensi & best practice production

Saat komponen UI mulai dipakai lintas tim dan lintas halaman dalam satu repositori besar, kesepakatan konvensi jauh lebih menentukan stabilitas aplikasi dibandingkan trik sintaksis sesaat. Terapkan pedoman berikut sebagai standar review PR sehari-hari:

- **Batasi jumlah prop konfigurasi visual dan alihkan ke slot `ReactNode`:** Apabila sebuah komponen wadah mulai menumpuk lebih dari tujuh prop seperti `leftIcon`, `rightButtonLabel`, `onRightClick`, `emptyTitle`, dan `emptySubtitle`, segera pecah menjadi komposisi `children` serta named slot props (`actions`, `emptyState`). Tujuannya bukan membatasi jumlah baris secara mekanis, melainkan mencegah perubahan di satu fitur memaksa penyesuaian prop di seluruh konsumen lain.
- **Jangan membungkus komponen baru dengan `forwardRef` di React 19:** Deklarasikan `readonly ref?: Ref<HTMLElement> | undefined` langsung pada interface props. Selain lebih ringkas dan mudah dibaca di stack trace, pendekatan ini bekerja mulus pada komponen generik TypeScript tanpa perlu type assertion tambahan.
- **Selalu berikan tipe `readonly` pada kontrak `props` dan array:** Menandai `readonly items: readonly BookingEntry[]` mencegah mutasi tidak sengaja di tengah fase render yang dapat mematahkan asumsi React Compiler serta menimbulkan bug tampilan yang sulit direproduksi.
- **Jaga setiap komponen tetap dideklarasikan di top-level modul:** Jangan pernah mendefinisikan `function RowBadge()` di dalam tubuh fungsi `App()`. Setiap kali `App` di-render ulang, referensi fungsi `RowBadge` akan dianggap tipe komponen yang sama sekali baru oleh Fiber sehingga seluruh subtree DOM di bawahnya dibongkar (unmount) lalu dipasang ulang dari nol—menghancurkan state lokal, teks yang sedang diketik, dan fokus keyboard.
- **Gunakan linter untuk menangkap bug conditional rendering dan `key` sejak CI:** Aktifkan aturan seperti `react/jsx-no-leaked-render` (mencegah ekspresi `{count && <Comp />}`) dan `react/no-array-index-key` agar kedua anti-pattern klasik tersebut gagal otomatis di pipeline CI sebelum lolos ke review manusia.
- **Desain komponen input selalu terhubung dengan label aksesibel:** Setiap komponen input kustom wajib menerima `id` unik untuk menautkan `<label htmlFor={id}>` dan memanfaatkan atribut `aria-invalid` serta `aria-describedby` saat validasi error aktif. Praktik ini sekaligus memudahkan pengujian berbasis role/label di Vitest sekaligus menjaga kepatuhan WCAG 2.2 AA bagi pengguna pembaca layar.
- **Format nilai uang dengan integer Rupiah dan `Intl.NumberFormat`:** Saat render prop atau kartu layanan di **AntreRapi Console** menampilkan nominal biaya booking (misalnya `75000`), simpan nilai sebagai bilangan bulat Rupiah di data model lalu format saat tampilan lewat `new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(priceIdr)` agar bebas kesalahan pembulatan floating-point.

> [!IMPORTANT]
> **Di production:** menggunakan `key={Math.random()}` atau `key={crypto.randomUUID()}` langsung di dalam `.map()` adalah bug performa dan UX fatal. Karena identitas kunci selalu berubah pada setiap siklus render, mesin rekonsiliasi Fiber dipaksa menghancurkan seluruh node DOM baris lama dan menciptakan node baru dari nol—menghapus ketikan pengguna, memutus fokus pembaca layar, mengulang transisi CSS, dan membebani main thread secara drastis pada daftar antrean yang padat.

## Kesalahan umum (anti-pattern)

Keempat pola di bawah adalah kesalahan nyata yang paling sering muncul pada audit kode React tingkat pemula hingga menengah, lengkap dengan akibat runtime dan perbaikannya.

### 1. Memakai short-circuit `{count && ...}` pada nilai numerik

Menulis ekspresi logis `&&` dengan variabel angka di sebelah kiri tampak singkat, tetapi memanfaatkan perilaku short-circuit JavaScript yang berbeda dari ekspektasi JSX:

```tsx
// Contoh salah — tidak untuk dijalankan
function BrokenHeader({ pendingCount }: { readonly pendingCount: number }) {
  return (
    <div>
      <h1>Antrean</h1>
      {pendingCount && <span>{pendingCount} menunggu</span>}
    </div>
  );
}
```

Akibatnya: ketika `pendingCount` bernilai `0`, hasil ekspresi `0 && <span>...</span>` adalah angka `0`. React me-render angka `0` sebagai node teks sehingga pengguna melihat judul **`Antrean0`** tanpa pesan error apa pun di console maupun di TypeScript.

Perbaikannya: konversi sisi kiri menjadi perbandingan boolean eksplisit memakai operator ternary seperti pada `kode/src/components/panel-layout.tsx`:

```tsx
// Contoh benar
function FixedHeader({ pendingCount }: { readonly pendingCount: number }) {
  return (
    <div>
      <h1>Antrean</h1>
      {pendingCount > 0 ? <span>{pendingCount} menunggu</span> : null}
    </div>
  );
}
```

### 2. Menggunakan `key={index}` pada daftar yang dapat disisipi atau di-filter

Indeks array terasa praktis ketika daftar hanya ditampilkan sekali lalu tidak pernah berubah. Masalah langsung meledak begitu daftar menjadi interaktif:

```tsx
// Contoh salah — tidak untuk dijalankan
function BrokenList({ items }: { readonly items: readonly { bookingId: string; customerName: string }[] }) {
  return (
    <ul>
      {items.map((item, index) => (
        <li key={index}>
          <span>{item.customerName}</span>
          <input type="text" placeholder="Catatan..." />
        </li>
      ))}
    </ul>
  );
}
```

Akibatnya: saat booking VIP baru disisipkan ke indeks `0`, Fiber mencocokkan node `<input>` lama milik indeks `0` dengan data pelanggan VIP baru. Nilai catatan yang sudah diketik resepsionis serta fokus kursor diam-diam berpindah ke pelanggan yang salah.

Perbaikannya: gunakan selalu pengenal unik dan stabil milik entitas domain seperti `key={item.bookingId}` pada `kode/src/components/booking-list.tsx`.

### 3. Mendeklarasikan komponen baru di dalam tubuh komponen induk

Sebagian developer menulis komponen pembantu kecil tepat di dalam badan komponen utama agar dapat langsung membaca variabel lokal lewat closure:

```tsx
// Contoh salah — tidak untuk dijalankan
function BrokenPanel({ items }: { readonly items: readonly { bookingId: string; customerName: string }[] }) {
  function RowNote({ name }: { readonly name: string }) {
    return <input type="text" aria-label={`Catatan ${name}`} />;
  }

  return (
    <ul>
      {items.map((item) => (
        <li key={item.bookingId}>
          <span>{item.customerName}</span>
          <RowNote name={item.customerName} />
        </li>
      ))}
    </ul>
  );
}
```

Akibatnya: setiap kali `BrokenPanel` di-render ulang, fungsi `RowNote` baru diciptakan di alamat memori berbeda. Fiber menilai `RowNoteLama !== RowNoteBaru`, lalu membongkar seluruh elemen `<input>` lama dan memasang elemen baru—menghilangkan teks ketikan pengguna dan menjatuhkan fokus keyboard di setiap re-render.

Perbaikannya: pindahkan definisi `RowNote` ke top-level berkas (atau modul terpisah) dan kirimkan data yang diperlukan melalui `props` eksplisit.

### 4. Melakukan prop spreading `{...rest}` sembarangan dan menyalin prop ke state

Mengoper semua prop tak dikenal langsung ke elemen `<input>` sekaligus menyalin nilai prop ke `useState` sering menimbulkan peringatan console dan desinkronisasi data:

```tsx
// Contoh salah — tidak untuk dijalankan
function BrokenSearch(props: { id: string; query: string; isUrgent?: boolean }) {
  const [text, setText] = useState(props.query);
  return <input {...props} value={text} onChange={(e) => setText(e.currentTarget.value)} />;
}
```

Akibatnya: atribut kustom `isUrgent` ikut lolos ke elemen DOM HTML `<input>` dan memicu peringatan React (`React does not recognize the isUrgent prop on a DOM element`). Selain itu, state lokal `text` hanya diinisialisasi saat mount pertama; jika induk mengosongkan `props.query` lewat tombol Reset, tampilan input di layar tetap menampilkan teks lama.

Perbaikannya: destrukturisasi prop secara eksplisit, pisahkan atribut HTML dari prop domain, dan biarkan komponen input menjadi controlled sepenuhnya (`value` + `onChange`) atau reset melalui perubahan `key` di induk apabila memang membutuhkan state lokal terpisah.

> [!WARNING]
> **Jebakan:** di proyek React 19 dengan `tsconfig.json` ketat (`exactOptionalPropertyTypes: true`), meneruskan ekspresi kondisional yang dapat menghasilkan `undefined` (misalnya `ref={shouldFocus ? inputRef : undefined}` atau `aria-describedby={hasError ? errorId : undefined}`) ke interface prop `readonly ref?: Ref<HTMLInputElement>` tanpa `| undefined` dapat langsung ditolak oleh TypeScript 7. Biasakan menyertakan `| undefined` secara eksplisit pada prop opsional yang memang dirancang menerima nilai kondisional, atau sesuaikan kontrak tipe dengan definisi `@types/react` 19.3.

## Di dunia nyata

Dalam arsitektur frontend **AntreRapi Console** yang melayani banyak tenant cabang (misalnya salon kecantikan di `kemang.antrerapi.test` dan klinik fisioterapi di `senayan.antrerapi.test`), pola komposisi dan control flow dari modul ini menentukan seberapa cepat tim dapat merilis varian halaman tanpa menggandakan kode dasar:

- **Satu shell panel untuk beragam modul operasional:** Kerangka `PanelLayout` yang sama dipakai ulang di halaman Antrean Hari Ini, Jadwal Staf, Daftar Slot Layanan, dan Riwayat Pembayaran. Setiap halaman cukup mengisi slot `actions` dengan kendali yang relevan—misalnya tombol Fokus Cari di meja resepsionis, atau tombol Tambah Layanan dan pemilih kategori di panel admin. Karena `PanelLayout` tidak mengikat dirinya pada bentuk data booking maupun harga layanan, komponen tersebut jarang sekali perlu diubah sehingga risiko regresi lintas halaman sangat rendah.
- **Kustomisasi tampilan per-baris melalui render props:** Di tenant salon, baris jadwal dapat menampilkan badge status `[Menunggu]` atau `[Hadir]` sederhana seperti di `kode/src/app.tsx`. Sementara di tenant klinik dengan paket layanan berbeda, halaman yang sama dapat mengirim `renderBadge` berbeda yang juga menampilkan tarif terformat (`Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`) atau penanda prioritas tanpa menambahkan prop `isClinicMode` atau `showPriceBadge` ke dalam `BookingList`.
- **Ketahanan real-time saat antrean masuk dari banyak perangkat:** Di meja resepsionis dunia nyata, dua orang staf bisa membuka konsol yang sama sementara pelanggan lain melakukan booking mandiri dari aplikasi ponsel. Ketika baris baru masuk di urutan paling atas atau berubah urutan berdasarkan jam slot terdekat, disiplin `key={booking.bookingId}` memastikan catatan lokal yang sedang diketik resepsionis—seperti preferensi kursi atau alergi produk—tidak pernah berpindah ke pelanggan lain di atasnya.
- **Kesiapan pengujian aksesibilitas dan regresi:** Kombinasi label eksplisit `<label htmlFor>`, `ref` prop langsung React 19 untuk shortcut keyboard fokus cepat, serta pengujian `@testing-library/user-event` memungkinkan tim CI mendeteksi lebih dini apabila tombol fokus putus, pesan kosong gagal menggantikan daftar, atau angka `0` nyasar kembali ke header saat jam operasional cabang sedang sepi.

## Latihan

Empat latihan mandiri telah disiapkan beserta implementasi referensi dan unit test Vitest 5 pada folder `solusi/latihan-1` hingga `solusi/latihan-4`. Kerjakan masing-masing tantangan secara mandiri terlebih dahulu sebelum membandingkannya dengan berkas solusi.

1. **[Dasar] Memperbaiki Kebocoran Angka `0` di Conditional Rendering (`solusi/latihan-1`)**: bangun atau perbaiki komponen `QueueBadge` di `src/queue-badge.tsx` yang menerima `outletName` dan `pendingCount` agar tidak mencetak karakter `'0'` ke DOM ketika `pendingCount === 0`, sambil tetap menampilkan `<strong data-testid="badge">{pendingCount} menunggu</strong>` saat `pendingCount > 0`.
   - *Kriteria selesai:* perintah `pnpm run typecheck` dan `pnpm test` di dalam `solusi/latihan-1` lulus 100%, membuktikan `pendingCount={0}` hanya me-render nama outlet (`"Salon Melati"`) tanpa badge maupun teks angka `'0'`, sedangkan `pendingCount={4}` menampilkan `"4 menunggu"`.
2. **[Menengah] Input Aksesibel dengan `ref` Prop Langsung React 19 (`solusi/latihan-2`)**: implementasikan komponen `FocusableField` di `src/focusable-field.tsx` yang menerima `ref?: Ref<HTMLInputElement>` langsung tanpa pembungkus `forwardRef`, menautkan `<label htmlFor={id}>`, serta mengaktifkan `aria-invalid`, `aria-describedby`, dan elemen `<p role="alert">` secara kondisional ketika `errorMessage` berisi teks non-kosong.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di dalam `solusi/latihan-2` lulus, membuktikan `createRef<HTMLInputElement>()` dapat memanggil `.focus()` langsung pada elemen input dan atribut `aria-invalid="true"`, `aria-describedby="customer-phone-error"`, serta role `alert` terpasang dengan tepat.
3. **[Menengah] Komposisi `DataCard` Memakai Slot Props (`solusi/latihan-3`)**: rancang komponen wadah `DataCard` di `src/data-card.tsx` yang memadukan `children`, slot opsional `toolbar?: ReactNode`, dan slot `emptyFallback: ReactNode` dengan kondisi `isEmpty: boolean` tanpa menyelipkan prop konfigurasi tombol maupun detail domain ke dalam wadah.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di dalam `solusi/latihan-3` lulus, memverifikasi tombol `Tambah Layanan` pada slot `toolbar` tampil di header dan `emptyFallback` sepenuhnya menggantikan `children` ketika `isEmpty={true}`.
4. **[Tantangan] Kestabilan State Input Daftar dengan `key` Unik (`solusi/latihan-4`)**: bangun komponen `ReorderableQueue` di `src/reorderable-queue.tsx` yang merangkai daftar `QueueBooking` memakai `key={booking.bookingId}` serta input catatan uncontrolled berlabel aksesibel sehingga state teks lokal DOM tetap melekat pada pelanggan asli ketika item VIP baru disisipkan ke indeks `0`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` (`@testing-library/user-event`) di dalam `solusi/latihan-4` lulus, membuktikan teks `'Alergi parfum'` tetap berada di input milik `Rina` dan input milik `VIP Baru` di indeks `0` dalam kondisi kosong (`''`) setelah `rerender`.

## Ringkasan

- `props` bersifat read-only dan mengalir satu arah dari induk ke anak; perubahan data dikomunikasikan kembali ke pemilik state melalui callback handler terketik ketat di TypeScript 7.
- Mulai React 19, **`ref` adalah prop biasa** (`readonly ref?: Ref<HTMLInputElement> | undefined`) dan nilai default ditulis lewat **default parameter JavaScript**, menggantikan `forwardRef`, `defaultProps`, serta `prop-types` warisan.
- Terapkan **lifting state up** ke common ancestor terdekat dan hitung **derived state** (seperti `filtered` dan `pendingCount`) langsung di fase render tanpa menyalinnya ke `useState` baru.
- Pilih **controlled input** untuk interaksi yang butuh reaksi instan tiap ketikan (kotak pencarian), dan **uncontrolled input** ketika DOM boleh memegang nilai lokal secara ringan selama `key` baris terjaga stabil.
- Gunakan komposisi **`children`**, **named slot props** (tanpa butuh data internal anak), dan **render props** (butuh data lokal loop/anak) untuk menghindari prop explosion dan prop drilling.
- Hindari short-circuit `{count && ...}` pada nilai numerik karena `0` dan `NaN` tetap dicetak React ke DOM; selalu pakai perbandingan boolean eksplisit dan operator ternary (`pendingCount > 0 ? ... : null`).
- Ikatkan `key` list rendering pada identitas unik dan stabil dari domain bisnis (`item.bookingId`), bukan indeks array untuk daftar dinamis maupun nilai acak per render.

## Referensi resmi

- [React Blog · React 19 (`ref` as a prop & `defaultProps` removal)](https://react.dev/blog/2024/12/05/react-19#ref-as-a-prop)
- [React Docs · Passing Props to a Component](https://react.dev/learn/passing-props-to-a-component)
- [React Docs · Conditional Rendering](https://react.dev/learn/conditional-rendering)
- [React Docs · Rendering Lists & Keeping Keys Stable](https://react.dev/learn/rendering-lists)
- [TypeScript Docs · `exactOptionalPropertyTypes`](https://www.typescriptlang.org/tsconfig/#exactOptionalPropertyTypes)
- [Testing Library · User Event (`@testing-library/user-event`)](https://testing-library.com/docs/user-event/intro/)

## Checkpoint capstone

Terapkan konsep dan konvensi dari modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M1):

- [x] Seluruh file referensi `kode/` dan empat latihan `solusi/latihan-1` hingga `solusi/latihan-4` lulus `typecheck`, `build`, `test`, dan `uji.ps1` tanpa memakai `forwardRef` maupun `defaultProps`.
- [ ] Seluruh komponen input form, pencarian, dan filter di repositori capstone memakai `ref` sebagai prop React 19 dengan `<label htmlFor>` aksesibel serta dukungan `exactOptionalPropertyTypes: true`.
- [ ] Daftar staf, slot layanan, dan jadwal booking pada konsol cabang menggunakan komposisi slot layout (`children`, `actions`, `emptyState`) serta `key` ID domain unik tanpa kebocoran angka `0` saat hasil saring kosong.

---

← [01 · Anatomi project & mental model rendering](../01-anatomi-project-dan-mental-model-rendering/README.md) · [Bagian I](../README.md) · [Silabus](../../../SILABUS.md) · [03 · Reactivity, lifecycle & side effect](../03-reactivity-lifecycle-dan-side-effect/README.md) →
