# F14 · Kontrak API web: REST, RFC 9457, OpenAPI & CORS

> **Bagian:** 00 · Fondasi bersama · **Level:** Pemula · **Estimasi:** ±4 jam
>
> **Prasyarat:** [F13 · Dasar testing web: Vitest & DOM testing](../F13-dasar-testing-web-vitest-dan-dom-testing/README.md)

Di antara tim frontend dan tim backend, gesekan paling sering muncul bukan karena syntax JavaScript sulit, melainkan karena perubahan diam-diam pada kontrak HTTP: nama field JSON berubah dari `total_idr` ke `amount`, format error berubah dari `{ error: '...' }` menjadi HTML `502 Bad Gateway`, atau endpoint mengembalikan timestamp UTC mentah yang langsung ditampilkan sebagai jam pagi di browser pengguna Makassar. Modul ini membahas disiplin kontrak API web yang siap production—mulai dari konvensi REST modern (`Idempotency-Key` dan **[cursor pagination](../../05-lampiran/glosarium.md#cursor-pagination)**), standar error **[Problem Details (RFC 9457)](../../05-lampiran/glosarium.md#problem-details)**, generasi tipe TypeScript otomatis dari **[OpenAPI](../../05-lampiran/glosarium.md#openapi)**, isolasi lewat **[Anti-Corruption Layer (ACL)](../../05-lampiran/glosarium.md#acl)** termasuk konversi UTC ke WIB/WITA/WIT, hingga kebijakan **[CORS](../../05-lampiran/glosarium.md#cors)** yang aman.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Menerapkan konvensi REST berbasis HTTP status code tepat guna, header `Idempotency-Key` untuk mutasi aman retry, serta membandingkan cursor pagination terhadap offset pagination.
2. Mem-parse respons error standar RFC 9457 (`application/problem+json`) beserta fallback aman ketika reverse proxy membalas HTML non-JSON seperti `502`/`504`.
3. Menghasilkan kontrak tipe TypeScript secara deterministik dari berkas spesifikasi `openapi.json` memakai generator OpenAPI otomatis di langkah build.
4. Membangun Anti-Corruption Layer yang memetakan DTO wire dari API menjadi model domain UI lengkap dengan validasi nominal Rupiah integer serta konversi waktu UTC ke zona `Asia/Jakarta` (WIB), `Asia/Makassar` (WITA), dan `Asia/Jayapura` (WIT).
5. Merancang konfigurasi CORS sisi server dan mengerti peran header `Access-Control-Allow-Origin` allowlist bersama `Vary: Origin`.

## Konsep

### Masalah yang diselesaikan

Ketika tim frontend mengetik ulang tipe respons backend secara manual ke dalam folder `src/types/`, ketidakcocokan cepat sekali muncul setelah dua atau tiga sprint pengembangan. Backend mengganti nilai status pesanan dari `'done'` menjadi `'paid'` atau menambahkan properti baru, sementara compiler frontend tetap diam hingga bug meledak di komputer pelanggan. Kesalahan serupa terjadi saat UI membaca pesan gagal secara naif dengan `await res.json()` tanpa memeriksa header `Content-Type` atau tanpa menyamakan struktur error validasi di tiap endpoint.

Di sisi transaksi uang dan daftar berskala besar, dua jebakan lain sering luput dari perhatian pemula. Pertama, mengandalkan offset pagination (`?page=2&limit=20`) pada linimasa transaksi aktif menyebabkan item bergeser muncul ganda ketika ada transaksi baru masuk di halaman pertama. Kedua, membiarkan tombol bayar atau skrip auto-retry mengirim `POST /orders` berkali-kali saat koneksi seluler tersendat akan menciptakan pesanan ganda jika endpoint tidak menerapkan pengawalan idempotensi.

### Konvensi REST: status code, Idempotency-Key, dan cursor vs offset pagination

Protokol HTTP sudah menyediakan kosakata status code semantik agar client tidak perlu menebak apakah request berhasil, bermasalah di input klien, atau mengalami gangguan server sementara:

| Kelompok status | Contoh spesifik | Makna di frontend | Kebijakan retry klien |
|---|---|---|---|
| `2xx` Sukses | `200 OK`, `201 Created`, `204 No Content` | Data siap di-parse (`204` tidak memiliki body) | Tidak perlu retry |
| `4xx` Error klien | `400 Bad Request`, `401`, `403`, `404`, `409 Conflict`, `422 Unprocessable Content` | Permintaan ditolak karena token, validasi field, atau konflik state | **Jangan retry** tanpa aksi pengguna (`429` boleh tunda sesuai `Retry-After`) |
| `5xx` Error server | `500 Internal Server Error`, `502 Bad Gateway`, `503 Service Unavailable` | Kegagalan upstream atau beban berlebih sementara | Boleh retry terbatas hanya pada `GET`/`HEAD` atau `POST` ber-idempotency key |

Untuk operasi mutasi keuangan atau checkout (`POST /orders`, `POST /payments`), frontend wajib membangkitkan UUID unik per aksi pengguna (`crypto.randomUUID()`) dan mengirimkannya pada header [**`Idempotency-Key`**](../../05-lampiran/glosarium.md#idempotency-key). Server menyimpan pasangan kunci tersebut beserta hash SHA-256 isi body request:

- Bila permintaan persis sama terkirim dua kali karena koneksi putus sebelum respons tiba, server mengembalikan salinan respons awal (`201 Created` disertai penanda `X-Idempotent-Replayed: true`) tanpa memotong saldo dua kali.
- Bila kunci yang sama dipakai untuk nominal atau pelanggan berbeda, server menolak keras dengan status **`409 Conflict`** agar bug logika UI segera ketahuan.

Kunci penting mengelola `Idempotency-Key` di sisi UI adalah siklus hidup pembangkitannya: hasilkan satu UUID baru begitu keranjang atau ringkasan nominal checkout dikunci, pertahankan kunci yang persis sama di seluruh percobaan retry otomatis akibat timeout atau gangguan jaringan, lalu segera ganti dengan UUID baru hanya setelah respons sukses diterima atau setelah pengguna mengubah jumlah maupun item pesanan. Untuk respons `429 Too Many Requests` dan `503 Service Unavailable`, baca header `Retry-After` (baik bernilai jumlah detik numerik maupun timestamp HTTP-date) sebagai penundaan minimum sebelum memicu percobaan ulang.

Sementara itu untuk endpoint daftar pesanan yang terus bertambah, pilih **[cursor pagination](../../05-lampiran/glosarium.md#cursor-pagination)** (`?cursor=ey...&limit=20`) alih-alih offset pagination (`?page=2`): cursor menunjuk penanda item terakhir (misalnya ID atau pasangan waktu+ID yang di-encode `base64url`) sehingga sisipan baris baru di halaman pertama tidak pernah menggeser halaman berikutnya atau memunculkan baris kembar. Gunakan offset hanya pada laporan arsip statis yang jarang berubah dan mengharuskan loncat langsung ke nomor halaman tertentu.

Penting juga menjaga kontrak negosiasi konten (`Accept: application/problem+json, application/json`) pada HTTP client agar gateway dan layanan backend selalu tahu bahwa frontend mengharapkan payload terstruktur yang dapat di-parse secara deterministik di setiap jalur kegagalan.

### Mem-parse standar error Problem Details (RFC 9457) di client

Alih-alih setiap layanan backend menciptakan format error berbeda (`{ message }`, `{ msg }`, atau `{ error_desc }`), standar Internet Engineering Task Force **[RFC 9457](../../05-lampiran/glosarium.md#problem-details)** (memperbarui RFC 7807) membakukan format JSON error dengan media type `application/problem+json` dan lima field resmi:

- `type`: URI pengenal jenis masalah (default `'about:blank'` bila tidak dispesifikasikan).
- `title`: ringkasan singkat yang dapat dibaca manusia untuk jenis error tersebut.
- `status`: kode status HTTP numerik persis sama dengan status header respons.
- `detail`: penjelasan spesifik terjadinya kegagalan pada request ini (aman ditampilkan atau di-log setelah disanitasi).
- `instance`: URI path spesifik tempat error muncul, ditambah field ekstensi seperti array `errors: [{ field, message }]` untuk menandai kolom form UI yang bermasalah.

Kunci keamanannya di browser: selalu baca respons gagal dengan **satu** kali pemanggilan `const bodyText = await res.text()`, periksa kecocokan header `content-type` terhadap `/application\/(?:problem\+)?json/i`, lalu jalankan `JSON.parse(bodyText)` ke tipe `unknown`. Dengan begitu, balasan HTML `502 Bad Gateway` dari reverse proxy Nginx atau Cloudflare langsung ditangani fallback bersih alih-alih meledak menjadi `SyntaxError: Unexpected token '<'`.

Perhatikan implementasi parser tahan banting pada `kode/src/problem-details.ts`:

```typescript
// File: src/problem-details.ts
export interface FieldViolation {
  readonly field: string;
  readonly message: string;
}

export interface ProblemDetails {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly detail?: string;
  readonly instance?: string;
  readonly errors?: readonly FieldViolation[];
}

export class ProblemDetailsError extends Error {
  readonly problem: ProblemDetails;

  constructor(problem: ProblemDetails) {
    super(problem.detail ?? `${problem.title} (HTTP ${problem.status})`);
    this.name = 'ProblemDetailsError';
    this.problem = problem;
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFieldViolation(item: unknown): item is FieldViolation {
  return (
    isPlainObject(item) &&
    typeof item.field === 'string' &&
    item.field.trim().length > 0 &&
    typeof item.message === 'string'
  );
}

export function isProblemDetails(value: unknown): value is ProblemDetails {
  if (!isPlainObject(value)) return false;
  if (typeof value.title !== 'string' || typeof value.status !== 'number') return false;
  if (value.type !== undefined && typeof value.type !== 'string') return false;
  if (value.detail !== undefined && typeof value.detail !== 'string') return false;
  if (value.instance !== undefined && typeof value.instance !== 'string') return false;
  if (value.errors !== undefined && (!Array.isArray(value.errors) || !value.errors.every(isFieldViolation))) {
    return false;
  }
  return Number.isInteger(value.status) && value.status >= 100 && value.status <= 599;
}

export async function parseErrorResponse(res: Response): Promise<ProblemDetailsError> {
  const contentType = res.headers.get('content-type') ?? '';
  const bodyText = await res.text();

  if (/application\/(?:problem\+)?json/i.test(contentType) && bodyText.trim().length > 0) {
    try {
      const parsed: unknown = JSON.parse(bodyText);
      if (isProblemDetails(parsed)) {
        const normalized: ProblemDetails = {
          type: typeof parsed.type === 'string' && parsed.type.length > 0 ? parsed.type : 'about:blank',
          title: parsed.title,
          status: parsed.status,
          ...(parsed.detail !== undefined ? { detail: parsed.detail } : {}),
          ...(parsed.instance !== undefined ? { instance: parsed.instance } : {}),
          ...(parsed.errors !== undefined ? { errors: parsed.errors } : {}),
        };
        return new ProblemDetailsError(normalized);
      }
    } catch {
      // Abaikan kegagalan parsing JSON dan lanjut ke fallback aman RFC 9457
    }
  }

  return new ProblemDetailsError({
    type: 'about:blank',
    title: res.statusText || `HTTP ${res.status}`,
    status: res.status,
    detail: `Server membalas HTTP ${res.status} tanpa payload Problem Details valid.`,
  });
}
```

### Codegen tipe TypeScript dari OpenAPI & Anti-Corruption Layer (ACL + UTC ke WIB/WITA/WIT)

**[OpenAPI](../../05-lampiran/glosarium.md#openapi)** (versi 3.0 atau 3.1) adalah kontrak dokumen YAML/JSON netral bahasa yang menjelaskan seluruh endpoint, parameter, body request, dan struktur respons backend. Dengan menjalankan generator kontrak di langkah build atau CI (`pnpm run codegen`), frontend membangkitkan file `src/generated/api-schema.d.ts` langsung dari `openapi.json` tanpa overhead runtime satu byte pun. Begitu backend mengubah nama kolom pada spesifikasi OpenAPI lalu UI menjalankan ulang `pnpm run codegen` diikuti `tsc --noEmit`, compiler TypeScript langsung menunjuk seluruh lokasi mapper yang perlu diperbarui.

> [!NOTE]
> Compiler native **TypeScript 7.0** menghapus JavaScript Compiler AST API lama seperti `ts.factory` dan `ts.SyntaxKind`. Oleh sebab itu, generator OpenAPI generasi lama (`openapi-typescript` 7.x atau wrapper berbasis AST JS) memerlukan TypeScript 5/6 atau harus diganti dengan generator bebas AST compiler seperti skrip `scripts/generate-openapi-types.ts` pada modul ini (atau generator komersial berbasiskan emitter teks mandiri).

Namun jangan berhenti pada codegen mentah! Jangan menyebarkan properti wire bergaya `snake_case` milik server (`customer_name`, `total_idr`, `created_at_utc`) ke puluhan komponen UI. Di antara batas jaringan dan komponen UI, pasanglah **[Anti-Corruption Layer (ACL)](../../05-lampiran/glosarium.md#acl)**:

```mermaid
flowchart LR
    SPEC["openapi.json"] -->|pnpm run codegen| GEN["src/generated/api-schema.d.ts"]
    SRV["Response API (snake_case + UTC + integer IDR)"] --> VAL["Validator Runtime"]
    GEN --> ACL["Mapper ACL (order-acl.ts)"]
    VAL --> ACL
    ACL -->|camelCase + Rp terformat + WIB/WITA/WIT| UI["Komponen UI Domain"]
```

Tugas lapisan ACL tiga lapis sekaligus:
1. Memvalidasi struktur runtime (`isOrderWireDto`) termasuk memastikan `total_idr` adalah integer aman non-negatif (`Number.isSafeInteger`).
2. Menerjemahkan nama field serta menyusun model UI (`OrderDomainModel` camelCase) sehingga perubahan kecil di wire JSON hanya berdampak ke satu file mapper ACL, bukan lima puluh komponen layar.
3. Mengonversi waktu **UTC ISO-8601** menjadi zona waktu lokal pengguna di Indonesia (**WIB / `Asia/Jakarta`**, **WITA / `Asia/Makassar`**, atau **WIT / `Asia/Jayapura`**) lewat `Intl.DateTimeFormat('id-ID', ...)` hanya di batas tampilan, sambil menyimpan nilai UTC asli bila perlu dikirim kembali ke API.

Amati bagaimana `kode/src/order-acl.ts` memadukan tipe hasil OpenAPI codegen dengan fungsi mapper ACL serta formatter zona waktu Indonesia:

```typescript
// File: src/order-acl.ts
import type { components } from './generated/api-schema.d.ts';

export type OrderWireDto = components['schemas']['OrderDto'];
export type OrderStatus = OrderWireDto['status'];
export type IndonesiaTimeZone = 'Asia/Jakarta' | 'Asia/Makassar' | 'Asia/Jayapura';

export interface OrderDomainModel {
  readonly orderId: string;
  readonly customerName: string;
  readonly totalIdr: number;
  readonly formattedTotalIdr: string;
  readonly createdAtUtc: string;
  readonly createdAtLocal: string;
  readonly timeZoneLabel: string;
  readonly status: OrderStatus;
}

const TIMEZONE_LABELS: Record<IndonesiaTimeZone, string> = {
  'Asia/Jakarta': 'WIB',
  'Asia/Makassar': 'WITA',
  'Asia/Jayapura': 'WIT',
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isOrderWireDto(value: unknown): value is OrderWireDto {
  if (!isPlainObject(value)) return false;
  return (
    typeof value.order_id === 'string' &&
    value.order_id.trim().length > 0 &&
    typeof value.customer_name === 'string' &&
    value.customer_name.trim().length > 0 &&
    typeof value.total_idr === 'number' &&
    Number.isSafeInteger(value.total_idr) &&
    value.total_idr >= 0 &&
    typeof value.created_at_utc === 'string' &&
    !Number.isNaN(Date.parse(value.created_at_utc)) &&
    (value.status === 'pending' || value.status === 'paid' || value.status === 'cancelled')
  );
}

export function formatUtcToIndonesiaZone(
  isoUtc: string,
  timeZone: IndonesiaTimeZone = 'Asia/Jakarta',
): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`Timestamp UTC tidak valid: "${isoUtc}"`);
  }
  const formatted = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
  }).format(date);
  return `${formatted} ${TIMEZONE_LABELS[timeZone]}`;
}

export function mapOrderDtoToDomain(
  dto: Readonly<OrderWireDto>,
  timeZone: IndonesiaTimeZone = 'Asia/Jakarta',
): OrderDomainModel {
  if (!isOrderWireDto(dto)) {
    throw new TypeError('Payload OrderWireDto tidak memenuhi kontrak domain.');
  }
  const formattedTotalIdr = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(dto.total_idr);

  return {
    orderId: dto.order_id,
    customerName: dto.customer_name.trim(),
    totalIdr: dto.total_idr,
    formattedTotalIdr,
    createdAtUtc: dto.created_at_utc,
    createdAtLocal: formatUtcToIndonesiaZone(dto.created_at_utc, timeZone),
    timeZoneLabel: TIMEZONE_LABELS[timeZone],
    status: dto.status,
  };
}
```

### Kebijakan CORS allowlist & `Vary: Origin`

Seperti dipelajari sekilas pada Modul F01, browser menegakkan Same-Origin Policy apabila aplikasi SPA di `https://nusamarket.test` menembak API di `https://api.nusamarket.test`. Server API harus mengizinkan origin pemanggil melalui header **`Access-Control-Allow-Origin`** dan merespons preflight `OPTIONS` dengan status `204` beserta daftar method dan header diizinkan (seperti `Idempotency-Key` pada `Access-Control-Allow-Headers`).

Dua aturan wajib saat menyetel CORS di sisi API atau reverse proxy:
- **Selalu pakai allowlist eksplisit, jangan pernah wildcard `*` bersama kredensial atau refleksi buta header `Origin`:** Memantulkan kembali header `Origin` sembarang dari request membuka akses pembacaan API terautentikasi dari situs penyerang mana pun! Hanya kembalikan `Access-Control-Allow-Origin: <origin>` apabila origin tersebut terdaftar di `allowedOrigins`.
- **Selalu kirim [**`Vary: Origin`**](../../05-lampiran/glosarium.md#vary-header):** Memberi tahu proxy CDN maupun cache browser agar tidak membagikan respons yang sudah ditandai untuk `https://nusamarket.test` kepada permintaan dari domain lain.

## Praktik

Pada direktori `kode/` modul F14 tersedia spesifikasi `openapi.json`, generator kontrak `scripts/generate-openapi-types.ts` yang menghasilkan `src/generated/api-schema.d.ts`, mock server REST lokal di `src/rest-mock-server.ts`, mapper ACL `src/order-acl.ts`, parser RFC 9457 `src/problem-details.ts`, skrip demo CLI `src/demo.ts`, serta suite integration test Node.js 26.

### Langkah 1 · Amati server REST mock (`Idempotency-Key`, cursor pagination, CORS) di `src/rest-mock-server.ts`

Perhatikan bagaimana server mock menerapkan `Vary: Origin`, allowlist CORS, cursor pagination berbasis `base64url`, serta deteksi replay dan konflik payload SHA-256 pada `Idempotency-Key` di `kode/src/rest-mock-server.ts`:

```typescript
// File: src/rest-mock-server.ts
      res.setHeader('Vary', 'Origin');
      const reqOrigin = req.headers.origin;
      if (typeof reqOrigin === 'string' && allowSet.has(reqOrigin)) {
        res.setHeader('Access-Control-Allow-Origin', reqOrigin);
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Idempotency-Key');
      }

      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }
```

Dan perhatikan mekanisme pengecekan duplikasi body dengan hash SHA-256 sebelum mencatat pesanan baru:

```typescript
// File: src/rest-mock-server.ts
        const canonical = {
          customer_name: (rec.customer_name as string).trim(),
          total_idr: rec.total_idr as number,
        };
        const payloadHash = hashCanonical(canonical);
        const existing = idempotencyStore.get(idemKey);
        if (existing !== undefined) {
          if (existing.payloadHash !== payloadHash) {
            sendProblem(res, {
              type: 'https://nusamarket.test/problems/idempotency-conflict',
              title: 'Konflik Idempotency-Key',
              status: 409,
              detail: 'Kunci idempotensi yang sama tidak boleh dipakai untuk payload nominal atau nama berbeda.',
              instance: '/orders',
            });
            return;
          }
          res.writeHead(existing.statusCode, {
            'Content-Type': 'application/json; charset=utf-8',
            'X-Idempotent-Replayed': 'true',
          });
          res.end(existing.body);
          return;
        }
```

### Langkah 2 · Bangkitkan tipe dari `openapi.json`, jalankan demo, dan cek typecheck

Masuk ke folder `kode/` modul F14 lalu jalankan instalasi paket, codegen tipe OpenAPI, dan skrip demo CLI:

```powershell
Set-Location .\00-fondasi\F14-kontrak-api-web-rest-rfc-9457-openapi-dan-cors\kode
pnpm install
pnpm run codegen
pnpm start
pnpm run typecheck
```

Buka berkas `src/generated/api-schema.d.ts` di editor Anda dan amati bagaimana tipe `components['schemas']['OrderDto']` beserta struktur response `201`, `409`, dan `422` otomatis tercipta presisi dari `openapi.json`.

### Langkah 3 · Jalankan integration test & verifikasi menyeluruh modul F14

```powershell
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan: codegen OpenAPI, `tsc --noEmit`, suite test di `kode/` maupun seluruh `solusi/latihan-1..4` lulus sempurna dengan penutup:

```text
SEMUA LULUS (6/6 pemeriksaan Modul F14).
```

## Konvensi & best practice production

- **Jadikan berkas `openapi.json` / `openapi.yaml` (bukan tipe ketikan manual) sebagai sumber kebenaran:** Otomatiskan pengecekan drift di CI agar PR gagal apabila spesifikasi API berubah tanpa memperbarui berkas generated `.d.ts`.
- **Wajibkan `Idempotency-Key` pada endpoint pembuatan pesanan atau transaksi pembayaran:** Simpan key selama 24 jam (minimal) beserta hash body request pada server agar retry jaringan klien selalu memutar ulang respons awal alih-alih mendebet ganda.
- **Jangan pernah menggabungkan waktu dan uang mentah langsung ke JSX/template komponen:** Pusatkan pembulatan integer Rupiah (`Intl.NumberFormat('id-ID')`) dan konversi UTC → WIB/WITA/WIT (`Intl.DateTimeFormat('id-ID', { timeZone })`) di utilitas ACL dan helper format teruji supaya konsisten serta aman hydration.
- **Paksa batas ukuran halaman (`limit <= 50`) dan gunakan cursor pagination untuk feed bertumbuh:** Mencegah beban query berat di server API serta menghilangkan baris kembar ketika halaman digulir pengguna.
- **Deteksi contract drift otomatis di pipeline CI:** Jalankan `pnpm run codegen` diikuti `git diff --exit-code src/generated/` bersama `tsc --noEmit` agar setiap pembaruan `openapi.json` yang belum disinkronkan ke layer ACL langsung memblokir merge pull request sebelum sampai ke production.
- **Gunakan format RFC 9457 (`application/problem+json`) di seluruh endpoint error:** Memudahkan helper frontend menampilkan banner error global sekaligus memetakan array `errors[]` langsung ke input form yang bersangkutan.

> [!IMPORTANT]
> **Di production:** me-render `new Intl.DateTimeFormat('id-ID').format(new Date())` tanpa menetapkan opsi **`timeZone`** eksplisit pada aplikasi SSR (Next.js / Angular SSR) dapat memicu **hydration mismatch**! Server cloud umumnya berjalan di zona UTC, sedangkan browser pengguna di Makassar berada di WITA (`UTC+8`). Selalu tetapkan zona waktu cabang atau preferensi pengguna secara eksplisit baik di server maupun di client.

## Kesalahan umum (anti-pattern)

### 1. Memanggil `await res.json()` saat `!res.ok` dan mengasumsikan semua error berbentuk JSON seragam

Banyak kode client langsung memanggil `.json()` saat menangani status error tanpa membaca teks mentah atau tipe konten lebih dulu:

```typescript
// File: src/problem-details.ts (salah)
// Pseudo-code, tidak untuk dijalankan
async function brokenParseError(res: Response) {
  const errBody = await res.json(); // Langsung meledak SyntaxError bila reverse proxy mengirim HTML 502!
  throw new Error(errBody.message);
}
```

Akibatnya: saat server upstream down dan Nginx mengembalikan halaman HTML `502 Bad Gateway`, fungsi `brokenParseError` memicu error parsing JSON membingungkan sehingga UI gagal menampilkan pesan gangguan layanan yang jelas kepada pengguna.

Perbaikannya: baca `await res.text()` satu kali, periksa header `content-type`, validasi bentuk RFC 9457 lewat `isProblemDetails`, dan sediakan fallback terstruktur bila body bukan JSON valid (seperti pada fungsi penuh `parseErrorResponse` di `kode/src/problem-details.ts`).

> [!WARNING]
> **Jebakan:** di HTTP `Fetch API`, stream `res.body` hanya boleh dikonsumsi **satu kali**. Memanggil `await res.json()` lalu masuk blok `catch` dan memanggil lagi `await res.text()` akan melempar `TypeError: Body has already been used`! Selalu baca `await res.text()` lebih dahulu baru jalankan `JSON.parse()` atas teks tersebut.

### 2. Mengonsumsi field `snake_case` & UTC mentah di puluhan komponen UI tanpa Anti-Corruption Layer

Menyebarluaskan nama field DTO jaringan langsung ke template komponen mengunci seluruh UI ke format backend versi lama:

```typescript
// File: src/order-acl.ts (salah)
// Pseudo-code, tidak untuk dijalankan
function brokenRenderRow(rawOrder: { customer_name: string; created_at_utc: string; total_idr: number }) {
  return `${rawOrder.customer_name} - Rp ${rawOrder.total_idr} - ${rawOrder.created_at_utc}`;
}
```

Akibatnya: ketika spesifikasi OpenAPI merapikan nama properti atau format status, ratusan baris komponen ikut rusak dan waktu yang ditampilkan ke pelanggan masih berupa string mentah `'2026-05-01T02:00:00Z'`.

Perbaikannya: bungkus transformasi di satu fungsi ACL `mapOrderDtoToDomain` yang memvalidasi DTO wire serta mengonversi nominal Rupiah dan zona waktu Indonesia sebelum dipakai layer UI.

## Di dunia nyata

- **Consumer e-commerce (NusaMarket):** Tim memisahkan kontrak checkout `POST /orders` menggunakan `Idempotency-Key` berbasis UUID v4 bersama standar error RFC 9457 `422` sehingga error validasi stok habis otomatis muncul menyorot item terkait tanpa risiko pesanan ganda ketika user menekan ulang tombol bayar di jaringan kereta seluler.
- **Portal core banking enterprise (FinCore):** Spesifikasi OpenAPI yang diterbitkan tim backend Spring Boot di-generate otomatis menjadi tipe TypeScript di pipeline CI lewat skrip codegen skema lalu dipetakan lewat layer ACL menuju model UI dengan zona waktu cabang operasional (`Asia/Jakarta`, `Asia/Makassar`, `Asia/Jayapura`).
- **Konsol booking SaaS (AntreRapi):** Endpoint riwayat antrean harian bermigrasi dari offset pagination ke cursor pagination agar perawat di meja resepsionis tidak melihat baris pasien muncul dua kali saat pasien baru melakukan check-in bersamaan.

## Latihan

Setiap latihan di bawah dilengkapi implementasi referensi dan automated test TypeScript 7.0 + Node.js 26 pada `solusi/latihan-1` hingga `solusi/latihan-4`. Selesaikan secara mandiri sebelum membuka jawaban.

1. **[Dasar] Cursor Pagination Stabil Berbasis Base64URL (`solusi/latihan-1`)**: implementasikan `encodeCursor`, `decodeCursor`, dan `paginateByCursor` yang menyematkan ID item terakhir sehingga penyisipan data baru di awal daftar sebelum halaman kedua diminta tidak menduplikasi baris.
   - *Kriteria selesai:* `tsc --noEmit` dan test di `solusi/latihan-1` membuktikan halaman kedua tetap mengembalikan `['TX-2', 'TX-1']` meskipun `TX-5` baru saja disisipkan di depan.
2. **[Menengah] Parser Error RFC 9457 ke Peta Error Form UI (`solusi/latihan-2`)**: tulis `mapResponseToUiError(res: Response)` yang mengekstrak `detail` serta array `errors[]` ke objek `fieldErrors`, sekaligus tahan terhadap balasan HTML `504 Gateway Timeout` tanpa melempar `SyntaxError`.
   - *Kriteria selesai:* test `solusi/latihan-2` sukses memetakan error field `email` dan `phone` pada `application/problem+json` serta mengembalikan fallback aman pada respons HTML.
3. **[Menengah] Mapper Anti-Corruption Layer & Konverter UTC Indonesia (`solusi/latihan-3`)**: implementasikan `mapInvoiceFromUnknownDto(rawDto, zone)` untuk memvalidasi input `unknown` (menolak float `amount_idr` atau timestamp invalid), memetakan `snake_case` ke model UI `camelCase`, serta memformat waktu WIB/WITA/WIT.
   - *Kriteria selesai:* test `solusi/latihan-3` lolos verifikasi format IDR serta perbedaan label waktu `WIB`, `WITA`, dan `WIT`.
4. **[Tantangan] Store `Idempotency-Key` & Kebijakan Header CORS Aman (`solusi/latihan-4`)**: bangun `createIdempotencyStore()` dengan SHA-256 hash body (mengembalikan `replayed` saat payload sama dan `409` konflik saat payload berubah) bersama `buildSafeCorsHeaders` yang mewajibkan `Vary: Origin` serta menolak kombinasi ilegal `*` dengan `allowCredentials: true`.
   - *Kriteria selesai:* seluruh skenario replay, konflik `409`, allowlist CORS, dan penolakan wildcard+credentials lulus di `solusi/latihan-4`.

## Ringkasan

- Gunakan status code HTTP standar (`2xx` sukses, `4xx` salah klien, `5xx` error server) dan sertakan header `Idempotency-Key` pada endpoint mutasi agar retry jaringan tidak menciptakan transaksi ganda.
- Pilih cursor pagination (`base64url` anchor ID) untuk daftar transaksi yang bertumbuh dinamis guna mencegah pergeseran atau duplikasi baris antar-halaman.
- Terapkan format error **RFC 9457 Problem Details** (`application/problem+json`) dan parse respons gagal secara defensif lewat satu kali baca `res.text()`.
- Bangkitkan tipe TypeScript otomatis dari `openapi.json` memakai langkah `codegen` terotomatisasi, lalu terjemahkan lewat **Anti-Corruption Layer** agar UI tetap terisolasi dari nama kolom wire DTO serta menampilkan zona waktu WIB/WITA/WIT dengan akurat.
- Lindungi API lintas domain memakai allowlist `Access-Control-Allow-Origin` eksplisit yang selalu dipasangkan dengan header `Vary: Origin`.

## Referensi resmi

- [IETF RFC 9457 · Problem Details for HTTP APIs](https://www.rfc-editor.org/rfc/rfc9457.html)
- [OpenAPI Initiative · OpenAPI Specification v3.1.0](https://spec.openapis.org/oas/v3.1.0.html)
- [openapi-typescript Documentation (untuk toolchain TS 5/6)](https://openapi-ts.dev/)
- [MDN Web Docs · Cross-Origin Resource Sharing (CORS)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS)
- [MDN Web Docs · `Intl.DateTimeFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat)

---

← [F13 · Dasar testing web: Vitest & DOM testing](../F13-dasar-testing-web-vitest-dan-dom-testing/README.md) · [Fondasi](../README.md) · [Silabus](../../SILABUS.md) · [F15 · Keamanan web dasar: XSS, CSRF, CSP & autentikasi browser](../F15-keamanan-web-dasar-xss-csrf-csp-dan-autentikasi-browser/README.md) →
