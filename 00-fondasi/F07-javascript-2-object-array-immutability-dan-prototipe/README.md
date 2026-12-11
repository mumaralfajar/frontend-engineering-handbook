# F07 · JavaScript 2: object, array, immutability & prototipe

> **Bagian:** 00 · Fondasi bersama · **Level:** Pemula · **Estimasi:** ±4 jam
>
> **Prasyarat:** [F06 · JavaScript 1: variabel, fungsi, closure & scope](../F06-javascript-1-variabel-fungsi-closure-dan-scope/README.md)

Di atas fondasi variabel dan closure, hampir seluruh pekerjaan frontend modern adalah mengolah struktur data: menyaring daftar produk, memperbarui keranjang belanja tanpa merusak state sebelumnya, membandingkan objek untuk menentukan kapan komponen harus di-render ulang, hingga memformat nominal Rupiah dan tanggal zona waktu Indonesia tanpa meleset satu perak pun. Modul ini membedah transformasi array modern non-mutating, struktur `Map`/`Set`/`WeakMap`/`Object.groupBy`, mekanisme [immutability](../../05-lampiran/glosarium.md#immutability) beserta [structural sharing](../../05-lampiran/glosarium.md#structural-sharing) dan [referential equality](../../05-lampiran/glosarium.md#referential-equality) (`Object.is`), serta [prototype chain](../../05-lampiran/glosarium.md#prototype-chain) dan API `Intl`.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Mengolah array dengan aman secara non-mutating memakai `map`, `filter`, `reduce`, serta metode modern `toSorted` dan `toReversed`, disertai destructuring terstruktur.
2. Memilih `Map`, `Set`, [`WeakMap`](../../05-lampiran/glosarium.md#weakmap), dan `Object.groupBy` sesuai kompleksitas lookup, keamanan key objek, serta kebutuhan pengelompokan data UI.
3. Menerapkan pembaruan state immutable melalui [structural sharing](../../05-lampiran/glosarium.md#structural-sharing), membedakan [shallow copy](../../05-lampiran/glosarium.md#shallow-copy) terhadap `structuredClone()`, dan memprediksi hasil perbandingan referensi `===` maupun `Object.is`.
4. Menelusuri [prototype chain](../../05-lampiran/glosarium.md#prototype-chain) pewarisan objek JavaScript, menggunakan class modern dengan private field `#`, serta mencegah jebakan aritmetika floating-point uang dengan integer satuan minor dan `Intl` (`id-ID` & `Asia/Jakarta`).

## Konsep

### Masalah yang diselesaikan

Kesalahan memanipulasi data di sisi browser sering tersembunyi karena tidak langsung melempar exception, melainkan merusak konsistensi tampilan secara diam-diam:

- **UI React atau Angular gagal mendeteksi perubahan array setelah `.push()` atau `.sort()`:** Developer menulis `items.sort(...)` langsung di dalam state handler lalu meneruskan array yang sama persis. Karena referensi array masih identik (`Object.is(prev, next) === true`), komponen melewatkan pembaruan DOM. Lebih parah lagi, `.sort()` ikut mengacak urutan array asli di tempat lain!
- **`structuredClone` mengorbankan kinerja daftar ratusan item:** Untuk menghindari mutasi, sebagian programmer menyalin seluruh objek pohon state lewat deep clone di setiap ketikan tombol. Akibatnya seluruh referensi cabang berubah baru walaupun hanya satu item keranjang yang diubah, menggagalkan [memoization](../../05-lampiran/glosarium.md#memoization) pada puluhan kartu anak lainnya.
- **Konflik key properti objek biasa dan kebocoran memori cache:** Menyimpan daftar entri dengan kamus objek `{}` berisiko bertabrakan dengan properti bawaan prototipe (`toString`, `constructor`) bila key tidak divalidasi, sementara menyimpan metadata elemen DOM di `Map` global mencegah garbage collector membebaskan node yang sudah dihapus dari layar.
- **Selisih Rp1 atau Rp0,01 akibat `0.1 + 0.2 === 0.30000000000000004` serta salah jam UTC vs WIB:** Menghitung pajak PPN 11% dan diskon keranjang memakai float JavaScript menimbulkan angka ekor panjang di layar checkout, sedangkan menampilkan `new Date().toString()` memunculkan jam server UTC (selisih 7 jam dari Jakarta) ketika di-render di sisi server.

Keempat kelas masalah ini diselesaikan secara tuntas lewat API standar ES2023–ES2025 tanpa library luar tambahan.

### Transformasi array non-mutating, destructuring, `Map`, `Set`, `WeakMap`, & `Object.groupBy`

Dalam kode UI deklaratif, bedakan dua golongan metode `Array`: metode yang **mengubah array asal di tempat (mutating)** seperti `push`, `pop`, `splice`, `sort`, dan `reverse`, melawan metode **non-mutating** yang mengembalikan array baru tanpa menyentuh array sumber:

| Kebutuhan | Metode lama (berisiko mutasi) | Alternatif aman non-mutating | Catatan perilaku |
|---|---|---|---|
| **Transformasi / saring** | `for` + `.push` di target luar | `.map(...)`, `.filter(...)`, `.reduce(...)` | Menghasilkan array baru; objek elemen di dalamnya tetap berbagi referensi sampai disalin ulang. |
| **Urutkan daftar** | `arr.sort(fn)` | `arr.toSorted(fn)` | `toSorted()` menyalin dulu baru mengurutkan — array asal tidak berubah. |
| **Balik / ganti elemen** | `arr.reverse()`, `arr.splice(...)` | `arr.toReversed()`, `arr.toSpliced(...)`, `arr.with(idx, val)` | `with(idx, val)` mengganti satu indeks tanpa memutasi sumber. |
| **Kelompokkan baris** | `reduce((acc, x) => ...)` | `Object.groupBy(items, fn)` | Standar ES2024; mengembalikan objek grup per kunci dalam satu baris rapi. |

Melengkapi array, pahami peran spesifik ketiga koleksi standar:
- **`Map`:** Pilih `Map` setiap kali key bersifat dinamis (SKU pengguna, ID arbitrer, atau objek) atau entri sering ditambah dan dihapus. Berbeda dari objek literal biasa (`{}`), `Map` tidak mewarisi key `Object.prototype` (aman jika ada SKU bernama `'toString'` atau `'constructor'`), mempertahankan urutan sisip, dan membaca ukuran langsung via `.size` dalam `O(1)`.
- **`Set`:** Ideal untuk menyimpan himpunan nilai unik (misalnya daftar tag terpilih atau ID item yang dicentang) dengan pemeriksaan keanggotaan `.has(id)` dalam `O(1)` jauh lebih cepat daripada `array.includes(id)` (`O(n)`) pada daftar ribuan baris.
- **[`WeakMap`](../../05-lampiran/glosarium.md#weakmap):** Kunci `WeakMap` wajib berupa objek/fungsi (tidak menerima primitif), tidak dapat diiterasi ukurannya, dan memegang referensi lemah sehingga ketika objek kunci (misalnya instansi widget atau node DOM yang dilepas) tidak lagi direferensikan oleh kode mana pun, garbage collector bebas menyapunya otomatis bersama data cache-nya.

Selain `Array` dan `Map`, kuasai pula **destructuring objek dan array dengan nilai default serta parameter `...rest`** agar transformasi prop dan state tetap ringkas dan non-mutating:
- **Object destructuring + `...rest`:** `const { role = 'CUSTOMER', ...safeProfile } = userPayload;` memberi fallback default saat properti `undefined` sekaligus mengeluarkan kolom sensitif secara non-mutating tanpa memanggil `delete userPayload.role` (yang merusak objek asal).
- **Array destructuring:** `const [utama, ...cadangan] = items;` langsung memisahkan elemen pertama dan sisa elemen ke array baru `cadangan` tanpa menyentuh `items`.
- **Perbandingan langsung `Map` vs Objek `{}` vs `WeakMap`:** pilih objek literal `{}` saat bentuk key sudah tetap seperti DTO JSON (`{ id, title }`); pilih `Map` saat key bersifat dinamis arbitrer dari input user atau SKU agar bebas bentrok properti `Object.prototype` (`toString`, `__proto__`); pilih `WeakMap` hanya saat Anda mengaitkan metadata privat ke siklus hidup objek di heap tanpa menimbulkan kebocoran memori.

### Immutability, structural sharing, shallow copy vs deep copy, & `Object.is`

**[Immutability](../../05-lampiran/glosarium.md#immutability)** bukan berarti membekukan aplikasi dari perubahan, melainkan aturan bahwa **state lama tidak pernah diubah di tempat — setiap perubahan selalu menghasilkan versi state baru pada jalur objek yang berubah.**

Rahasia agar state besar tetap ringan saat di-update adalah **[structural sharing](../../05-lampiran/glosarium.md#structural-sharing)**: alih-alih menduplikasi total seluruh pohon objek (`deep copy` lewat `structuredClone`), kita cukup menyalin jalur leluhur dari root hingga node item yang diganti, sedangkan seluruh cabang saudara dan properti lain yang tidak berubah **tetap menunjuk objek yang sama di memori**.

```mermaid
flowchart TB
    OLD["cartBefore (root lama)"] --> OM["meta (tidak berubah, tetap dibagi)"]
    OLD --> OI["items array lama"]
    OI --> OI0["items[0]: kopi qty=1 (lama)"]
    OI --> OI1["items[1]: batik (tidak berubah, tetap dibagi)"]
    NEW["cartAfter (root baru)"] --> OM
    NEW --> NI["items array baru"]
    NI --> NI0["items[0]: kopi qty=3 (baru)"]
    NI --> OI1
```

Dampak langsungnya tampak saat framework membandingkan state menggunakan **[referential equality](../../05-lampiran/glosarium.md#referential-equality)** lewat `Object.is(prev, next)`:
- `Object.is(cartBefore, cartAfter)` bernilai `false` -> root dan daftar keranjang di-render ulang.
- `Object.is(cartBefore.meta, cartAfter.meta)` dan `Object.is(cartBefore.items[1], cartAfter.items[1])` tetap `true` -> komponen metadata toko maupun kartu batik dapat melompati render ulang seketika hanya dengan satu cek referensi `O(1)`!

Selain itu, `Object.is(a, b)` dipakai di jantung React dan Signal comparison modern daripada `===` karena memperbaiki dua keanehan historis JavaScript: `Object.is(NaN, NaN)` bernilai **`true`** (mencegah loop render tak terbatas bila state bernilai `NaN`), dan `Object.is(+0, -0)` bernilai **`false`** (membedakan tanda nol IEEE-754). Untuk menyalin objek bersarang utuh tanpa shared reference sama sekali (misalnya saat mengambil snapshot form sebelum diedit atau melempar payload ke worker), gunakan fungsi bawaan browser/Node `structuredClone(obj)` — jauh lebih andal dibanding `JSON.parse(JSON.stringify(obj))` yang mengubah `Date` menjadi string ISO, mengosongkan `Map`/`Set` menjadi `{}`, serta membuang properti bernilai `undefined`. Meski demikian, perlu dicatat dua batasan utama `structuredClone()`: ia akan melempar `DataCloneError` bila objek menyimpan fungsi/closure atau node DOM, dan tidak membawa prototype kustom dari instansi `class` (hasil salinan berubah menjadi objek datar biasa). Oleh sebab itu, saat memelihara instansi `class` seperti `Money`, kembalikan instansi baru melalui method imutabel (`money.add(tax)`) alih-alih menduplikasinya lewat `structuredClone()`.

Implementasi pada `kode/src/immutability-lab.mjs` mendemonstrasikan pola non-mutating, structural sharing, `Map`/`Set`, `Object.groupBy`, dan `Object.is`:

```javascript
// File: src/immutability-lab.mjs
export function updateCartItemImmutable(state, itemId, newQty) {
  if (!Number.isInteger(newQty) || newQty < 0) {
    throw new RangeError('newQty harus bilangan bulat non-negatif.');
  }
  const index = state.items.findIndex((item) => item.id === itemId);
  if (index === -1) {
    return state;
  }

  return {
    ...state,
    items: state.items.map((item, i) =>
      i === index ? { ...item, qty: newQty } : item,
    ),
  };
}
```

### Prototype chain, class modern, aritmetika uang integer, & `Intl` Indonesia

Setiap objek di JavaScript terhubung melalui rantai internal `[[Prototype]]` yang dapat diinspeksi dengan `Object.getPrototypeOf(obj)`. Ketika Anda memanggil `invoice.toString()`, mesin JS mencari properti `toString` terlebih dahulu pada objek `invoice`; jika tidak ada, ia naik ke prototype class-nya, lalu terus naik sampai `Object.prototype`, dan berhenti bila mencapai `null`. Sebaliknya, kamus yang dibuat via `Object.create(null)` memiliki rantai `null` murni tanpa `Object.prototype` sama sekali — bermanfaat apabila Anda ingin kamus objek yang tidak tersentuh method bawaan seperti `hasOwnProperty` maupun kunci prototipe. Sintaks `class` modern hanyalah pembungkus bersih di atas mekanisme **[prototype chain](../../05-lampiran/glosarium.md#prototype-chain)** ini, ditambah fitur keamanan produksi modern berupa **private field (`#amountMinor`)** yang ditegakkan langsung oleh engine — mustahil diakses dari kode luar maupun lewat refleksi properti biasa seperti `Object.keys()` atau inspeksi `Reflect`.

Kemampuan enkapsulasi `#amountMinor` tersebut sangat krusial saat menangani **uang dan angka pecahan**. Di JavaScript, seluruh tipe `number` biasa adalah bilangan floating-point biner 64-bit IEEE-754 yang tidak dapat merepresentasikan `0.1` atau `0.2` desimal secara tepat. Akibatnya `0.1 + 0.2` menghasilkan `0.30000000000000004`!

Aturan emas transaksi keuangan di frontend maupun backend:
1. **Simpan seluruh nilai uang sebagai bilangan bulat satuan terkecil (integer minor)** — untuk Rupiah Indonesia langsung dalam integer Rupiah penuh (`100000`) atau sen bila mendukung multi-mata uang USD/SGD (`1050` untuk `$10.50`), lalu validasi memakai `Number.isSafeInteger(amountMinor)`.
2. **Hitung diskon atau pajak persentase dalam integer basis point (`bps`):** PPN 11% = `1100` basis point (`Math.round((amountMinor * 1100) / 10000)`), sehingga tidak ada lagi hasil `.99999999` pada total invoice.
3. **Format tampilan Rupiah, perbandingan huruf, dan waktu Indonesia memakai API native `Intl`:** `new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0, maximumFractionDigits: 0 })` otomatis memformat pemisah ribuan titik (`Rp 111.000`), sementara `new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', ... })` menjamin timestamp UTC selalu tampil tepat sebagai jam WIB (`Asia/Jakarta`), WITA (`Asia/Makassar`), atau WIT (`Asia/Jayapura`) terlepas dari pengaturan zona waktu laptop atau server cloud tempat kode dijalankan. Untuk mengurutkan nama produk berbahasa Indonesia secara konsisten (`'apel'` sebelum `'Jeruk'`), gunakan `a.localeCompare(b, 'id-ID')` atau `new Intl.Collator('id-ID', { sensitivity: 'base' })` alih-alih operator `<` / `>` berbasis kode ASCII mentah yang mengurutkan seluruh huruf kapital sebelum huruf kecil.

Implementasi lengkap class `Money` pada `kode/src/money-intl.mjs` merangkum prinsip tersebut:

```javascript
// File: src/money-intl.mjs
export class Money {
  #amountMinor;
  #currency;

  constructor(amountMinor, currency = 'IDR') {
    if (!Number.isSafeInteger(amountMinor)) {
      throw new RangeError('amountMinor harus bilangan bulat aman (integer) untuk mencegah float drift.');
    }
    this.#amountMinor = amountMinor;
    this.#currency = currency;
  }

  get minor() {
    return this.#amountMinor;
  }

  get currency() {
    return this.#currency;
  }

  add(other) {
    if (!(other instanceof Money) || other.currency !== this.#currency) {
      throw new TypeError('Penjumlahan Money wajib memiliki mata uang yang sama.');
    }
    return new Money(this.#amountMinor + other.minor, this.#currency);
  }

  // Hitung persentase dalam basis points (mis. PPN 11% = 1100 bps).
  multiplyBps(bps) {
    if (!Number.isInteger(bps) || bps < 0) {
      throw new RangeError('bps harus bilangan bulat non-negatif.');
    }
    const taxMinor = Math.round((this.#amountMinor * bps) / 10000);
    return new Money(taxMinor, this.#currency);
  }

  equals(other) {
    return other instanceof Money && other.minor === this.#amountMinor && other.currency === this.#currency;
  }

  formatIdr() {
    if (this.#currency !== 'IDR') {
      throw new RangeError('formatIdr() hanya mendukung mata uang IDR.');
    }
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(this.#amountMinor);
  }
}
```

## Praktik

Direktori `kode/` modul F07 memuat tiga file modul (`src/immutability-lab.mjs`, `src/money-intl.mjs`, `src/prototype-weakmap.mjs`) beserta `src/demo.mjs` dan `test/data-structures.test.mjs`.

### Langkah 1 · Telusuri inspeksi prototype chain dan `WeakMap` di `src/prototype-weakmap.mjs`

Perhatikan bagaimana `kode/src/prototype-weakmap.mjs` melacak seluruh rantai kelas hingga `Object.prototype` sekaligus mengamankan penyimpanan metadata per objek dengan `WeakMap`:

```javascript
// File: src/prototype-weakmap.mjs
export function getPrototypeChain(obj) {
  if (obj === null || (typeof obj !== 'object' && typeof obj !== 'function')) {
    return [];
  }
  const chain = [];
  let proto = Object.getPrototypeOf(obj);
  while (proto !== null) {
    chain.push(proto.constructor?.name || 'AnonymousPrototype');
    proto = Object.getPrototypeOf(proto);
  }
  return chain;
}

export function createObjectMetadataCache(computeFn) {
  const store = new WeakMap();
  return {
    getOrCompute(target) {
      if (target === null || (typeof target !== 'object' && typeof target !== 'function')) {
        throw new TypeError('Kunci WeakMap wajib berupa objek atau fungsi, bukan primitif.');
      }
      if (store.has(target)) {
        return { value: store.get(target), fromCache: true };
      }
      const computed = computeFn(target);
      store.set(target, computed);
      return { value: computed, fromCache: false };
    },
  };
}
```

### Langkah 2 · Jalankan demo CLI untuk mengamati data, `Money`, dan `Intl`

```powershell
Set-Location .\00-fondasi\F07-javascript-2-object-array-immutability-dan-prototipe\kode
npm start
```

Amati di layar bahwa `Object.is(cartBefore.meta, cartAfter.meta)` tetap `true` sesudah update keranjang, `0.1 + 0.2 === 0.3` bernilai `false`, `Money(100000)` + PPN 11% tercetak rapi sebagai `Rp 111.000`, dan ISO timestamp UTC `2026-12-11T03:00:00Z` otomatis dikonversi ke pukul `10.00` WIB.

### Langkah 3 · Jalankan automated test dan verifikasi menyeluruh modul F07

```powershell
npm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan: seluruh `11` unit test di `kode/` ditambah suite `solusi/latihan-1..4` lulus sempurna dengan baris penutup:

```text
SEMUA LULUS (6/6 pemeriksaan Modul F07).
```

## Konvensi & best practice production

- **Gunakan `toSorted`, `toReversed`, `toSpliced`, `with`, dan `Object.groupBy` sebagai kebiasaan bawaan:** Jadikan transformasi non-mutating standar di setiap handler state agar data sumber tetap murni.
- **Jangan lakukan `structuredClone` secara membabi buta pada state UI besar:** Pakai structural sharing terarah untuk pembaruan state berkala; cadangkan `structuredClone` untuk inisialisasi salinan form edit penuh atau cloning objek konfigurasi sekali waktu.
- **Selalu simpan nominal uang sebagai integer satuan terkecil dan delegasikan pemformatan ke `Intl`:** Hindari memanipulasi string nominal dengan `.replace()` manual atau `toFixed(2)` yang mengembalikan string lalu dijumlahkan ulang sebagai float.
- **Hindari `Object.prototype` key collision pada kamus dinamis:** Gunakan `Map` (atau `Object.create(null)`) saat menyimpan kunci dari input pengguna atau kode SKU arbitrer agar kunci seperti `constructor` atau `__proto__` tidak menimbulkan bug keamanan atau runtime crash.

> [!IMPORTANT]
> **Di production:** kesalahan mutasi objek di tempat dan kegagalan `Object.is` hampir selalu muncul pada bug "data sudah tersimpan di array tapi tabel UI tidak berubah" atau sebaliknya "kartu lain ikut re-render 60 kali tiap ketikan huruf". Selain mengandalkan linting immutability, pastikan format mata uang dan tanggal di server SSR (Next.js / Angular SSR) selalu menyertakan parameter `timeZone` eksplisit (`'Asia/Jakarta'`, bukan mengandalkan zona waktu default server cloud yang umumnya berjalan di UTC) agar tidak terjadi error tampilan perbedaan jam antara hasil render server dan browser client.

## Kesalahan umum (anti-pattern)

### 1. Memanggil `.sort()` di tempat & menganggap `{ ...state }` menyalin objek bersarang secara penuh

Developer sering mengira spread satu level sudah mengamankan objek nested dari mutasi sampingan:

```javascript
// File: src/immutability-lab.mjs (salah)
// Pseudo-code, tidak untuk dijalankan
function addDiscountBroken(cart, firstIdx) {
  const next = { ...cart }; // Shallow copy! next.items MASIH sama persis dengan cart.items!
  next.items.sort((a, b) => a.priceIdr - b.priceIdr); // Memutasi cart.items asal di memori!
  next.items[firstIdx].qty += 1; // Ikut mengubah objek di cart sebelumnya!
  return next;
}
```

Akibatnya: `cart` versi sebelumnya diam-diam teracak urutannya dan kuantitas item-nya ikut berubah, sehingga perbandingan state sebelum vs sesudah kehilangan makna.

```javascript
// File: src/immutability-lab.mjs (benar)
export function sortProductsSafely(products, by = 'priceAsc') {
  const comparators = {
    priceAsc: (a, b) => a.priceIdr - b.priceIdr,
    priceDesc: (a, b) => b.priceIdr - a.priceIdr,
    nameAsc: (a, b) => a.name.localeCompare(b.name, 'id-ID'),
  };
  const compareFn = comparators[by];
  if (!compareFn) {
    throw new RangeError(`Mode urut tidak dikenal: ${by}`);
  }
  return products.toSorted(compareFn);
}
```

> [!WARNING]
> **Jebakan:** meskipun `{ ...state }` disebut [shallow copy](../../05-lampiran/glosarium.md#shallow-copy), menyalin array satu level saja dengan `[...state.items]` tanpa menyalin elemen objek yang dimodifikasi (`item.qty += 1`) tetap merusak elemen di state lama! Pastikan Anda selalu membuat objek baru pada tiap node sepanjang jalur menuju properti yang berubah.

### 2. Menghitung uang rupiah/persen pajak dengan floating point `number` biasa

```javascript
// File: src/money-intl.mjs (salah)
// Pseudo-code, tidak untuk dijalankan
const harga = 100.1;
const total = harga + 200.2; // 300.29999999999995, BUKAN 300.3!
```

Akibatnya: saat validasi server memeriksa `clientTotal === expectedTotal`, checkout bisa ditolak karena galat `0.00000000000005`, atau nilai invoice meleset ketika dijumlahkan ribuan baris transaksi harian. Selalu konversi angka ke integer satuan terkecil atau gunakan library desimal/integer seperti `Money` berbasis `#amountMinor`.

## Di dunia nyata

- **Kalkulasi keranjang, diskon promo, & invoice PPN 11% (NusaMarket):** Seluruh perhitungan harga item, potongan voucher, serta pembulatan pajak dilakukan dalam integer Rupiah utuh lewat helper bertipe aman lalu dipresentasikan melalui `Intl.NumberFormat('id-ID')` agar layar checkout mobile cocok tepat hingga satuan Rupiah terhadap kalkulasi backend.
- **State tree reaktif & memoization komponen dasbor (FinCore):** Tabel mutasi puluhan ribu transaksi hanya meng-clone jalur akun yang aktif diperbarui lewat structural sharing sehingga komponen ringkasan kategori akun lainnya mempertahankan referensi `Object.is` dan terhindar dari render ulang sia-sia.
- **Jadwal kunjungan multi-zona waktu WIB/WITA/WIT (AntreRapi):** Klien klinik di Bali (`Asia/Makassar`) dan Jakarta (`Asia/Jakarta`) mengirim jadwal dalam ISO-8601 UTC lalu memformat tampilan menggunakan `Intl.DateTimeFormat('id-ID', { timeZone })` secara deterministik tanpa menggeser jam secara manual dengan angka tetap `+ 7`.

## Latihan

Implementasi rujukan dan unit test tersedia di direktori `solusi/latihan-1` hingga `solusi/latihan-4`. Cobalah selesaikan mandiri sebelum membandingkannya dengan referensi.

1. **[Dasar] Pipeline Katalog Non-Mutating (`solusi/latihan-1`)**: tulis fungsi `processCatalog(items)` yang menyaring item ber-stok `> 0`, mengurutkan termurah via `toSorted()`, mengelompokkan berdasarkan kategori memakai `Object.groupBy()`, dan menyusun indeks lookup `Map` berdasarkan `sku`.
   - *Kriteria selesai:* array input asal tidak termutasi dan SKU `'toString'` dapat diambil akurat via `index.get('toString')` pada test `solusi/latihan-1`.
2. **[Menengah] Structural Sharing Nested State (`solusi/latihan-2`)**: implementasikan `updateDepartmentBudget(orgState, deptId, nextBudgetIdr)` menggunakan spread selektif serta `demonstrateShallowCopyVsStructuredClone()` untuk membuktikan mana referensi cabang yang tetap bertahan dan mana yang terputus.
   - *Kriteria selesai:* test `solusi/latihan-2` memverifikasi `Object.is(next.settings, prev.settings) === true` dan `Object.is(next.departments[1], prev.departments[1]) === true` pasca-update `'eng'`, sedangkan `structuredClone` memutus referensi `settings`.
3. **[Menengah] Kalkulator Invoice Rupiah & Format `Intl` (`solusi/latihan-3`)**: bangun `computeIdrInvoice(lines, { discountIdr, vatBps, issuedAtIso })` yang menolak harga satuan pecahan float, menghitung diskon + PPN 11% dalam integer, dan memformat Rupiah + waktu `Asia/Jakarta`.
   - *Kriteria selesai:* test `solusi/latihan-3` menghasilkan `grandTotalIdr === 111000`, `formattedTotal` cocok `Rp 111.000`, jam WIB mengonversi UTC `08:30Z` ke `15.30`, dan pecahan float melempar `RangeError`.
4. **[Tantangan] Penelusur Prototype Chain & Cache `WeakMap` (`solusi/latihan-4`)**: tulis `tracePrototypeNames(instance)` beserta `createEntityMemoCache()` berbasis `WeakMap` yang menghitung ulang hanya satu kali per referensi objek serta menolak kunci primitif.
   - *Kriteria selesai:* rantai prototipe `ChartWidget -> BaseWidget -> Object` tercatat berurutan, `Object.create(null)` mengembalikan `[]`, dan kunci angka/string melempar `TypeError` pada test `solusi/latihan-4`.

## Ringkasan

- Gunakan metode array non-mutating (`map`, `filter`, `toSorted`, `toReversed`, `with`) serta `Object.groupBy` untuk mengolah koleksi tanpa efek samping.
- Pilih `Map` untuk kamus dinamis yang kebal bentrok key prototipe, `Set` untuk himpunan unik `O(1)`, dan `WeakMap` untuk metadata per objek tanpa mencegah garbage collection.
- Terapkan structural sharing agar hanya jalur objek yang berubah mendapat referensi baru, memaksimalkan efisiensi perbandingan `Object.is(prev, next)`.
- Pahami cara kerja `[[Prototype]]` + `#privateField` pada class modern, dan hindari floating-point `0.1 + 0.2` untuk uang dengan menyimpan integer minor serta memformat output melalui `Intl.NumberFormat` dan `Intl.DateTimeFormat`.

## Referensi resmi

- [MDN · `Array.prototype.toSorted()` & Non-Mutating Array Methods](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toSorted)
- [MDN · `Object.groupBy()`, `Object.is()`, & `structuredClone()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/groupBy)
- [MDN · `WeakMap` & Inheritance / Prototype Chain](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Inheritance_and_the_prototype_chain)
- [MDN · `Intl.NumberFormat` & `Intl.DateTimeFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl)

---

← [F06 · JavaScript 1: variabel, fungsi, closure & scope](../F06-javascript-1-variabel-fungsi-closure-dan-scope/README.md) · [Fondasi](../README.md) · [Silabus](../../SILABUS.md) · [F08 · JavaScript 3: Event Loop, Promise, async/await & fetch](../F08-javascript-3-event-loop-promise-async-await-dan-fetch/README.md) →
