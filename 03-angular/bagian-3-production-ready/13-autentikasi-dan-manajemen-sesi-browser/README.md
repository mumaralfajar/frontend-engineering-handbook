# Modul 13 · Autentikasi & Manajemen Sesi Browser

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian III:** Production-ready · **Level:** Menengah · **Estimasi:** ±5 jam
>
> **Prasyarat:** Menguasai `HttpClient`, `HttpInterceptorFn`, dan route guards (Modul 05, 09).

Pada modul ini kita merancang autentikasi browser yang aman untuk **FinCore Portal** (`*.fincore.test`): pola [BFF](../../../05-lampiran/glosarium.md#bff) vs [OAuth 2.0](../../../05-lampiran/glosarium.md#oauth-2) + [PKCE](../../../05-lampiran/glosarium.md#pkce), antrean [Single-flight refresh](../../../05-lampiran/glosarium.md#single-flight-refresh) berbasis `sessionEpoch`, validasi origin tepercaya lewat [InjectionToken](../../../05-lampiran/glosarium.md#injection-token), functional route guard, dan sinkronisasi logout lintas tab dengan `BroadcastChannel`. Desain yang keliru dapat memicu pencurian identitas teller, pencabutan sesi massal saat token rotation aktif, hingga kebocoran data nasabah yang melanggar [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp) (`BR-01`, `BR-04`).

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Membedakan [BFF](../../../05-lampiran/glosarium.md#bff) ([HttpOnly cookie](../../../05-lampiran/glosarium.md#httponly-cookie)) dengan [OAuth 2.0](../../../05-lampiran/glosarium.md#oauth-2) + [PKCE](../../../05-lampiran/glosarium.md#pkce) in-memory di Angular 22 guna menghindari penyimpanan token di [Web Storage](../../../05-lampiran/glosarium.md#web-storage).
2. Mengonfigurasi `AuthSessionService` berbasis [Signal](../../../05-lampiran/glosarium.md#signal) yang dimulai logout (`null`), menerapkan `sessionEpoch` untuk menolak refresh terlambat setelah logout, serta menjaga listener `BroadcastChannel('fincore-auth')` permanen dengan cleanup `DestroyRef`.
3. Membuat `authRefreshInterceptor` (`HttpInterceptorFn`) yang memvalidasi URL terhadap `FINCORE_TRUSTED_API_ORIGINS` (`isTrustedAuthUrl`) sebelum melampirkan `Authorization: Bearer ...` dan menyatukan respons `401` paralel lewat `shareReplay(1)`.
4. Melindungi rute maker-checker FinCore (`BR-01`) menggunakan `CanActivateFn` dan `CanMatchFn` agar lazy chunk sensitif tidak diunduh oleh role yang tidak berhak.
5. Menguji seluruh skenario kritis sesi dengan [Vitest](../../../05-lampiran/glosarium.md#vitest) 5 pada mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless) serta memigrasi pola legacy (`HttpInterceptor` class, Karma/Jasmine, Protractor, dan `ErrorHandler` yang membocorkan PII).

## Konsep

### Masalah yang diselesaikan

Portal operasional perbankan seperti FinCore Portal (`https://portal.fincore.test`) diakses oleh teller (`MAKER`) dan supervisor (`CHECKER`) untuk melihat data nasabah CIF, memeriksa mutasi rekening, dan memproses persetujuan dual-control (`BR-01`). Satu kali seorang teller membuka layar ringkasan transaksi, dashboard secara otomatis menembak beberapa request API secara paralel—misalnya daftar CIF nasabah, mutasi terbaru, antrean persetujuan nominal besar, dan status limit cabang.

Bayangkan apa yang terjadi jika `accessToken` kebetulan kedaluwarsa tepat ketika lima request tersebut meluncur bersamaan:

- Tanpa koordinasi antrean, kelima request menerima `401 Unauthorized` dan mengirim `/api/auth/refresh` serentak memakai refresh token yang sama. Pada Identity Provider modern (seperti Keycloak) dengan **Refresh Token Rotation**, panggilan pertama merotasi token, sedangkan panggilan berikutnya masih membawa token lama sehingga dideteksi sebagai **token replay** dan seluruh sesi langsung dicabut.
- Bila teller menekan **Keluar** saat satu refresh masih menggantung di jaringan lambat, respons yang tiba belakangan dapat menulis ulang token baru ke state. Sesi pun hidup kembali (**zombie session**), berisiko mengekspos data nasabah ke pengguna berikutnya di workstation cabang.
- Bila HTTP interceptor melampirkan header `Authorization: Bearer ...` ke semua URL tanpa validasi, satu panggilan ke CDN pihak ketiga atau URL protocol-relative `//evil.example/collect` dapat membocorkan token aktif keluar dari domain `*.fincore.test`.

Modul ini menyatukan solusi atas ketiga masalah tersebut—ditambah isolasi token dari serangan [XSS](../../../05-lampiran/glosarium.md#xss), proteksi chunk rute per role, dan sinkronisasi logout lintas tab—dalam arsitektur Angular 22 yang ringkas, reaktif dengan Signals, dan mudah diuji secara deterministik.

### 1. Memilih arsitektur autentikasi browser: BFF vs OAuth 2.0 + PKCE in-memory

Sebelum menulis satu baris interceptor pun, keputusan paling berdampak di aplikasi web adalah **di mana token disimpan dan siapa yang berhak membacanya**. Di ekosistem aplikasi web klasik, pengembang sering menyimpan access token dan refresh token di `localStorage` atau `sessionStorage` karena dianggap praktis bertahan saat halaman di-refresh. Padahal, kedua API [Web Storage](../../../05-lampiran/glosarium.md#web-storage) tersebut dapat dibaca secara bebas oleh JavaScript mana pun yang berjalan di origin yang sama. Satu celah [XSS](../../../05-lampiran/glosarium.md#xss) ringan—atau satu script dependency pihak ketiga yang disusupi—cukup untuk mengekstrak seluruh token melalui `localStorage.getItem('token')` lalu menirukan sesi teller dari luar jaringan kantor.

Sebagai gantinya, standar industri saat ini (dirujuk dalam IETF *OAuth 2.0 for Browser-Based Applications*) mendorong dua pola utama yang menyingkirkan token sensitif dari penyimpanan persisten JavaScript:

1. **Backend-for-Frontend ([BFF](../../../05-lampiran/glosarium.md#bff)) berbasis cookie aman:** Browser tidak pernah memegang access token maupun refresh token. Aplikasi Angular memanggil BFF pada origin sama (`https://portal.fincore.test/api/...`). BFF mengelola Authorization Code Flow ke Keycloak, menyimpan token di session store server, lalu menerbitkan ID sesi buram melalui [HttpOnly cookie](../../../05-lampiran/glosarium.md#httponly-cookie) (`Secure`, `HttpOnly`, [SameSite](../../../05-lampiran/glosarium.md#samesite-cookie) `Lax`/`Strict`). Karena `HttpOnly` menutup akses `document.cookie`, XSS tidak dapat mencuri cookie secara langsung, sementara `SameSite` dan token anti-[CSRF](../../../05-lampiran/glosarium.md#csrf) menahan request lintas situs.
2. **OAuth 2.0 Authorization Code + [PKCE](../../../05-lampiran/glosarium.md#pkce) in-memory:** Bila belum ada BFF, Angular bertindak sebagai *public client*. Saat login, aplikasi membuat `code_verifier` acak dan `code_challenge` SHA-256 base64url (`S256`) agar authorization code yang disadap tidak dapat ditukar oleh penyerang. Setelah ditukar, `accessToken` berumur pendek (5–15 menit) **hanya** disimpan di Signal in-memory, sementara `refreshToken` idealnya tetap terisolasi di `HttpOnly` cookie.

| Kriteria | Token di `localStorage` | OAuth 2.0 + PKCE (in-memory) | Pola BFF (`HttpOnly` cookie) |
|---|---|---|---|
| Paparan terhadap pencurian token via XSS | Sangat tinggi (langsung terbaca) | Rendah untuk refresh token (cookie), terbatas di memori runtime untuk access token | Paling rendah (token tidak pernah masuk browser) |
| Risiko [CSRF](../../../05-lampiran/glosarium.md#csrf) | Rendah (memakai header eksplisit) | Rendah untuk API ber-header, perlu mitigasi pada endpoint refresh cookie | Wajib ditangani (`SameSite`, token CSRF, cek `Origin`) |
| Ketahanan saat reload tab (`F5`) | Bertahan (tidak disarankan) | Perlu *silent refresh* via `/api/auth/refresh` saat bootstrap | Otomatis bertahan lewat cookie sesi browser |
| Kompleksitas infrastruktur | Rendah | Sedang | Lebih tinggi (membutuhkan layanan proxy/BFF & session store) |
| Rekomendasi untuk FinCore Portal | Dilarang | Pilihan transisi atau API terpisah yang butuh bearer token | Pilihan utama untuk portal berregulasi ketat |

Dalam kode pendamping modul ini, `AuthSessionService` dan `authRefreshInterceptor` memodelkan mekanisme **in-memory access token** dengan endpoint `/api/auth/refresh` yang dalam implementasi produksi FinCore mengandalkan `HttpOnly; Secure; SameSite=Strict` refresh cookie (atau dijalankan di balik BFF yang menyederhanakan lapisan autentikasi). Dengan tidak pernah menyentuh `localStorage`, seluruh state token lenyap seketika saat tab ditutup atau halaman ditinggalkan.

### 2. Anatomi state sesi, kondisi awal logout, dan allowlist origin tepercaya

Pada aplikasi perbankan, state awal sistem wajib menganut prinsip **fail-closed**: sebelum menerima konfirmasi sesi valid, `AuthSessionService` dimulai dalam keadaan **logout (`null`)**. Di `kode/src/app/core/auth-session.service.ts`, nilai awal `sessionSignal` adalah `signal<AuthSession | null>(null)` sehingga `isAuthenticated` bernilai `false` sampai `setSession(...)` dipanggil.

Berdasarkan [Same-Origin Policy (SOP)](../../../05-lampiran/glosarium.md#sop) dan [CORS](../../../05-lampiran/glosarium.md#cors), browser membatasi pembacaan respons lintas origin, tetapi tidak mencegah kode aplikasi melampirkan header `Authorization` ke domain pihak ketiga. Oleh sebab itu, `authRefreshInterceptor` memvalidasi setiap URL memakai `isTrustedAuthUrl(url, allowedOrigins)` terhadap token [Dependency Injection](../../../05-lampiran/glosarium.md#dependency-injection) `FINCORE_TRUSTED_API_ORIGINS`:

- Path relatif berawalan `/` tunggal (`/api/cif`, `/api/mutations`) diizinkan karena selalu mengarah ke origin aplikasi saat ini.
- Path berawalan `//` (`//evil.example/collect`) **ditolak** lewat syarat `url.startsWith('/') && !url.startsWith('//')` karena diperlakukan browser sebagai *protocol-relative URL* yang melompat ke host lain.
- URL absolut di-parse via `new URL(url)` dan dicocokkan persis ke `allowedOrigins.includes(parsed.origin)` (default `['https://api.fincore.test']`). Pendekatan ini kebal terhadap tipuan prefix seperti `https://api.fincore.test.evil.example`.

Dengan [InjectionToken](../../../05-lampiran/glosarium.md#injection-token) ini, origin API dapat di-override per environment atau di dalam pengujian tanpa mengubah logika interceptor. Header `Authorization` juga tidak dilampirkan ulang ke `/api/auth/refresh` (`!isRefreshCall`) guna mencegah *infinite refresh loop*.

### 3. Single-flight token refresh dan ketahanan race condition dengan `sessionEpoch`

Alur [Single-flight refresh](../../../05-lampiran/glosarium.md#single-flight-refresh) adalah inti reliabilitas sesi modern. Ketika dua atau lebih request bisnis berjalan paralel (misalnya `GET /api/cif` dan `GET /api/mutations`) dan keduanya menerima `401 Unauthorized`, `authRefreshInterceptor` mendelegasikan pembaruan token ke `AuthSessionService.refreshSingleFlight()`.

Di dalam `refreshSingleFlight()`, kita menyimpan referensi Observable aktif pada properti privat `inFlightRefresh$`. Request pertama yang masuk melihat `inFlightRefresh$` bernilai `null`, sehingga ia membuat pipeline `http.post('/api/auth/refresh', {})` dan membungkusnya dengan operator `shareReplay(1)`. Mengapa `shareReplay(1)`? Karena `HttpClient.post` menghasilkan [Cold observable](../../../05-lampiran/glosarium.md#cold-observable) yang akan menembak request HTTP baru setiap kali ada subscriber baru. `shareReplay(1)` mengubah eksekusi tersebut menjadi satu panggilan bersama (multicasting) dan menyiarkan ulang token hasil refresh ke seluruh subscriber yang bergabung sebelum request selesai (bahkan jika subscriber berikutnya masuk tepat satu microtask setelah respons tiba).

Namun `shareReplay(1)` saja **belum cukup**. Ada tiga jebakan klasik yang harus ditutup:

1. **Pembersihan referensi saat selesai:** Tanpa reset `inFlightRefresh$ = null` di `finalize()`, panggilan refresh berikutnya tetap menerima token lama dari buffer `shareReplay(1)`.
2. **Pembatalan refresh terlambat lewat `sessionEpoch`:** Misalkan Request A memulai refresh saat `sessionEpoch === 1` (`startEpoch = 1`). Jika teller menekan **Keluar** atau menerima `LOGOUT` dari tab lain, `clearSessionLocal()` menaikkan `sessionEpoch` menjadi `2`, mengosongkan `inFlightRefresh$`, dan mengeset `sessionSignal` ke `null`. Ketika respons `/api/auth/refresh` lama tiba membawa `late-token`, cek `this.sessionEpoch !== startEpoch` di `switchMap` langsung melempar error sehingga sesi tetap `null`. Guard yang sama di `tap`, `catchError`, dan `finalize` turut mencegah refresh milik user A mengotori sesi baru user B saat berganti akun.
3. **Retry pada request asli yang di-clone:** Setelah `newToken` diterima, interceptor memanggil `next(req.clone({ setHeaders: { Authorization: \`Bearer \${newToken}\` } }))` di atas `req` bersih yang immutable.

Diagram berikut memvisualisasikan alur dua request paralel sekaligus jalur pembatalan saat `sessionEpoch` berubah akibat logout:

```mermaid
sequenceDiagram
    participant C as Komponen FinCore
    participant I as authRefreshInterceptor
    participant S as AuthSessionService
    participant API as Backend API /api

    C->>I: GET /api/cif (paralel)
    C->>I: GET /api/mutations (paralel)
    I->>API: 2 request dengan expired-token
    API-->>I: 401 Unauthorized (x2)
    I->>S: refreshSingleFlight() (startEpoch = 1)
    Note over S: shareReplay(1) menyatukan kedua pemanggil
    S->>API: 1x POST /api/auth/refresh
    alt Sesi masih aktif (sessionEpoch === startEpoch)
        API-->>S: 200 { accessToken: fresh-token-99 }
        S->>S: Perbarui sessionSignal & reset inFlightRefresh$
        S-->>I: Emit fresh-token-99 ke kedua retry
        I->>API: Ulangi /api/cif & /api/mutations (Bearer fresh-token-99)
        API-->>C: 200 OK (x2)
    else Logout terjadi saat refresh berjalan (sessionEpoch !== startEpoch)
        Note over S: clearSessionLocal() menaikkan sessionEpoch menjadi 2
        API-->>S: 200 { accessToken: late-token }
        S-->>I: throwError("Sesi telah diakhiri...")
        Note over S: sessionSignal tetap null (tidak hidup kembali)
    end
```

### 4. Sinkronisasi lintas tab dengan `BroadcastChannel` dan cleanup `DestroyRef`

Di meja kerja operasional cabang, teller hampir selalu membuka lebih dari satu tab browser: Tab 1 berisi pencarian nasabah CIF, Tab 2 menampilkan rincian mutasi rekening, dan Tab 3 membuka layar antrean otorisasi `BR-01`. Bila teller menekan **Keluar** di Tab 1 saat hendak meninggalkan meja, Tab 2 dan Tab 3 **tidak boleh** terus menampilkan saldo atau nomor rekening nasabah hanya karena state memori JavaScript antar tab terisolasi.

Browser menyediakan Web API standar `BroadcastChannel` untuk mengirim pesan *publish-subscribe* ringan antar tab, iframe, atau window pada origin yang sama tanpa menyentuh server dan tanpa menyimpan data apa pun di `localStorage`. Dalam `AuthSessionService`, kita membuka satu instance permanen `new BroadcastChannel('fincore-auth')` (dengan pengaman `typeof BroadcastChannel !== 'undefined'` agar aman dijalankan di lingkungan SSR atau runtime test terbatas).

Ada dua keputusan arsitektural penting pada kode nyata `auth-session.service.ts`:

- **Listener permanen dengan cleanup `DestroyRef`:** Listener `message` didaftarkan tepat satu kali di constructor service (bukan dipasang setiap kali tombol login/logout diklik agar tidak menggandakan handler). Ketika Injector root dihancurkan—misalnya di akhir setiap unit test Vitest atau saat teardown mikro-aplikasi—callback `this.destroyRef.onDestroy(...)` memanggil `removeEventListener('message', onMessage)` dan `close()`. Pembersihan eksplisit ini mencegah kebocoran memori dan mencegah instance service dari test sebelumnya ikut merespons broadcast pada test berikutnya.
- **Pemisahan `clearSessionLocal()` vs `clearSession()`:** Ketika Tab 1 menekan tombol Keluar, ia memanggil `clearSession()`, yang membersihkan sesi lokal via `clearSessionLocal()` lalu memancarkan `postMessage({ type: 'LOGOUT' })`. Di Tab 2, handler `onMessage` yang menerima `{ type: 'LOGOUT' }` **hanya** memanggil `clearSessionLocal()`, bukan `clearSession()`. Mengapa? Karena jika handler ikut memanggil `clearSession()`, Tab 2 akan mengirim ulang pesan `LOGOUT` ke Tab 1, Tab 1 mengirim balik ke Tab 2, dan terjadilah **broadcast echo loop** tak berujung.

```mermaid
flowchart LR
    T1["Tab 1: Teller klik Keluar"] --> CS["clearSession()"]
    CS --> L1["clearSessionLocal() (epoch++, signal = null)"]
    CS --> BC["BroadcastChannel('fincore-auth').postMessage(LOGOUT)"]
    BC --> T2["Tab 2: onMessage(LOGOUT)"]
    T2 --> L2["clearSessionLocal() (tanpa postMessage ulang)"]
    BC --> T3["Tab 3: onMessage(LOGOUT)"]
    T3 --> L3["clearSessionLocal() (tanpa postMessage ulang)"]
```

Catatan praktis untuk browser sangat lama atau lingkungan yang membatasi `BroadcastChannel`: tim enterprise dapat menambahkan fallback menggunakan event `window.addEventListener('storage', ...)` yang mendengarkan penulisan timestamp logout singkat (tanpa token atau PII) pada kunci seperti `fincore:logout-at`, lalu langsung menghapusnya. Untuk browser modern saat ini, `BroadcastChannel` sudah didukung penuh lintas Chrome, Edge, Firefox, dan Safari.

### 5. Route guard fungsional: `CanActivateFn` vs `CanMatchFn`

Setelah status sesi tersedia sebagai [Signal](../../../05-lampiran/glosarium.md#signal) yang reaktif di `AuthSessionService`, langkah berikutnya adalah menjaga rute navigasi Angular. Angular modern mendorong penggunaan fungsi guard murni (`CanActivateFn` dan `CanMatchFn`) dengan fungsi `inject()` alih-alih class yang mengimplementasikan interface `CanActivate`.

Perbedaan fundamental keduanya terletak pada **kapan** guard dieksekusi oleh Router:

- **`CanActivateFn` (`authCanActivateGuard`)**: dijalankan *setelah* rute cocok dan chunk JavaScript lazy route selesai diunduh, tepat sebelum komponen di-render. Guard ini cocok untuk memeriksa status login dasar (`isAuthenticated()`) pada halaman yang boleh diunduh bundle UI umumnya atau ketika Anda ingin mengarahkan pengguna ke halaman login dengan `UrlTree`.
- **`CanMatchFn` (`roleCanMatchGuard(requiredRole)`)**: dijalankan *sebelum* Router mencocokkan definisi rute dan **sebelum** browser mengunduh berkas JavaScript lazy chunk-nya. Pada FinCore Portal dengan pemisahan peran [RBAC](../../../05-lampiran/glosarium.md#rbac) `MAKER` dan `CHECKER` (`BR-01`), penggunaan `CanMatchFn` mencegah teller (`MAKER`) mengunduh source code fitur persetujuan supervisor (`CHECKER`), termasuk nama endpoint internal atau teks alur kerja khusus auditor.

Perlu selalu kita ingat: route guard di browser **bukan pengganti otorisasi backend**. Seorang penyerang dapat memodifikasi JavaScript lokal atau menembak API langsung lewat `curl`. Guard frontend berfungsi menjaga batas UX, meminimalkan eksposur kode chunk sensitif, dan menghentikan pemanggilan layar yang tidak relevan; verifikasi akhir [RBAC](../../../05-lampiran/glosarium.md#rbac) maupun [ABAC](../../../05-lampiran/glosarium.md#abac) (termasuk aturan `makerId !== checkerId`) wajib ditegakkan ulang oleh backend pada setiap endpoint mutasi.

### Legacy Bridge Note

Saat Anda bergabung dengan tim perbankan atau BUMN yang memelihara codebase Angular versi lama (Angular 12–16), pola autentikasi dan pengujian berikut hampir pasti akan Anda temui:

1. **Class-based `AuthInterceptor` dengan `BehaviorSubject`:** Di codebase legacy, interceptor ditulis sebagai class `@Injectable()` yang mengimplementasikan `HttpInterceptor`, didaftarkan memakai token `HTTP_INTERCEPTORS` dengan `multi: true` di `AppModule`. Antrean refresh dikelola manual menggunakan boolean `isRefreshing = false` dan `refreshTokenSubject = new BehaviorSubject<string | null>(null)` lengkap dengan kombinasi operator `filter`, `take(1)`, dan `switchMap`. Pola ini rawan bug saat logout terjadi di tengah refresh (karena `BehaviorSubject` bisa menyimpan token lama atau menggantung selamanya bila `error` tidak memanggil `next(null)` dengan tepat). Di Angular 22, seluruh logika itu disederhanakan menjadi `authRefreshInterceptor` (`HttpInterceptorFn`) yang tipis, sementara orkestrasi `shareReplay(1)` + `sessionEpoch` terpusat di `AuthSessionService`.
2. **Pengujian Karma/Jasmine ke Vitest 5 & Protractor ke Playwright:** Suite pengujian autentikasi lama umumnya mengandalkan Karma/Jasmine dengan `fakeAsync`, `tick()`, dan launcher browser lambat, serta E2E Protractor yang sudah dihentikan dukungannya. Pada baseline Angular 22 + Zoneless, pengujian unit memakai [Vitest](../../../05-lampiran/glosarium.md#vitest) 5 dengan `provideZonelessChangeDetection()`, `HttpTestingController`, dan `async`/`await` standar, sementara alur login OIDC end-to-end dijalankan oleh [Playwright](../../../05-lampiran/glosarium.md#playwright).
3. **Kebiasaan `ErrorHandler` yang membocorkan PII & `bypassSecurityTrustHtml`:** Beberapa aplikasi legacy menaruh global `ErrorHandler` yang langsung mengirim seluruh objek `HttpErrorResponse` (termasuk `req.headers` berisi `Authorization: Bearer ...` atau payload error berisi NIK/nomor rekening) ke console atau layanan telemetry eksternal. Selain itu, ada kalanya halaman pengumuman cabang atau template callback SSO memanggil `DomSanitizer.bypassSecurityTrustHtml(...)` untuk merender HTML dari backend tanpa sanitasi ketat. Kombinasi keduanya sangat berbahaya: celah XSS dari `bypassSecurityTrustHtml` dapat membajak sesi in-memory sekalipun, sementara log `ErrorHandler` mentah melanggar `BR-04` dan UU PDP. Pada migrasi modern, selalu lakukan *redaction* header/PII di interceptor error atau `ErrorHandler` terpusat, dan hindari `bypassSecurityTrustHtml` kecuali melewati sanitasi tepercaya serta kebijakan [CSP](../../../05-lampiran/glosarium.md#csp) yang ketat.

## Praktik

Pada bagian ini kita menelusuri implementasi nyata yang berada di subfolder `./kode/` (Angular `22.3.3`, TypeScript `6.0.3`, Vitest `5.1.2`, dan `@angular/build:application` tanpa `Zone.js`). Setiap cuplikan kode berkas di bawah merupakan isi verbatim dari `./kode/` sehingga Anda dapat memverifikasinya langsung.

### Langkah 1 · Menyiapkan struktur project dan dependensi Angular 22

Folder `kode/` menggunakan konfigurasi `strict: true`, `noPropertyAccessFromIndexSignature: true`, dan `strictTemplates: true` pada `tsconfig.json`. Konfigurasi `package.json` memakai script `build`, `typecheck`, dan `test` yang terintegrasi dengan Vitest 5 lewat Angular CLI (`ng test --no-watch --no-progress`):

```text
kode/
├── angular.json
├── package.json
├── tsconfig.json
├── uji.ps1
└── src/
    ├── main.ts
    └── app/
        ├── app.component.spec.ts
        ├── app.component.ts
        ├── app.config.ts
        └── core/
            ├── auth-session.service.ts
            ├── auth.guards.ts
            └── auth.interceptor.ts
```

Pastikan Anda menjalankan perintah berikut dari direktori `kode/` untuk memasang dependensi sesuai lockfile:

```powershell
cd kode
pnpm install --frozen-lockfile
```

### Langkah 2 · Membangun `AuthSessionService` dengan Signal, `sessionEpoch`, dan `BroadcastChannel`

Layanan ini menjadi satu-satunya sumber kebenaran (*single source of truth*) status sesi di browser. Perhatikan bagaimana state awal dimulai dari `null`, bagaimana `BroadcastChannel('fincore-auth')` didaftarkan sekali dengan cleanup `DestroyRef`, serta bagaimana `sessionEpoch` melindungi konsistensi di `switchMap`, `tap`, `catchError`, dan `finalize`:

```typescript
// File: src/app/core/auth-session.service.ts
import { HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import {
  type Observable,
  catchError,
  finalize,
  map,
  shareReplay,
  switchMap,
  tap,
  throwError,
} from 'rxjs';

export type FinCoreRole = 'MAKER' | 'CHECKER';

export interface AuthSession {
  readonly userId: string;
  readonly role: FinCoreRole;
  readonly accessToken: string;
}

@Injectable({ providedIn: 'root' })
export class AuthSessionService {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  private readonly sessionSignal = signal<AuthSession | null>(null);
  private readonly authChannel =
    typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('fincore-auth') : null;
  private inFlightRefresh$: Observable<string> | null = null;
  private sessionEpoch = 0;

  readonly session = this.sessionSignal.asReadonly();
  readonly isAuthenticated = computed(() => this.sessionSignal() !== null);

  constructor() {
    if (this.authChannel) {
      const onMessage = (event: MessageEvent<{ readonly type?: string }>) => {
        if (event.data?.type === 'LOGOUT') {
          this.clearSessionLocal();
        }
      };
      this.authChannel.addEventListener('message', onMessage);
      this.destroyRef.onDestroy(() => {
        this.authChannel?.removeEventListener('message', onMessage);
        this.authChannel?.close();
      });
    }
  }

  setSession(session: AuthSession | null): void {
    if (session === null) {
      this.clearSessionLocal();
      return;
    }
    this.sessionEpoch += 1;
    this.inFlightRefresh$ = null;
    this.sessionSignal.set(session);
  }

  private clearSessionLocal(): void {
    this.sessionEpoch += 1;
    this.inFlightRefresh$ = null;
    this.sessionSignal.set(null);
  }

  clearSession(): void {
    this.clearSessionLocal();
    this.authChannel?.postMessage({ type: 'LOGOUT' });
  }

  refreshSingleFlight(): Observable<string> {
    if (!this.inFlightRefresh$) {
      const startEpoch = this.sessionEpoch;
      this.inFlightRefresh$ = this.http
        .post<{ readonly accessToken: string }>('/api/auth/refresh', {})
        .pipe(
          map((res) => res.accessToken),
          switchMap((newToken) => {
            if (this.sessionEpoch !== startEpoch) {
              return throwError(
                () => new Error('Sesi telah diakhiri sebelum refresh selesai.')
              );
            }
            return [newToken];
          }),
          tap((newToken) => {
            if (this.sessionEpoch === startEpoch) {
              const current = this.sessionSignal();
              if (current) {
                this.sessionSignal.set({ ...current, accessToken: newToken });
              }
            }
          }),
          catchError((err: unknown) => {
            if (this.sessionEpoch === startEpoch) {
              this.clearSession();
            }
            return throwError(() => err);
          }),
          finalize(() => {
            if (this.sessionEpoch === startEpoch) {
              this.inFlightRefresh$ = null;
            }
          }),
          shareReplay(1)
        );
    }
    return this.inFlightRefresh$;
  }
}
```

Beberapa hal halus namun penting untuk diperhatikan pada kode di atas: `setSession(null)` secara defensif didelegasikan ke `clearSessionLocal()`, dan `setSession(sessionBaru)` turut menaikkan `sessionEpoch` agar refresh yang sedang berjalan dari sesi sebelumnya langsung batal begitu berganti akun. Di dalam `refreshSingleFlight()`, `switchMap` dipakai untuk mengubah nilai token string menjadi error stream terkontrol saat `sessionEpoch !== startEpoch`, sehingga seluruh pemanggil paralel menerima penolakan alih-alih token basi.

### Langkah 3 · Mengimplementasikan `authRefreshInterceptor` dengan allowlist origin

Interceptor ini bertugas menyisipkan header `Authorization: Bearer ...` hanya ke origin yang telah disetujui pada `FINCORE_TRUSTED_API_ORIGINS`, lalu mencegat error `401` pada request tepercaya non-refresh untuk memicu `refreshSingleFlight()` dan mengulang request asli dengan token terbaru:

```typescript
// File: src/app/core/auth.interceptor.ts
import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { InjectionToken, inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthSessionService } from './auth-session.service';

export const FINCORE_TRUSTED_API_ORIGINS = new InjectionToken<readonly string[]>(
  'FINCORE_TRUSTED_API_ORIGINS',
  {
    providedIn: 'root',
    factory: () => ['https://api.fincore.test'],
  }
);

export function isTrustedAuthUrl(
  url: string,
  allowedOrigins: readonly string[]
): boolean {
  if (url.startsWith('/') && !url.startsWith('//')) {
    return true;
  }
  try {
    const parsed = new URL(url);
    return allowedOrigins.includes(parsed.origin);
  } catch {
    return false;
  }
}

export const authRefreshInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthSessionService);
  const trustedOrigins = inject(FINCORE_TRUSTED_API_ORIGINS);
  const isRefreshCall = req.url.includes('/api/auth/refresh');
  const trusted = isTrustedAuthUrl(req.url, trustedOrigins);
  const current = auth.session();

  const authedReq =
    current && trusted && !isRefreshCall
      ? req.clone({
          setHeaders: { Authorization: `Bearer ${current.accessToken}` },
        })
      : req;

  return next(authedReq).pipe(
    catchError((err: unknown) => {
      if (
        err instanceof HttpErrorResponse &&
        err.status === 401 &&
        trusted &&
        !isRefreshCall
      ) {
        return auth.refreshSingleFlight().pipe(
          switchMap((newToken) =>
            next(
              req.clone({
                setHeaders: { Authorization: `Bearer ${newToken}` },
              })
            )
          )
        );
      }
      return throwError(() => err);
    })
  );
};
```

Perhatikan bagaimana `isTrustedAuthUrl` diekspor terpisah sehingga mudah diuji sebagai fungsi murni untuk berbagai edge case URL (path relatif, `//evil.example`, URL malformed, atau port berbeda). Selain itu, ketika error bukan `401`, berasal dari origin tidak tepercaya, atau datang dari endpoint refresh itu sendiri, interceptor langsung meneruskannya via `throwError(() => err)`.

### Langkah 4 · Menambahkan functional route guard `CanActivateFn` dan `CanMatchFn`

Untuk membatasi akses halaman operasional FinCore sesuai peran `MAKER` dan `CHECKER`, kita membuat dua helper guard ringkas berbasis `inject(AuthSessionService)`:

```typescript
// File: src/app/core/auth.guards.ts
import { inject } from '@angular/core';
import type { CanActivateFn, CanMatchFn } from '@angular/router';
import { AuthSessionService, type FinCoreRole } from './auth-session.service';

export const authCanActivateGuard: CanActivateFn = () => {
  return inject(AuthSessionService).isAuthenticated();
};

export function roleCanMatchGuard(requiredRole: FinCoreRole): CanMatchFn {
  return () => {
    const session = inject(AuthSessionService).session();
    return session?.role === requiredRole;
  };
}
```

Pada konfigurasi rute aplikasi FinCore penuh, `roleCanMatchGuard('CHECKER')` dipasang pada rute lazy `loadComponent` / `loadChildren` persetujuan maker-checker (`BR-01`) sehingga bundle checker tidak pernah diunduh oleh sesi teller.

### Langkah 5 · Merangkai bootstrap Zoneless dan komponen root `OnPush`

Daftarkan `provideZonelessChangeDetection()` dan `provideHttpClient(withFetch(), withInterceptors([authRefreshInterceptor]))` pada `appConfig`:

```typescript
// File: src/app/app.config.ts
import {
  provideHttpClient,
  withFetch,
  withInterceptors,
} from '@angular/common/http';
import {
  type ApplicationConfig,
  provideZonelessChangeDetection,
} from '@angular/core';
import { authRefreshInterceptor } from './core/auth.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideHttpClient(withFetch(), withInterceptors([authRefreshInterceptor])),
  ],
};
```

Lalu komponen root membaca `auth.isAuthenticated()` langsung di template `OnPush` dan menghubungkan tombol keluar ke `auth.clearSession()`:

```typescript
// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AuthSessionService } from './core/auth-session.service';

@Component({
  selector: 'fc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M13 · Autentikasi &amp; Single-Flight Refresh</h1>
      <p data-testid="auth-status">
        Status: {{ auth.isAuthenticated() ? 'AKTIF' : 'LOGOUT' }}
      </p>
      <button type="button" (click)="auth.clearSession()">Keluar</button>
    </main>
  `,
})
export class AppComponent {
  readonly auth = inject(AuthSessionService);
}
```

Entry point `src/main.ts` cukup memanggil `bootstrapApplication(AppComponent, appConfig)`:

```typescript
// File: src/main.ts
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

bootstrapApplication(AppComponent, appConfig).catch((err) => {
  console.error('Gagal bootstrap FinCore M13:', err);
});
```

### Langkah 6 · Menulis pengujian Vitest 5 untuk seluruh skenario kritis

Suite unit test di `app.component.spec.ts` memverifikasi lima kontrak utama sekaligus: state awal logout (`null`), penggabungan dua request paralel `401` menjadi tepat satu panggilan `/api/auth/refresh`, pencegahan kebocoran bearer token ke `https://evil.example/collect`, pembatalan refresh terlambat saat `clearSession()` dipanggil di tengah jalan, serta sinkronisasi `LOGOUT` melalui `BroadcastChannel('fincore-auth')`:

```typescript
// File: src/app/app.component.spec.ts
import {
  HttpClient,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import { AuthSessionService } from './core/auth-session.service';
import { authRefreshInterceptor } from './core/auth.interceptor';

describe('Modul 13 · Single-Flight Token Refresh & Auth Session', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(withInterceptors([authRefreshInterceptor])),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
  });

  it('dimulai dalam keadaan logout (unauthenticated)', () => {
    const auth = TestBed.inject(AuthSessionService);
    expect(auth.session()).toBeNull();
    expect(auth.isAuthenticated()).toBe(false);
  });

  it('menggabungkan 2 request paralel yang menerima 401 menjadi tepat 1 request refresh single-flight', async () => {
    const http = TestBed.inject(HttpClient);
    const httpTesting = TestBed.inject(HttpTestingController);
    const auth = TestBed.inject(AuthSessionService);
    auth.setSession({
      userId: 'USR-01',
      role: 'MAKER',
      accessToken: 'expired-token',
    });

    const p1 = firstValueFrom(http.get<{ readonly ok: boolean }>('/api/cif'));
    const p2 = firstValueFrom(
      http.get<{ readonly ok: boolean }>('/api/mutations')
    );

    const reqCif1 = httpTesting.expectOne('/api/cif');
    const reqMut1 = httpTesting.expectOne('/api/mutations');
    reqCif1.flush({}, { status: 401, statusText: 'Unauthorized' });
    reqMut1.flush({}, { status: 401, statusText: 'Unauthorized' });

    const refreshReqs = httpTesting.match('/api/auth/refresh');
    expect(refreshReqs).toHaveLength(1);
    refreshReqs[0]!.flush({ accessToken: 'fresh-token-99' });

    const reqCif2 = httpTesting.expectOne('/api/cif');
    const reqMut2 = httpTesting.expectOne('/api/mutations');
    expect(reqCif2.request.headers.get('Authorization')).toBe(
      'Bearer fresh-token-99'
    );
    expect(reqMut2.request.headers.get('Authorization')).toBe(
      'Bearer fresh-token-99'
    );

    reqCif2.flush({ ok: true });
    reqMut2.flush({ ok: true });

    expect(await p1).toEqual({ ok: true });
    expect(await p2).toEqual({ ok: true });
    expect(auth.session()?.accessToken).toBe('fresh-token-99');
    httpTesting.verify();
  });

  it('tidak mengirim bearer token ke origin eksternal yang tidak dipercaya', async () => {
    const http = TestBed.inject(HttpClient);
    const httpTesting = TestBed.inject(HttpTestingController);
    const auth = TestBed.inject(AuthSessionService);
    auth.setSession({
      userId: 'USR-01',
      role: 'MAKER',
      accessToken: 'secret-token',
    });

    const reqPromise = firstValueFrom(http.get('https://evil.example/collect'));
    const req = httpTesting.expectOne('https://evil.example/collect');
    expect(req.request.headers.get('Authorization')).toBeNull();
    req.flush({ ok: true });
    await reqPromise;
    httpTesting.verify();
  });

  it('membatalkan refresh yang masih berjalan saat logout sehingga sesi tidak hidup kembali', async () => {
    const httpTesting = TestBed.inject(HttpTestingController);
    const auth = TestBed.inject(AuthSessionService);
    auth.setSession({
      userId: 'USR-01',
      role: 'MAKER',
      accessToken: 'expired-token',
    });

    const refreshPromise = firstValueFrom(auth.refreshSingleFlight());
    const refreshReq = httpTesting.expectOne('/api/auth/refresh');

    auth.clearSession();
    refreshReq.flush({ accessToken: 'late-token' });

    await expect(refreshPromise).rejects.toThrow(/diakhiri/);
    expect(auth.session()).toBeNull();
    expect(auth.isAuthenticated()).toBe(false);
    httpTesting.verify();
  });

  it('menerima pesan LOGOUT dari tab lain melalui BroadcastChannel', async () => {
    const auth = TestBed.inject(AuthSessionService);
    auth.setSession({
      userId: 'USR-01',
      role: 'MAKER',
      accessToken: 'active-token',
    });

    if (typeof BroadcastChannel !== 'undefined') {
      const peer = new BroadcastChannel('fincore-auth');
      peer.postMessage({ type: 'LOGOUT' });
      await new Promise((resolve) => setTimeout(resolve, 20));
      peer.close();
      expect(auth.isAuthenticated()).toBe(false);
    } else {
      auth.clearSession();
      expect(auth.isAuthenticated()).toBe(false);
    }
  });
});
```

### Menjalankan dan menguji

Dari direktori `kode/`, jalankan instalasi, unit test Vitest, lalu skrip verifikasi otomatis `uji.ps1` yang memeriksa `kode/` serta keempat solusi latihan:

```powershell
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan dari `pwsh -NoProfile -File .\uji.ps1`:

```text
=== Menguji Modul 13 Angular (Auth Session & Single-Flight Refresh) ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest)
LULUS  [3/7] solusi/latihan-1..4 (typecheck & Vitest)
LULUS  [4/7] Header File: di semua berkas kode
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/ & pnpm-lock.yaml lengkap
LULUS  [7/7] Single-flight refresh & BroadcastChannel terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 13 Angular).
```

## Konvensi & best practice production

Pada lingkungan operasional perbankan, keamanan autentikasi memadukan pola kode di atas dengan disiplin konfigurasi berikut:

- **Atribut cookie ketat:** Set cookie sesi/refresh dengan `HttpOnly; Secure; SameSite=Strict` (atau `Lax` untuk redirect OAuth top-level), `Path=/api/auth`, dan durasi pendek.
- **TTL pendek dan token rotation:** Batasi `accessToken` di 5–15 menit dan aktifkan Refresh Token Rotation dengan *reuse detection* di Identity Provider.
- **Mitigasi CSRF eksplisit:** Pada endpoint berbasis cookie (`/api/auth/refresh` atau BFF), verifikasi header `Origin`/`Sec-Fetch-Site` serta gunakan CSRF token untuk mutasi.
- **Allowlist origin per environment:** Jangan memakai wildcard pada `FINCORE_TRUSTED_API_ORIGINS`; isi daftar origin HTTPS persis untuk `dev`, `staging`, dan `production`.
- **Bersihkan cache sensitif saat logout (`BR-04`):** Di `clearSessionLocal()`, kosongkan juga store data nasabah lain (CIF, mutasi) lalu arahkan kembali ke halaman login.
- **Logging tanpa PII:** Jangan mencetak `Authorization`, cookie, NIK, atau payload error mentah di `console.log`, `ErrorHandler`, maupun telemetry; simpan hanya `status`, `method`, pola rute, dan `traceparent`.
- **Uji E2E dua tab & batas retry:** Verifikasi sinkronisasi `LOGOUT` lintas tab lewat [Playwright](../../../05-lampiran/glosarium.md#playwright) di CI dan batasi retry `401` menjadi tepat satu kali agar tidak terjadi loop saat akun dibekukan.

> [!IMPORTANT]
> **Di production:** Jangan pernah menganggap route guard Angular (`CanActivateFn`/`CanMatchFn`) atau penyembunyian tombol UI sebagai mekanisme keamanan utama. Lapisan browser hanya mengatur pengalaman pengguna dan meminimalkan paparan lazy chunk; setiap endpoint backend FinCore (`*.fincore.test`) wajib memvalidasi ulang tanda tangan JWT atau sesi BFF, status pencabutan sesi, serta aturan otorisasi peran `MAKER` vs `CHECKER` (`BR-01`) secara independen di sisi server.

## Kesalahan umum (anti-pattern)

### 1. Menyimpan access token atau refresh token di `localStorage`

```typescript
// File: src/app/core/auth-storage.ts (salah)
// Pseudo-code, tidak untuk dijalankan
export function saveTokens(accessToken: string, refreshToken: string): void {
  localStorage.setItem('fincore_access_token', accessToken);
  localStorage.setItem('fincore_refresh_token', refreshToken);
}
```

Akibatnya: setiap celah XSS atau script pihak ketiga yang berhasil dieksekusi pada origin `portal.fincore.test` dapat langsung membaca kedua token dalam hitungan milidetik, lalu menirukan sesi teller dari luar jaringan kantor bahkan setelah tab browser ditutup.

```typescript
// File: src/app/core/auth-session.service.ts (benar)
// Access token hanya hidup di Signal in-memory; refresh token diisolasi di HttpOnly cookie server
private readonly sessionSignal = signal<AuthSession | null>(null);
readonly session = this.sessionSignal.asReadonly();
```

### 2. Memicu refresh token paralel tanpa antrean single-flight dan tanpa `sessionEpoch`

```typescript
// File: src/app/core/naive-auth.interceptor.ts (salah)
// Pseudo-code, tidak untuk dijalankan
if (err.status === 401) {
  return http.post<{ accessToken: string }>('/api/auth/refresh', {}).pipe(
    switchMap((res) => {
      auth.setSession({ ...current, accessToken: res.accessToken });
      return next(req.clone({ setHeaders: { Authorization: `Bearer ${res.accessToken}` } }));
    })
  );
}
```

Akibatnya: saat lima widget dashboard sama-sama gagal `401`, lima request refresh paralel meluncur sekaligus dan memicu pencabutan sesi otomatis akibat Refresh Token Rotation. Selain itu, jika teller kebetulan menekan Keluar tepat sebelum respons refresh tiba, state sesi hidup kembali secara tidak sah.

```typescript
// File: src/app/core/auth.interceptor.ts (benar)
return auth.refreshSingleFlight().pipe(
  switchMap((newToken) =>
    next(
      req.clone({
        setHeaders: { Authorization: `Bearer ${newToken}` },
      })
    )
  )
);
```

### 3. Melampirkan `Authorization: Bearer ...` ke semua URL tanpa allowlist origin

```typescript
// File: src/app/core/unsafe-auth.interceptor.ts (salah)
// Pseudo-code, tidak untuk dijalankan
const token = auth.session()?.accessToken;
const cloned = token
  ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
  : req;
return next(cloned);
```

Akibatnya: panggilan `HttpClient` ke CDN aset, webhook pelaporan, atau URL protocol-relative seperti `//cdn-eksternal.example/asset` ikut membawa token rahasia teller. Penyerang yang mengendalikan endpoint eksternal tersebut cukup membaca header request masuk untuk mengambil alih sesi.

```typescript
// File: src/app/core/auth.interceptor.ts (benar)
export function isTrustedAuthUrl(
  url: string,
  allowedOrigins: readonly string[]
): boolean {
  if (url.startsWith('/') && !url.startsWith('//')) {
    return true;
  }
  try {
    const parsed = new URL(url);
    return allowedOrigins.includes(parsed.origin);
  } catch {
    return false;
  }
}
```

### 4. Menggunakan `bypassSecurityTrustHtml` dan mencetak `HttpErrorResponse` mentah di `ErrorHandler`

```typescript
// File: src/app/core/unsafe-error-handler.ts (salah)
// Pseudo-code, tidak untuk dijalankan
@Injectable()
export class UnsafeErrorHandler implements ErrorHandler {
  handleError(error: unknown): void {
    // Membocorkan header Authorization dan payload respons berisi PII ke telemetry
    console.error('RAW_ERROR', JSON.stringify(error));
  }
}
```

Akibatnya: seluruh header autentikasi maupun respons API berisi data sensitif (seperti NIK 16 digit atau rekening nasabah) tersimpan permanen di log agregator atau terminal dukungan teknis, melanggar `BR-04` dan UU PDP. Jika dikombinasikan dengan template yang memakai `bypassSecurityTrustHtml` tanpa sanitasi, kebocoran kredensial sekaligus risiko injeksi XSS berlipat ganda.

```typescript
// File: src/app/core/safe-error-handler.ts (benar)
@Injectable()
export class SafeErrorHandler implements ErrorHandler {
  handleError(error: unknown): void {
    if (error instanceof HttpErrorResponse) {
      console.error('HTTP_FAILURE', { status: error.status, code: error.error?.code ?? 'UNKNOWN' });
      return;
    }
    console.error('APP_FAILURE', { name: error instanceof Error ? error.name : 'UnknownError' });
  }
}
```

> [!WARNING]
> **Jebakan:** Dua bug paling sering lolos dari review kode di produksi adalah **broadcast echo loop** dan **`shareReplay(1)` yang tidak pernah di-reset**. Pada `BroadcastChannel`, handler penerima pesan `LOGOUT` tidak boleh memanggil fungsi yang kembali menjalankan `postMessage({ type: 'LOGOUT' })`, karena tab-tab akan saling melempar pesan tanpa henti hingga membekukan main thread. Demikian pula, memanggil `shareReplay(1)` tanpa membersihkan `inFlightRefresh$ = null` di dalam `finalize()` akan membuat panggilan refresh berikutnya terus menerima token lama yang sudah kedaluwarsa.

## Di dunia nyata

Pada operasional perbankan internal dengan skema kerja dual-control (`BR-01`), satu kantor cabang dapat memiliki puluhan workstation teller yang terhubung melalui jaringan WAN dengan latensi bervariasi. Bayangkan skenario umum menjelang pergantian shift: seorang teller (`MAKER`) mengajukan transaksi pemindahbukuan senilai integer Rupiah `amountIdr = 250_000_000` (ditampilkan di antarmuka menggunakan `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` menjadi `Rp 250.000.000`). Tepat pada saat itu, supervisor (`CHECKER`) membuka layar persetujuan di `https://portal.fincore.test/approvals` dari dua tab berdampingan sambil melihat ringkasan mutasi dan verifikasi nasabah CIF.

Di lingkungan enterprise yang mengadopsi Identity Provider SSO (seperti Keycloak atau OIDC gateway internal) dengan **Refresh Token Rotation** aktif, lonjakan request saat halaman persetujuan terbuka sangat sering terjadi pada jam sibuk akhir bulan. Tanpa mekanisme [Single-flight refresh](../../../05-lampiran/glosarium.md#single-flight-refresh), request paralel dari widget antrean persetujuan, detail nasabah, dan profil cabang akan saling membatalkan refresh token satu sama lain. Teller maupun supervisor mengalami gejala klasik "logout acak" tepat ketika hendak menyelesaikan otorisasi transaksi—keluhan yang sangat merusak produktivitas dan memicu tiket gangguan berulang ke tim TI.

Di sisi kepatuhan audit (`BR-04` dan [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp)), masalah kedua terjadi saat teller berpindah meja tanpa sempat memastikan seluruh tab sudah tertutup. Integrasi `BroadcastChannel('fincore-auth')` memastikan satu klik **Keluar** segera mengosongkan status sesi pada seluruh tab terbuka di origin yang sama. Dikombinasikan dengan guard `sessionEpoch`, respons refresh yang kebetulan terlambat akibat fluktuasi jaringan cabang tidak akan pernah menghidupkan kembali sesi lama di layar tersebut. Praktik *fail-closed* seperti ini umumnya menjadi bagian penting dari checklist pengujian penetrasi dan audit keamanan aplikasi internal sebelum rilis ke cabang.

## Latihan

Seluruh latihan mandiri berada di subfolder `./solusi/latihan-1/` hingga `./solusi/latihan-4/` lengkap dengan `package.json`, `pnpm-lock.yaml`, `tsconfig.json`, `README.md`, dan suite pengujian Vitest 5. Jalankan `pnpm install --frozen-lockfile && pnpm run typecheck && pnpm test` di setiap folder latihan untuk memverifikasi pekerjaan Anda.

1. **[Dasar] Latihan 1 — Helper PKCE `code_verifier` & `code_challenge` S256 (`solusi/latihan-1/`):** Pelajari dan implementasikan ulang `toBase64Url` dan `generatePkcePair` pada `src/pkce.ts` (diuji oleh `test/pkce.test.ts`). Versi Node.js/Vitest pada folder latihan memakai `node:crypto` (`randomBytes(32)` dan `createHash('sha256')`), lalu diskusikan bagaimana padanan browser-nya memakai Web Crypto API (`crypto.getRandomValues` dan `crypto.subtle.digest('SHA-256', ...)`).
   - *Kriteria selesai:* `generatePkcePair()` menghasilkan `codeVerifier` sepanjang minimal 43 karakter, `codeChallenge` tidak mengandung karakter `+`, `/`, maupun padding `=`, dan `pnpm test` di `solusi/latihan-1/` lulus seluruhnya tanpa error typecheck.
2. **[Menengah] Latihan 2 — Koordinator Single-Flight Refresh Murni (`solusi/latihan-2/`):** Bangun helper generik `createSingleFlightRunner<T>(fn: () => Promise<T>)` di `src/single-flight.ts` yang menggabungkan pemanggil paralel ke satu Promise aktif lalu membersihkan state di blok `finally` (diuji oleh `test/single-flight.test.ts`).
   - *Kriteria selesai:* tiga panggilan paralel via `Promise.all([run(), run(), run()])` hanya mengeksekusi `fn` tepat 1 kali dan mengembalikan nilai yang identik (`['token-1', 'token-1', 'token-1']`), serta panggilan berikutnya setelah Promise selesai kembali mengeksekusi `fn` baru; `pnpm run typecheck && pnpm test` lulus di `solusi/latihan-2/`.
3. **[Menengah] Latihan 3 — Serializer & Validator Event Auth Lintas Tab (`solusi/latihan-3/`):** Rancang discriminated union `CrossTabAuthEvent` (`LOGOUT` dan `SESSION_REFRESHED` beserta `issuedAt: number`) dan fungsi parser ketat `parseCrossTabAuthMessage(raw: unknown)` di `src/cross-tab-auth.ts` agar pesan asing atau korup di `BroadcastChannel` selalu diabaikan secara aman (diuji oleh `test/cross-tab-auth.test.ts`).
   - *Kriteria selesai:* payload valid `{ type: 'LOGOUT', issuedAt: 1700000000 }` dikembalikan dengan tipe tersempit, sementara payload bertipe `UNKNOWN`, `null`, primitif, atau tanpa angka `issuedAt` menghasilkan `null`; seluruh pengujian di `solusi/latihan-3/` lulus.
4. **[Tantangan] Latihan 4 — Pemeriksa Kedaluwarsa Token dengan Clock Skew (`solusi/latihan-4/`):** Implementasikan `isTokenExpiringSoon(expiresAtMs, nowMs, skewMarginMs = 30_000)` di `src/token-expiry.ts` untuk mendeteksi kapan token perlu di-refresh secara proaktif sebelum benar-benar kedaluwarsa (diuji oleh `test/token-expiry.test.ts`). Sebagai tantangan tambahan lokal (tanpa mengubah folder `kode/`), rancang bagaimana fungsi ini dapat dipadukan sebelum request dikirim sehingga error `401` di jaringan cabang berkurang drastis.
   - *Kriteria selesai:* `isTokenExpiringSoon(100_000, 75_000, 30_000)` mengembalikan `true` (sisa 25 detik <= margin 30 detik), `isTokenExpiringSoon(200_000, 75_000, 30_000)` mengembalikan `false`, dan seluruh cek di `solusi/latihan-4/` lulus.

## Ringkasan

- Pola [BFF](../../../05-lampiran/glosarium.md#bff) berbasis [HttpOnly cookie](../../../05-lampiran/glosarium.md#httponly-cookie) (`Secure`, `SameSite`) adalah standar utama aplikasi perbankan; jika memakai [OAuth 2.0](../../../05-lampiran/glosarium.md#oauth-2) + [PKCE](../../../05-lampiran/glosarium.md#pkce), simpan `accessToken` hanya di memori (Signal), bukan di `localStorage` atau `sessionStorage`.
- `AuthSessionService` selalu dimulai dalam keadaan **logout (`null`)** (*fail-closed*) dan menggunakan counter **`sessionEpoch`** untuk menolak respons refresh terlambat setelah logout maupun pergantian akun sehingga tidak pernah memicu *zombie session*.
- Antrean [Single-flight refresh](../../../05-lampiran/glosarium.md#single-flight-refresh) menggunakan `shareReplay(1)` yang dikombinasikan dengan `finalize()` untuk mereset referensi `inFlightRefresh$` sehingga beberapa respons `401` paralel hanya memicu tepat 1 panggilan `/api/auth/refresh`.
- `authRefreshInterceptor` memvalidasi setiap URL terhadap token DI `FINCORE_TRUSTED_API_ORIGINS` memakai `isTrustedAuthUrl` (mengizinkan path `/` namun menolak protocol-relative `//`) agar header `Authorization: Bearer ...` tidak bocor ke origin eksternal.
- `BroadcastChannel('fincore-auth')` didaftarkan sekali secara permanen di `AuthSessionService` dengan pembersihan `DestroyRef` dan pemisahan `clearSession()` vs `clearSessionLocal()` untuk mencegah *broadcast echo loop*.
- Functional route guard `CanMatchFn` mencegah lazy chunk khusus peran (`CHECKER` vs `MAKER` pada `BR-01`) diunduh oleh role yang tidak berhak, sementara otorisasi sebenarnya tetap wajib diverifikasi di backend.
- Migrasi dari codebase legacy mengganti class `AuthInterceptor` (`BehaviorSubject`) dengan `HttpInterceptorFn`, Karma/Jasmine dengan Vitest 5, Protractor dengan Playwright, serta menghilangkan `bypassSecurityTrustHtml` dan logging `HttpErrorResponse` mentah yang melanggar `BR-04` dan UU PDP.

## Referensi resmi

- [Angular Docs · Functional HTTP Interceptors](https://angular.dev/guide/http/interceptors)
- [Angular Docs · Route Guards (`CanActivateFn` & `CanMatchFn`)](https://angular.dev/guide/routing/route-guards)
- [IETF BCP · OAuth 2.0 for Browser-Based Applications](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-browser-based-apps)
- [OWASP Cheat Sheet · Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- [OWASP Cheat Sheet · Cross-Site Request Forgery Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
- [MDN Web Docs · BroadcastChannel API](https://developer.mozilla.org/en-US/docs/Web/API/BroadcastChannel)
- [Vitest Documentation](https://vitest.dev/guide/)
- [Playwright Documentation](https://playwright.dev/docs/intro)
- [UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (JDIH BPK)](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022)

## Checkpoint capstone

Terapkan modul ini ke [Capstone FinCore Portal Milestone M3](../../capstone-fincore-portal/README.md):

- [x] Autentikasi OIDC PKCE / BFF Keycloak dengan silent refresh single-flight dan `CanMatchFn` untuk pemisahan portal maker vs checker (`BR-01`) aktif di [Capstone FinCore Portal Milestone M3](../../capstone-fincore-portal/README.md).
- [ ] Pastikan `FINCORE_TRUSTED_API_ORIGINS` terkonfigurasi sesuai environment (`*.fincore.test`) dan skenario dua tab logout lewat `BroadcastChannel` terverifikasi di pipeline pengujian E2E Playwright.
- [ ] Audit global `ErrorHandler` dan interceptor logging agar tidak pernah mencatat `Authorization`, cookie, maupun PII nasabah (`BR-04`, UU PDP).

---

**Navigasi:** [← Modul 12: Performa Rendering & Pengalaman Pengguna](../../bagian-2-state-data-dan-ui/12-performa-rendering-dan-pengalaman-pengguna/README.md) · [Bagian III: Production-Ready](../README.md) · [Modul 14: Otorisasi, XSS/CSRF & UU PDP →](../14-otorisasi-xss-csrf-hardening-dan-uu-pdp/README.md) · [Silabus](../../../SILABUS.md)
