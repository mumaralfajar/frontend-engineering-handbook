# Modul 13 · Autentikasi & Manajemen Sesi Browser

**Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian III:** Production-Ready  
**Level:** Menengah–Lanjut  
**Estimasi:** ±5 jam  
**Prasyarat:** Menguasai `HttpClient`, `HttpInterceptorFn`, dan route guards (Modul 05, 09).

> **Ringkasan singkat:** Merancang autentikasi browser yang aman untuk portal perbankan **FinCore** dengan pola [OAuth 2.0](../../../05-lampiran/glosarium.md#oauth-2) + [PKCE](../../../05-lampiran/glosarium.md#pkce) atau [BFF](../../../05-lampiran/glosarium.md#bff) (Keycloak) berbasis [HttpOnly cookie](../../../05-lampiran/glosarium.md#httponly-cookie), functional route guard (`CanActivateFn` dan `CanMatchFn`), `HttpInterceptorFn` dengan antrean [Single-flight refresh](../../../05-lampiran/glosarium.md#single-flight-refresh) (`shareReplay(1)`), serta sinkronisasi logout lintas tab memakai `BroadcastChannel`.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Memilih arsitektur [BFF](../../../05-lampiran/glosarium.md#bff) ([HttpOnly cookie](../../../05-lampiran/glosarium.md#httponly-cookie) + [SameSite](../../../05-lampiran/glosarium.md#samesite-cookie)) vs [PKCE](../../../05-lampiran/glosarium.md#pkce) in-memory untuk aplikasi Angular 22 agar access token tidak terekspos di `localStorage`.
2. Melindungi rute portal FinCore memakai `CanActivateFn` dan `CanMatchFn` berbasis `inject(AuthSessionService)`.
3. Mengimplementasikan `authRefreshInterceptor` (`HttpInterceptorFn`) dengan antrean [Single-flight refresh](../../../05-lampiran/glosarium.md#single-flight-refresh) sehingga 5 request paralel yang menerima `401` hanya memicu 1 request refresh token, lalu membersihkan sesi jika refresh gagal.
4. Menyinkronkan status login/logout antar tab browser FinCore melalui `BroadcastChannel` dan fallback `storage` event.
5. Membaca dan memigrasi pola legacy `AuthInterceptor` berbasis class dan `BehaviorSubject`.

---

## Konsep

### 1. Single-Flight Token Refresh pada `HttpInterceptorFn`

Saat sesi teller kedaluwarsa tepat ketika dashboard FinCore menembak beberapa API paralel, setiap respons `401` tidak boleh memicu refresh token terpisah (yang akan membatalkan refresh token sebelumnya akibat token rotation):

```mermaid
flowchart LR
    A["Request A & B -> 401 Unauthorized"] --> B["AuthSessionService.refreshSingleFlight() (shareReplay 1)"]
    B -->|"1x POST /api/auth/refresh"| C{"Refresh Sukses?"}
    C -->|"Ya"| D["Ulangi Request A & B"]
    C -->|"Tidak"| E["clearSession() + BroadcastChannel LOGOUT"]
```

### 2. Route Guard & Sinkronisasi Lintas Tab

- **`CanMatchFn`:** Mencegah kode lazy chunk rute khusus checker/admin diunduh apabila role user tidak memenuhi syarat.
- **`BroadcastChannel('fincore-auth')`:** Ketika teller menekan "Keluar" di Tab 1, Tab 2 yang masih menampilkan layar mutasi langsung menerima pesan `LOGOUT` dan membersihkan state sensitif.

### Legacy Bridge Note

Di codebase Angular lama, `AuthInterceptor` ditulis sebagai class `@Injectable()` yang menyimpan `isRefreshing = false` dan `refreshTokenSubject = new BehaviorSubject<string | null>(null)` secara manual. Dengan `HttpInterceptorFn` dan `shareReplay(1)` di `AuthSessionService`, logika antrean jauh lebih ringkas dan bebas kebocoran state.

---

## Contoh implementasi

1. **AuthSessionService** (`kode/src/app/core/auth-session.service.ts`): Menyimpan state sesi dalam Signal, menjalankan `refreshSingleFlight()` berbasis `shareReplay(1)` + `finalize`, dan mengirim event `LOGOUT` lewat `BroadcastChannel`.
2. **Functional Interceptor & Guards** (`kode/src/app/core/auth.interceptor.ts`, `kode/src/app/core/auth.guards.ts`): Menangani `401` (kecuali endpoint `/api/auth/refresh`), mengulang request setelah refresh sukses, serta menyediakan `authCanActivateGuard` dan `roleCanMatchGuard`.
3. **Verifikasi Vitest 5** (`kode/src/app/app.component.spec.ts`): Membuktikan 2 request paralel yang sama-sama mendapat `401` hanya memicu tepat 1 panggilan `/api/auth/refresh`, lalu keduanya berhasil diselesaikan.

---

## Di dunia nyata

Pada sistem SSO Keycloak dengan Refresh Token Rotation aktif, dua request paralel yang sama-sama mengirim refresh token lama akan dianggap sebagai **token replay attack** dan langsung mencabut seluruh sesi user di cabang. Mekanisme [Single-flight refresh](../../../05-lampiran/glosarium.md#single-flight-refresh) adalah syarat wajib agar aplikasi perbankan tidak mengalami logout acak saat dashboard memuat banyak widget sekaligus.

---

## Latihan

1. **Latihan 1 (`solusi/latihan-1/`):** Implementasikan generator pasangan [PKCE](../../../05-lampiran/glosarium.md#pkce) (`generateCodeVerifier` & `deriveS256Challenge`).
2. **Latihan 2 (`solusi/latihan-2/`):** Bangun koordinator [Single-flight refresh](../../../05-lampiran/glosarium.md#single-flight-refresh) murni yang menggabungkan pemanggil paralel ke satu Promise aktif.
3. **Latihan 3 (`solusi/latihan-3/`):** Rancang serializer event auth lintas tab (`parseCrossTabAuthMessage`) untuk `LOGOUT` dan `SESSION_REFRESHED`.
4. **Latihan 4 (`solusi/latihan-4/`):** Implementasikan pemeriksa kedaluwarsa token dengan clock skew margin (`isTokenExpiringSoon`).

---

## Bacaan lanjutan

- [Angular Docs: Route Guards](https://angular.dev/guide/routing/route-guards)
- [OAuth 2.0 for Browser-Based Applications (IETF BCP)](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-browser-based-apps)

---

## Checkpoint capstone

- [ ] Autentikasi OIDC PKCE / BFF Keycloak dengan silent refresh single-flight dan `CanMatchFn` untuk pemisahan portal maker vs checker (`BR-01`) aktif di [Capstone FinCore Portal Milestone M3](../../capstone-fincore-portal/README.md).

---

**Navigasi:** [← Modul 12: Performa Rendering & Pengalaman Pengguna](../../bagian-2-state-data-dan-ui/12-performa-rendering-dan-pengalaman-pengguna/README.md) · [Bagian III: Production-Ready](../README.md) · [Modul 14: Otorisasi, XSS/CSRF & UU PDP →](../14-otorisasi-xss-csrf-hardening-dan-uu-pdp/README.md) · [Silabus](../../../SILABUS.md)
