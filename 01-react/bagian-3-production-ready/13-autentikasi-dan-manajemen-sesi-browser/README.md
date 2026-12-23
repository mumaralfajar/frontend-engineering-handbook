# Modul 13 · Autentikasi & manajemen sesi browser

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian III:** Production-ready · **Level:** Menengah · **Estimasi:** ±5 jam
>
> **Prasyarat:** [Modul 12 · Performa rendering & pengalaman pengguna](../../bagian-2-state-data-dan-ui/12-performa-rendering-dan-pengalaman-pengguna/README.md), [PKCE](../../../05-lampiran/glosarium.md#pkce), [BFF](../../../05-lampiran/glosarium.md#bff), Node.js `>= 26`, dan pnpm `>= 10`

Mengamankan sesi operator di konsol SaaS **AntreRapi** (`PT Antre Rapi Nusantara`) menuntut disiplin arsitektur yang ketat di sisi browser. Satu celah [XSS](../../../05-lampiran/glosarium.md#xss) sudah cukup untuk menguras seluruh token yang disimpan sembarangan di `localStorage`, sementara dashboard multi-widget yang menembak banyak endpoint secara paralel dapat merusak rotasi refresh token jika klien tidak mengoordinasikan permintaan pembaruan sesi dalam satu antrean tunggal.

Modul ini membedah secara menyeluruh alur [OAuth 2.0](../../../05-lampiran/glosarium.md#oauth-2) Authorization Code + [PKCE](../../../05-lampiran/glosarium.md#pkce) (`S256`) terhadap realm contoh Keycloak lokal ([antrerapi-realm.json](../../../infra/keycloak/realms/antrerapi-realm.json)), perbandingan model [BFF](../../../05-lampiran/glosarium.md#bff) (`HttpOnly` cookie penuh) melawan in-memory access token plus refresh cookie, mekanisme [Single-Flight Refresh](../../../05-lampiran/glosarium.md#single-flight-refresh) yang dilengkapi penjaga `sessionEpoch` terhadap [race condition](../../../05-lampiran/glosarium.md#race-condition) logout, pembatasan origin tepercaya melalui `assertTrustedAuthUrl`, kebijakan [CORS](../../../05-lampiran/glosarium.md#cors) ber-allowlist eksplisit, serta pembersihan total cache multi-tenant (`BR-01`) selaras prinsip [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp).

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Mengimplementasikan pembangkit `code_verifier`, `code_challenge` (`SHA-256` base64url sesuai RFC 7636), serta URL otorisasi **OAuth 2.0 Authorization Code + PKCE (`S256`)** menggunakan Web Crypto API standar browser dan memvalidasi parameter `state` untuk mencegah Login CSRF.
2. Membandingkan arsitektur **BFF (`HttpOnly` cookie penuh)** dengan **In-Memory Access Token + Refresh Cookie** berdasarkan surface serangan XSS, CSRF, kompleksitas deployment, serta pengalaman operator multi-tab tanpa pernah menyentuh `localStorage` atau `sessionStorage`.
3. Membangun **Single-Flight Refresh Queue** berbasis closure memori dan penghitung `sessionEpoch` sehingga `N` request paralel yang menerima `401 Unauthorized` hanya memicu tepat 1 panggilan refresh, serta tidak menghidupkan kembali token yang sudah di-logout saat respons refresh datang terlambat.
4. Mengonfigurasi guard `assertTrustedAuthUrl` untuk memblokir origin asing dan URL protocol-relative (`//...`) sebelum melampirkan header `Authorization` atau `credentials: 'include'`, sekaligus membedakan peran kebijakan browser CORS ber-allowlist dari autentikasi dan rate limit di API.
5. Menguji seluruh siklus hidup sesi—PKCE, coalescing refresh paralel, pemakaian token terbaru tanpa refresh ganda, pembersihan cache [TanStack Query](../../../05-lampiran/glosarium.md#tanstack-query) (`BR-01`), penolakan origin berbahaya, dan header CORS—menggunakan [Vitest](../../../05-lampiran/glosarium.md#vitest) 5 dan [MSW](../../../05-lampiran/glosarium.md#msw) 3.
6. Men-debug pola autentikasi legacy (JWT di `localStorage`, Implicit Flow, atau interceptor refresh paralel tanpa lock) lalu merancang jalur migrasi bertahap ke standar modern yang aman di production.

---

## Konsep

### Masalah yang diselesaikan

Aplikasi SPA React yang di-build dengan Vite 8 dieksekusi sepenuhnya di browser pengguna. Apa pun yang ditanam di bundle frontend—termasuk `client_secret`—dapat dibaca lewat DevTools atau inspeksi berkas hasil build. Karena klien bersifat publik (`publicClient: true`), ada empat risiko utama yang wajib diatasi pada konsol AntreRapi (`*.antrerapi.test`):

1. **Pencurian kode otorisasi dan token di penyimpanan persisten.** Implicit Flow (`response_type=token`) mengekspos access token di fragment URL sehingga rawan bocor lewat riwayat browser atau header `Referer`. Sementara itu, menyimpan JWT di `localStorage` atau `sessionStorage` ([Web Storage](../../../05-lampiran/glosarium.md#web-storage)) memperpanjang jendela serangan: satu injeksi [XSS](../../../05-lampiran/glosarium.md#xss) cukup untuk menguras seluruh token aktif.
2. **Bentrokan rotasi refresh token pada request paralel.** Identity Provider modern seperti Keycloak menerapkan *refresh token rotation* dan *reuse detection*. Saat 5 widget dashboard AntreRapi—jadwal staf, antrean check-in, slot layanan, daftar pelanggan, dan ringkasan kasir—memanggil API serentak dengan token kedaluwarsa, 5 respons `401 Unauthorized` datang bersamaan. Tanpa antrean tunggal, 5 panggilan refresh paralel memakai refresh token lama akan memicu pencabutan seluruh sesi operator.
3. **Kebocoran kredensial ke origin asing.** Wrapper seperti `authorizedFetch` yang otomatis melampirkan `Authorization` dan `credentials: 'include'` berbahaya bila menerima URL dinamis seperti `https://evil.example/steal` atau URL protocol-relative `//evil.example/steal`.
4. **Residu data lintas tenant setelah logout.** Pada tablet resepsionis multi-shift (`salon-melati.antrerapi.test`, `barber-nusantara.antrerapi.test`), data pelanggan akan tetap hidup di cache TanStack Query jika logout tidak membersihkan memori sekaligus cache (`BR-01`) sesuai prinsip [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp).

```mermaid
flowchart LR
    SPA["React SPA (publicClient: true)"] -->|"1. Redirect + code_challenge (S256) + state"| IdP["Keycloak IdP (/auth)"]
    IdP -->|"2. Redirect callback + code + state"| SPA
    SPA -->|"3. Verifikasi state & tukar code + code_verifier"| Auth["BFF / Auth Server (/token)"]
    Auth -->|"4a. Set-Cookie: HttpOnly, Secure, SameSite"| Browser["Cookie Jar Browser"]
    Auth -->|"4b. Access token berumur pendek"| Mem["Closure Memori JS"]
    Mem -->|"5. assertTrustedAuthUrl + Bearer token"| API["AntreRapi API (*.antrerapi.test)"]
    Browser -.->|"Kirim cookie hanya ke endpoint tepercaya"| Auth
```

### OAuth 2.0 Authorization Code + PKCE (`S256`)

Pada backend tradisional, authorization `code` ditukar memakai `client_secret`. Di SPA, rahasia itu tidak dapat dijaga. **PKCE (Proof Key for Code Exchange, RFC 7636)** menggantikan `client_secret` dengan bukti kriptografis sekali pakai per transaksi login:

1. Klien membangkitkan `code_verifier` acak memakai `crypto.getRandomValues` (bukan `Math.random()`). Dengan 32 byte acak, encoding base64url tanpa padding menghasilkan tepat 43 karakter—memenuhi batas RFC 7636 (43–128 karakter).
2. Klien menghitung hash `SHA-256` memakai `crypto.subtle.digest` lalu memformat hasilnya sebagai base64url (`code_challenge`). Hanya `code_challenge` dan `code_challenge_method=S256` yang dikirim pada redirect ke `/protocol/openid-connect/auth`.
3. Saat callback kembali membawa `code` dan `state`, klien wajib memverifikasi kecocokan `state` untuk mencegah **Login CSRF**—yakni serangan ketika browser korban dipaksa menyelesaikan login memakai akun penyerang.
4. Pada penukaran `code` di endpoint token (idealnya lewat BFF), klien mengirim `code_verifier` asli. Server menghitung ulang `BASE64URL(SHA256(code_verifier))` untuk memverifikasi kepemilikan sesi.

Metode `plain` tidak boleh dipakai di production; realm contoh `antrerapi-realm.json` mewajibkan `pkce.code.challenge.method: "S256"`, menonaktifkan Implicit Flow (`implicitFlowEnabled: false`) dan Direct Access Grants (`directAccessGrantsEnabled: false`), serta membatasi `redirectUris` dan `webOrigins` hanya ke origin lokal yang sah (`http://localhost:5173/*` dan `http://127.0.0.1:5173/*`). Perlu dicatat juga bahwa `crypto.subtle.digest` pada Web Crypto API hanya tersedia di *secure context* (HTTPS atau `localhost`/`127.0.0.1`); mengakses aplikasi via HTTP biasa memakai alamat IP LAN saat demo akan membuat `crypto.subtle` bernilai `undefined` dan memicu kegagalan runtime. Simpan `code_verifier` dan `state` hanya selama satu siklus redirect, lalu bersihkan query string callback memakai `history.replaceState` agar `code` dan `state` tidak tertinggal di riwayat navigasi atau terbaca oleh skrip analitik.

```typescript
// Ilustrasi verifikasi callback OAuth 2.0 (pseudo-code konseptual)
const params = new URLSearchParams(window.location.search);
const returnedState = params.get('state');
const code = params.get('code');

if (!code || !expectedState || returnedState !== expectedState) {
  throw new Error('Callback OAuth ditolak: state tidak cocok atau authorization code hilang.');
}

window.history.replaceState({}, document.title, window.location.pathname);
```

### Model penyimpanan token: BFF `HttpOnly` cookie vs In-Memory Access Token

Ada tiga pola utama penyimpanan sesi di browser dengan trade-off keamanan dan operasional yang berbeda:

| Aspek evaluasi | `localStorage` / `sessionStorage` | In-Memory Access Token + `HttpOnly` Refresh Cookie | BFF (`HttpOnly` Cookie Penuh) |
|---|---|---|---|
| Paparan pencurian via XSS | Sangat tinggi: terbaca langsung oleh JS | Rendah untuk refresh token; access token pendek di closure RAM | Paling rendah: browser tidak memegang token OAuth mentah |
| Risiko [CSRF](../../../05-lampiran/glosarium.md#csrf) | Rendah (header manual) | Perlu proteksi pada `/token/refresh` (`SameSite`, cek `Origin`) | Perlu proteksi menyeluruh (`SameSite=Lax`/`Strict`, anti-CSRF) |
| Bertahan saat reload / tab baru | Ya | Ya, via *silent refresh* memakai refresh cookie | Ya, cookie otomatis terkirim |
| Beban infrastruktur backend | Tidak ada | Sedang (auth server menerbitkan refresh cookie `HttpOnly`) | Lebih tinggi (layanan proxy BFF + session store Redis) |
| Kelayakan production SaaS B2B | Dilarang | Sangat baik untuk SPA dengan API subdomain terpisah | Rekomendasi utama IETF |

Variabel `let accessToken` di dalam `createInMemoryTokenStore` membentuk [closure](../../../05-lampiran/glosarium.md#closure) privat yang tidak dapat diintip dari `window` maupun `localStorage`. Walau begitu, bila XSS menguasai penuh konteks eksekusi halaman, penyerang tetap bisa mencegat `fetch` di tab aktif. Karena itu, closure memori dan cookie `HttpOnly` harus selalu dipasangkan dengan sanitasi HTML dan [CSP](../../../05-lampiran/glosarium.md#csp) (dibahas pada Modul 14).

Pada arsitektur **BFF (`HttpOnly` cookie penuh)**, browser hanya menyimpan cookie opak bertanda `HttpOnly; Secure; SameSite=Lax; Path=/` ([SameSite cookie](../../../05-lampiran/glosarium.md#samesite-cookie)). Atribut `SameSite=Lax` memberi keseimbangan praktis: cookie tetap terkirim saat navigasi top-level `GET` normal (sehingga redirect balik dari IdP bekerja mulus), tetapi ditahan pada request `POST` lintas situs yang menjadi vektor utama CSRF. BFF kemudian menerjemahkan cookie tersebut menjadi header `Authorization: Bearer ...` di sisi server sebelum meneruskannya ke API internal.

Sebaliknya, proyek `kode/` Modul 13 memakai **In-Memory Access Token + Refresh Cookie**: access token berumur pendek (300 detik) hidup di memori untuk memanggil `api.antrerapi.test`, sedangkan refresh token terisolasi di cookie `HttpOnly` khusus untuk `POST /v1/token/refresh`. Karena memori JavaScript selalu kosong setiap kali pengguna menekan reload (`F5`) atau membuka tab baru, aplikasi production dengan pola ini wajib memodelkan state autentikasi awal secara eksplisit (`'checking' | 'authenticated' | 'unauthenticated'`). Selama *silent refresh* perdana masih berjalan saat boot, UI menampilkan indikator memuat ringan alih-alih langsung memunculkan form login yang berkedip sesaat (*login flash*).

### Single-Flight Refresh Queue, `sessionEpoch`, dan perlindungan balapan logout

Saat 5 request paralel (`AR-101`–`AR-105`) berangkat membawa `expired-token` dan sama-sama mendapat `401`, microtask pertama melihat `inFlightRefresh === null`, menyimpan `startEpoch = sessionEpoch`, membuat satu `Promise` `refreshSession()`, dan menyimpannya secara sinkron sebelum `await` berikutnya. Keempat request lain melihat `inFlightRefresh` sudah terisi dan langsung menunggu `Promise` yang identik. Setelah refresh selesai, `.then()` memperbarui `tokenStore` sekali dan `.finally()` mereset `inFlightRefresh = null` agar siklus berikutnya tetap berjalan.

```mermaid
sequenceDiagram
    participant UI as "5 Request Paralel UI"
    participant Client as "createAuthFetchClient"
    participant Auth as "Auth Server / BFF (/v1/token/refresh)"
    participant API as "AntreRapi API"

    UI->>Client: 5x authorizedFetch() serentak
    Client->>Client: assertTrustedAuthUrl() untuk tiap URL
    Client->>API: 5x GET dengan Bearer expired-token
    API-->>Client: 5x HTTP 401 Unauthorized
    Client->>Auth: TEPAT 1x POST /v1/token/refresh (Single-Flight lock)
    Auth-->>Client: 200 OK (fresh-token-v1)
    Client->>Client: Periksa sessionEpoch === startEpoch, simpan token baru
    Client->>API: 5x retry GET dengan Bearer fresh-token-v1
    API-->>UI: 5x HTTP 200 OK
```

Implementasi `kode/src/auth/session-client.ts` menutup dua [race condition](../../../05-lampiran/glosarium.md#race-condition) penting:

- **Token sudah di-rotate oleh request tetangga:** Jika `latestToken` di `tokenStore` berbeda dari `sentToken` yang dulu dikirim request lambat, klien langsung me-retry dengan `latestToken` tanpa memanggil refresh lagi.
- **Logout di tengah refresh pending (zombie session):** Jika operator menekan Logout saat `POST /v1/token/refresh` masih tertahan di jaringan, `invalidateSession()` menaikkan `sessionEpoch += 1`, mengosongkan `inFlightRefresh`, dan menghapus token. Ketika respons lama akhirnya tiba membawa `late-fresh-token`, pengecekan `sessionEpoch !== startEpoch` menolak penulisan ulang token dan tidak menyentuh state sesi baru.

Selain itu, perhatikan perbedaan halus antara helper generik `createSingleFlightRefresher` pada Latihan 2 dan implementasi penuh di `kode/src/auth/session-client.ts`. Pada versi penuh, blok `.catch()` dan `.finally()` tetap memeriksa `if (sessionEpoch === startEpoch)`. Mengapa pemeriksaan di `.finally()` sama krusialnya dengan di `.then()`? Bayangkan urutan ini: operator A memulai refresh lambat (`epoch = 0`), menekan logout (`epoch = 1`, `inFlightRefresh = null`), operator B login lalu memicu refresh baru (`epoch = 1`, `inFlightRefresh = promiseB`), barulah refresh milik operator A selesai. Tanpa guard `sessionEpoch === startEpoch` di dalam `.finally()`, selesainya refresh operator A akan secara tidak sengaja menghapus `inFlightRefresh` milik operator B menjadi `null`, merusak Single-Flight lock untuk sesi baru.

Terakhir, retry `401` dibatasi maksimal satu kali. Bila percobaan ulang tetap `401`, token dibersihkan dan callback `onSessionExpired` segera dijalankan agar tidak terjadi loop jaringan tak terbatas. Pendekatan ini menjaga stabilitas baik di browser operator maupun di beban server auth saat terjadi insiden rotasi kunci atau pencabutan massal sesi.

### Batas kepercayaan URL dan kebijakan CORS ber-allowlist

Validasi URL di klien, [Same-Origin Policy (SOP)](../../../05-lampiran/glosarium.md#sop), dan [CORS](../../../05-lampiran/glosarium.md#cors) bekerja di lapisan berbeda dan tidak saling menggantikan.

Di sisi klien, `assertTrustedAuthUrl` pada `kode/src/auth/session-client.ts` menjadi gerbang sebelum `fetch` memasang header `Authorization` atau `credentials: 'include'`. Ia mencegah dua jebakan klasik:

1. **URL protocol-relative (`//...`):** String `//evil.example/steal` lolos pengecekan naif `url.startsWith('/')`, padahal browser mengarahkan request ke host asing `evil.example`. Karena itu `assertTrustedAuthUrl` hanya mengizinkan path relatif `url.startsWith('/') && !url.startsWith('//')` dan melempar error untuk `//`.
2. **Normalisasi origin via `new URL(url)`:** Pengecekan string awalan seperti `url.startsWith('https://api.antrerapi.test')` dapat dibobol oleh `https://api.antrerapi.test.evil.example`. Membandingkan `parsed.origin` terhadap `DEFAULT_ALLOWED_AUTH_ORIGINS` memastikan kesesuaian penuh scheme, host, dan port.

Di sisi server (ditiru oleh `kode/src/mocks/auth-handlers.ts`), request lintas origin berkredensial memicu [preflight request](../../../05-lampiran/glosarium.md#preflight-request) `OPTIONS`. Handler memakai allowlist origin eksplisit (`resolveCorsHeaders`) yang memantulkan `Access-Control-Allow-Origin` spesifik, menyertakan `Access-Control-Allow-Credentials: true`, dan selalu menambahkan [Vary header](../../../05-lampiran/glosarium.md#vary-header) (`Vary: Origin`) agar proxy atau CDN tidak mencampur respons antar-origin. Wildcard `*` **tidak pernah** dipakai karena browser menolak `*` pada request berkredensial. Pada lingkungan pengujian Vitest dengan [Happy DOM](../../../05-lampiran/glosarium.md#happy-dom), `buildCorsHeaders` menyertakan fallback ke `globalThis.location?.origin` hanya ketika header `Origin` tidak ikut diteruskan oleh interceptor mock; pada browser nyata, user-agent selalu melampirkan header `Origin` pada setiap request lintas origin secara otomatis sehingga server tidak boleh menebak atau mengasumsikan origin kosong sebagai origin tepercaya.

Tegaskan selalu batas tanggung jawab ini: **CORS adalah kebijakan browser, bukan autentikasi atau rate limit API.** Klien non-browser (`curl`, bot, skrip Python) mengabaikan CORS sepenuhnya, sehingga verifikasi token, otorisasi tenant, dan pembatasan trafik wajib tetap ditegakkan di backend. Rincian lengkap tersedia di [MDN Web Docs · Cross-Origin Resource Sharing (CORS)](https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS).

```mermaid
flowchart TB
    Call["authorizedFetch(url)"] --> Guard{"assertTrustedAuthUrl(url)"}
    Guard -->|"url diawali // atau origin asing"| Block["Lempar Error: tidak ada request jaringan"]
    Guard -->|"Relatif /path atau origin di allowlist"| Fetch["fetch(url, credentials: include + Bearer)"]
    Fetch --> Pre{"Server cek Origin via ALLOWED_CORS_ORIGINS"}
    Pre -->|"Cocok"| Allow["Pantulkan ACAO: origin, ACAC: true, Vary: Origin"]
    Pre -->|"Tidak cocok"| Deny["Tanpa ACAO/ACAC + tetap Vary: Origin"]
```

### Pembersihan lintas tenant saat logout dan implikasi UU PDP

Menghapus access token dari closure memori belum cukup pada aplikasi multi-tenant seperti AntreRapi. Data pelanggan, jadwal staf, dan catatan booking tetap berada di memori [TanStack Query](../../../05-lampiran/glosarium.md#tanstack-query) hingga `gcTime` habis. Jika operator berganti shift atau akun tanpa reload penuh, data pribadi tenant sebelumnya dapat sempat tampil—melanggar isolasi tenant (`BR-01`) dan ketentuan **UU No. 27 Tahun 2022 ([UU PDP](../../../05-lampiran/glosarium.md#uu-pdp))**.

Karena itu, `logoutSession` di `kode/src/auth/session-client.ts` bekerja berurutan: menaikkan `sessionEpoch` dan mengosongkan token secara sinkron lewat `invalidateSession()`, menjalankan `queryClient.clear()`, lalu mengirim `POST /v1/logout` dengan `credentials: 'include'` di dalam blok `try/catch` *best-effort* agar jaringan lambat tidak menghalangi pembersihan lokal. Untuk menjaga isolasi pada skenario multi-tab (misalnya staf kasir membuka halaman antrean di tab pertama dan jadwal terapis di tab kedua), Anda dapat menyiarkan sinyal logout ringan melalui `new BroadcastChannel('antrerapi-auth')` yang hanya berisi penanda event seperti `{ type: 'SESSION_CLEARED' }`—tanpa pernah menyertakan access token maupun data pribadi di dalam payload pesan—sehingga seluruh tab yang masih terbuka langsung memanggil `invalidateSession()` dan `queryClient.clear()` secara serentak.

Pastikan pula Anda tidak mengaktifkan persistensi cache TanStack Query (seperti plugin `persistQueryClient` ke `localStorage` atau IndexedDB) untuk data berlabel pribadi pelanggan kecuali seluruh data sensitif sudah dikecualikan secara eksplisit dan dibersihkan tuntas saat logout. Di lingkungan konsol kasir bersama, keutuhan batas data antar-tenant (`BR-01`) selalu lebih utama daripada kenyamanan reload offline singkat.

### Legacy Bridge Note

Pada codebase React lama (2017–2021), Anda sering menjumpai JWT disimpan di `localStorage`, Implicit Flow (`response_type=token`), interceptor `401` paralel tanpa lock, serta unit test Jest/Enzyme yang meng-mock `localStorage` secara artifisial:

```typescript
// Pseudo-code legacy (2017-2021), JANGAN ditiru di codebase baru
export async function legacyApiGet(path: string) {
  const token = localStorage.getItem('access_token');
  const res = await fetch(`https://api.example.test${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (res.status === 401) {
    // Setiap request paralel menembak refresh sendiri-sendiri!
    const refreshed = await fetch('https://auth.example.test/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken: localStorage.getItem('refresh_token') }),
    });
    const data = (await refreshed.json()) as { accessToken: string };
    localStorage.setItem('access_token', data.accessToken);
  }
  return res;
}
```

Lakukan migrasi bertahap: bungkus pemanggilan API dalam `createAuthFetchClient` (lengkap dengan Single-Flight Refresh, `sessionEpoch`, dan `assertTrustedAuthUrl`), pindahkan refresh token ke cookie `HttpOnly` di BFF/auth server, pindahkan access token ke closure memori, ganti pengujian stub dengan MSW 3, lalu hapus seluruh jejak token di `localStorage`.

---

## Praktik

Proyek pendamping di [`kode/`](kode/README.md) (`antrerapi-m13-auth-session`) dibangun dengan React 19.3.1, Vite 8.4.2, TypeScript 7.0.2 strict (`erasableSyntaxOnly: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`), TanStack Query 5.108.7, Vitest 5.1.2, dan MSW 3.0.11. Semua endpoint `https://auth.antrerapi.test` dan `https://api.antrerapi.test` diintersep oleh `msw/node` saat pengujian. Jika Anda ingin mencoba login OIDC PKCE nyata melawan Keycloak lokal secara opsional, gunakan profil `auth` di `infra/docker-compose.yml` dengan realm [`antrerapi-realm.json`](../../../infra/keycloak/realms/antrerapi-realm.json) dan akun demo lokal `owner@salon-melati.test` / `local-dev-owner-only` (khusus pengembangan lokal).

### Langkah 1 · Generator PKCE `S256` dan builder URL Keycloak

Berkas `kode/src/auth/pkce.ts` mengimplementasikan utilitas murni berbasis Web Crypto API tanpa dependency kripto eksternal. Perhatikan pembatasan `safeLength` pada rentang 32–96 byte agar panjang `code_verifier` hasil encoding base64url selalu memenuhi batas RFC 7636 (43–128 karakter), serta penghapusan trailing slash pada `issuerUrl` sebelum menyusun path `/protocol/openid-connect/auth`.

```typescript
// File: src/auth/pkce.ts
function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function generateCodeVerifier(byteLength = 32): string {
  const safeLength = Math.max(32, Math.min(96, Math.floor(byteLength)));
  const randomBytes = new Uint8Array(safeLength);
  crypto.getRandomValues(randomBytes);
  return toBase64Url(randomBytes);
}

export async function deriveCodeChallengeS256(codeVerifier: string): Promise<string> {
  const encoded = new TextEncoder().encode(codeVerifier);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return toBase64Url(new Uint8Array(digest));
}

export function buildKeycloakAuthorizeUrl({
  issuerUrl,
  clientId,
  redirectUri,
  codeChallenge,
  state,
  scope = 'openid profile email',
}: {
  issuerUrl: string;
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  state: string;
  scope?: string;
}): string {
  const base = issuerUrl.replace(/\/+$/g, '');
  const url = new URL(`${base}/protocol/openid-connect/auth`);
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', scope);
  url.searchParams.set('state', state);
  url.searchParams.set('code_challenge', codeChallenge);
  url.searchParams.set('code_challenge_method', 'S256');
  return url.toString();
}
```

Perhatikan bagaimana `URL` dan `searchParams.set(...)` dipakai untuk menyusun query string, bukan penggabungan template literal manual. Cara ini mencegah bug encoding karakter khusus pada `redirect_uri` maupun `scope` serta memperkecil risiko injeksi parameter query.

### Langkah 2 · In-memory token store, guard `assertTrustedAuthUrl`, dan Single-Flight Refresh

Berkas `kode/src/auth/session-client.ts` adalah pusat orkestrasi sesi klien. Ada empat bagian utama yang bekerja bersama:

- **`assertTrustedAuthUrl`**: memblokir URL protocol-relative (`//...`), URL yang tidak valid secara sintaksis, dan setiap `parsed.origin` di luar `DEFAULT_ALLOWED_AUTH_ORIGINS` (`https://auth.antrerapi.test` dan `https://api.antrerapi.test`) *sebelum* header `Authorization` maupun `credentials: 'include'` pernah dipasang ke `fetch`.
- **`createInMemoryTokenStore`**: mengunci `accessToken` di dalam closure JavaScript sehingga tidak menyentuh `localStorage` ataupun `sessionStorage`.
- **`createAuthFetchClient`**: menggabungkan `inFlightRefresh` lock, penghitung generasi `sessionEpoch` via `invalidateSession()`, deteksi token yang sudah dirotasi request tetangga (`latestToken !== sentToken`), serta batas retry `401` maksimal satu kali.
- **`refreshViaBffCookie` dan `logoutSession`**: menjalankan refresh berbasis cookie `HttpOnly` serta memastikan logout membersihkan memori, menaikkan `sessionEpoch`, mengosongkan cache `queryClient.clear()` (`BR-01`), dan mengirim revokasi backend secara *best-effort*.

```typescript
// File: src/auth/session-client.ts
import type { QueryClient } from '@tanstack/react-query';

export const AUTH_BASE_URL = 'https://auth.antrerapi.test/v1';
export const API_BASE_URL = 'https://api.antrerapi.test/v1';

export const DEFAULT_ALLOWED_AUTH_ORIGINS: readonly string[] = [
  'https://auth.antrerapi.test',
  'https://api.antrerapi.test',
];

export function assertTrustedAuthUrl(
  url: string,
  allowedOrigins: readonly string[] = DEFAULT_ALLOWED_AUTH_ORIGINS,
): void {
  if (url.startsWith('/') && !url.startsWith('//')) {
    return;
  }
  if (url.startsWith('//')) {
    throw new Error(`Origin tidak dipercaya untuk pengiriman kredensial: ${url}`);
  }
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(`URL autentikasi tidak valid: ${url}`);
  }
  if (!allowedOrigins.includes(parsed.origin)) {
    throw new Error(`Origin tidak dipercaya untuk pengiriman kredensial: ${parsed.origin}`);
  }
}

export interface InMemoryTokenStore {
  getAccessToken: () => string | null;
  setAccessToken: (token: string | null) => void;
  clear: () => void;
}

export function createInMemoryTokenStore(initialToken: string | null = null): InMemoryTokenStore {
  // Token hanya hidup di closure JS (memori), tidak pernah menyentuh localStorage/sessionStorage.
  let accessToken: string | null = initialToken;
  return {
    getAccessToken: () => accessToken,
    setAccessToken: (token) => {
      accessToken = token;
    },
    clear: () => {
      accessToken = null;
    },
  };
}

export function createAuthFetchClient({
  tokenStore,
  refreshSession,
  onSessionExpired,
  allowedOrigins = DEFAULT_ALLOWED_AUTH_ORIGINS,
}: {
  tokenStore: InMemoryTokenStore;
  refreshSession: () => Promise<string>;
  onSessionExpired?: () => void;
  allowedOrigins?: readonly string[];
}) {
  let inFlightRefresh: Promise<string> | null = null;
  let sessionEpoch = 0;

  function invalidateSession(): void {
    sessionEpoch += 1;
    inFlightRefresh = null;
    tokenStore.clear();
  }

  function runSingleFlightRefresh(): Promise<string> {
    if (!inFlightRefresh) {
      const startEpoch = sessionEpoch;
      inFlightRefresh = refreshSession()
        .then((nextToken) => {
          if (sessionEpoch !== startEpoch) {
            throw new Error('Sesi telah diakhiri sebelum refresh selesai.');
          }
          tokenStore.setAccessToken(nextToken);
          return nextToken;
        })
        .catch((err: unknown) => {
          if (sessionEpoch === startEpoch) {
            tokenStore.clear();
            onSessionExpired?.();
          }
          throw err;
        })
        .finally(() => {
          if (sessionEpoch === startEpoch) {
            inFlightRefresh = null;
          }
        });
    }
    return inFlightRefresh;
  }

  async function authorizedFetch(url: string, init: RequestInit = {}): Promise<Response> {
    assertTrustedAuthUrl(url, allowedOrigins);
    const sendWithToken = (token: string | null) => {
      const headers = new Headers(init.headers);
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      return fetch(url, {
        ...init,
        credentials: 'include',
        headers,
      });
    };

    const sentToken = tokenStore.getAccessToken();
    const initialResponse = await sendWithToken(sentToken);
    if (initialResponse.status !== 401) {
      return initialResponse;
    }

    // Jika request lain sudah memperbarui token selama request ini masih di jaringan, pakai token baru tanpa refresh ganda.
    const latestToken = tokenStore.getAccessToken();
    const nextToken =
      latestToken && latestToken !== sentToken ? latestToken : await runSingleFlightRefresh();

    const retryResponse = await sendWithToken(nextToken);
    if (retryResponse.status === 401) {
      tokenStore.clear();
      onSessionExpired?.();
    }
    return retryResponse;
  }

  return { authorizedFetch, runSingleFlightRefresh, invalidateSession };
}

export async function refreshViaBffCookie(): Promise<string> {
  const response = await fetch(`${AUTH_BASE_URL}/token/refresh`, {
    method: 'POST',
    credentials: 'include',
  });
  if (!response.ok) {
    throw new Error(`Refresh sesi gagal (HTTP ${response.status}).`);
  }
  const payload = (await response.json()) as { access_token: string };
  return payload.access_token;
}

export async function logoutSession({
  tokenStore,
  queryClient,
  invalidateSession,
}: {
  tokenStore: InMemoryTokenStore;
  queryClient: QueryClient;
  invalidateSession?: () => void;
}): Promise<void> {
  if (invalidateSession) {
    invalidateSession();
  } else {
    tokenStore.clear();
  }
  queryClient.clear();
  try {
    await fetch(`${AUTH_BASE_URL}/logout`, {
      method: 'POST',
      credentials: 'include',
    });
  } catch {
    // Tetap bersihkan state lokal meskipun endpoint logout gagal dijangkau.
  }
}
```

### Langkah 3 · Mock handler MSW 3 dengan allowlist CORS eksplisit

Di lingkungan pengujian dan demo, `kode/src/mocks/auth-handlers.ts` meniru perilaku server auth dan API secara realistis, termasuk respons error `401` berformat [Problem Details (RFC 9457)](../../../05-lampiran/glosarium.md#problem-details) (`application/problem+json`). Hal penting yang wajib diperhatikan adalah `resolveCorsHeaders`: alih-alih mengembalikan wildcard `Access-Control-Allow-Origin: *`, handler memeriksa origin terhadap `ALLOWED_CORS_ORIGINS`, memantulkan origin yang diizinkan bersama `Access-Control-Allow-Credentials: true`, dan selalu menetapkan `Vary: Origin`. Ingat pula bahwa CORS hanya mengatur perilaku baca browser—bukan mekanisme autentikasi ataupun rate limit API.

```typescript
// File: src/mocks/auth-handlers.ts
import { http, HttpResponse } from 'msw';
import { API_BASE_URL, AUTH_BASE_URL } from '../auth/session-client.ts';

let refreshCallCount = 0;
let activeToken: string | null = null;

export function getRefreshCallCount(): number {
  return refreshCallCount;
}

export function resetAuthMockState(): void {
  refreshCallCount = 0;
  activeToken = null;
}

export const ALLOWED_CORS_ORIGINS = new Set([
  'https://app.antrerapi.test',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
]);

export function resolveCorsHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    Vary: 'Origin',
  };
  if (origin && ALLOWED_CORS_ORIGINS.has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Credentials'] = 'true';
  }
  return headers;
}

function buildCorsHeaders(request: Request): Record<string, string> {
  // Pada browser nyata, header Origin selalu dikirim oleh user-agent pada request lintas-origin.
  // happy-dom kadang menahan header Origin dari interceptor MSW namun tetap memvalidasi ACAO.
  const requestOrigin =
    request.headers.get('Origin') ??
    (typeof globalThis.location?.origin === 'string' ? globalThis.location.origin : null);
  return resolveCorsHeaders(requestOrigin);
}

export const authHandlers = [
  http.options('https://auth.antrerapi.test/*', ({ request }) =>
    new HttpResponse(null, {
      status: 204,
      headers: buildCorsHeaders(request),
    }),
  ),

  http.options('https://api.antrerapi.test/*', ({ request }) =>
    new HttpResponse(null, {
      status: 204,
      headers: buildCorsHeaders(request),
    }),
  ),

  http.post(`${AUTH_BASE_URL}/token/refresh`, ({ request }) => {
    refreshCallCount += 1;
    activeToken = `fresh-token-v${refreshCallCount}`;
    return HttpResponse.json(
      {
        access_token: activeToken,
        expires_in: 300,
      },
      { headers: buildCorsHeaders(request) },
    );
  }),

  http.post(`${AUTH_BASE_URL}/logout`, ({ request }) => {
    activeToken = null;
    return HttpResponse.json({ ok: true }, { headers: buildCorsHeaders(request) });
  }),

  http.get(`${API_BASE_URL}/bookings/:id`, ({ params, request }) => {
    const cors = buildCorsHeaders(request);
    const authHeader = request.headers.get('Authorization');
    if (!activeToken || authHeader !== `Bearer ${activeToken}`) {
      return HttpResponse.json(
        {
          type: 'https://antrerapi.test/errors/unauthorized',
          title: 'Access token kedaluwarsa',
          status: 401,
          detail: 'Token sesi kedaluwarsa atau belum valid.',
        },
        {
          status: 401,
          headers: { ...cors, 'Content-Type': 'application/problem+json' },
        },
      );
    }

    const id = String(params['id'] ?? 'AR-101');
    return HttpResponse.json(
      {
        id,
        tenantSlug: 'salon-melati.antrerapi.test',
        customerName: `Pelanggan ${id}`,
      },
      { headers: cors },
    );
  }),
];
```

### Langkah 4 · Integrasi UI di `SessionConsole`

Komponen `kode/src/components/session-console.tsx` menghubungkan ketiga modul di atas ke dalam UI React 19 yang dapat langsung diinteraksikan. `tokenStore` dan `authClient` di-memoize via `useMemo` agar instance closure dan lock `inFlightRefresh` tetap tunggal lintas re-render, tidak ter-reset setiap kali state `results` atau `statusMessage` berubah.

```tsx
// File: src/components/session-console.tsx
import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import {
  buildKeycloakAuthorizeUrl,
  deriveCodeChallengeS256,
  generateCodeVerifier,
} from '../auth/pkce.ts';
import {
  API_BASE_URL,
  createAuthFetchClient,
  createInMemoryTokenStore,
  logoutSession,
  refreshViaBffCookie,
} from '../auth/session-client.ts';

export function SessionConsole() {
  const queryClient = useQueryClient();
  const tokenStore = useMemo(() => createInMemoryTokenStore('expired-token'), []);
  const authClient = useMemo(
    () =>
      createAuthFetchClient({
        tokenStore,
        refreshSession: refreshViaBffCookie,
        onSessionExpired: () => {
          setStatusMessage('Sesi habis. Silakan login ulang via Keycloak PKCE.');
        },
      }),
    [tokenStore],
  );

  const [authorizeUrl, setAuthorizeUrl] = useState<string | null>(null);
  const [results, setResults] = useState<string[]>([]);
  const [statusMessage, setStatusMessage] = useState<string>('');

  async function handleGeneratePkceUrl() {
    const verifier = generateCodeVerifier();
    const challenge = await deriveCodeChallengeS256(verifier);
    const url = buildKeycloakAuthorizeUrl({
      issuerUrl: 'http://localhost:18180/realms/antrerapi',
      clientId: 'antrerapi-console',
      redirectUri: 'http://localhost:5173/callback',
      codeChallenge: challenge,
      state: crypto.randomUUID(),
    });
    setAuthorizeUrl(url);
    setStatusMessage('URL OAuth 2.0 PKCE (S256) siap.');
  }

  async function handleLoadFiveParallel() {
    setResults([]);
    try {
      const ids = ['AR-101', 'AR-102', 'AR-103', 'AR-104', 'AR-105'];
      const responses = await Promise.all(
        ids.map((id) => authClient.authorizedFetch(`${API_BASE_URL}/bookings/${id}`)),
      );
      const bodies = await Promise.all(
        responses.map(async (res) => {
          if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
          }
          const data = (await res.json()) as { id: string; customerName: string };
          return `${data.id}: ${data.customerName}`;
        }),
      );
      setResults(bodies);
      setStatusMessage('5 request paralel sukses setelah 1x Single-Flight refresh.');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Gagal memuat data.');
    }
  }

  async function handleLogout() {
    await logoutSession({
      tokenStore,
      queryClient,
      invalidateSession: authClient.invalidateSession,
    });
    setResults([]);
    setStatusMessage('Token memori & cache TanStack Query dibersihkan.');
  }

  return (
    <div className="app-shell">
      <section className="panel" aria-labelledby="pkce-heading">
        <h2 id="pkce-heading">1. OAuth 2.0 Authorization Code + PKCE (S256)</h2>
        <div className="toolbar">
          <button type="button" onClick={() => void handleGeneratePkceUrl()}>
            Buat URL Login PKCE
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => void handleLoadFiveParallel()}
          >
            Kirim 5 Request Paralel (401 → 1 Refresh)
          </button>
          <button type="button" className="secondary" onClick={() => void handleLogout()}>
            Logout &amp; Bersihkan Sesi
          </button>
        </div>
        {authorizeUrl ? (
          <p style={{ wordBreak: 'break-all' }}>
            <code>{authorizeUrl}</code>
          </p>
        ) : null}
        <p role="status" className={statusMessage ? 'success-banner' : undefined}>
          {statusMessage}
        </p>
      </section>

      <section className="panel" aria-labelledby="results-heading">
        <h2 id="results-heading">2. Hasil Request Terautentikasi</h2>
        <ul>
          {results.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
```

### Langkah 5 · Pengujian terpadu dengan Vitest 5 dan MSW 3

Berkas `kode/test/auth-session.test.tsx` menguji tujuh skenario kritis end-to-end di level jaringan virtual menggunakan `setupServer` dari `msw/node` dan lingkungan [Happy DOM](../../../05-lampiran/glosarium.md#happy-dom): pembuatan PKCE `S256`, coalescing 5 request `401` paralel menjadi 1 refresh, pembersihan cache TanStack Query saat logout, penjagaan `sessionEpoch` ketika logout terjadi di tengah refresh pending, pemanfaatan token baru tanpa refresh ganda, penolakan origin asing sekaligus protocol-relative URL `//evil.example/steal`, dan verifikasi header CORS origin eksplisit tanpa wildcard.

```tsx
// File: test/auth-session.test.tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  buildKeycloakAuthorizeUrl,
  deriveCodeChallengeS256,
  generateCodeVerifier,
} from '../src/auth/pkce.ts';
import {
  API_BASE_URL,
  createAuthFetchClient,
  createInMemoryTokenStore,
  logoutSession,
  refreshViaBffCookie,
} from '../src/auth/session-client.ts';
import { SessionConsole } from '../src/components/session-console.tsx';
import {
  authHandlers,
  getRefreshCallCount,
  resetAuthMockState,
  resolveCorsHeaders,
} from '../src/mocks/auth-handlers.ts';

const server = setupServer(...authHandlers);

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});

beforeEach(() => {
  resetAuthMockState();
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  server.resetHandlers();
  cleanup();
});

afterAll(() => {
  server.close();
});

describe('Modul 13 · Autentikasi OIDC PKCE & Single-Flight Refresh', () => {
  it('membangkitkan code_verifier & code_challenge S256 RFC 7636 serta URL Keycloak PKCE valid', async () => {
    const verifier = generateCodeVerifier();
    const challenge = await deriveCodeChallengeS256(verifier);

    expect(verifier).toMatch(/^[A-Za-z0-9_-]{43,}$/);
    expect(challenge).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(challenge).not.toBe(verifier);

    const url = new URL(
      buildKeycloakAuthorizeUrl({
        issuerUrl: 'http://localhost:18180/realms/antrerapi',
        clientId: 'antrerapi-console',
        redirectUri: 'http://localhost:5173/callback',
        codeChallenge: challenge,
        state: 'state-123',
      }),
    );

    expect(url.searchParams.get('response_type')).toBe('code');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('code_challenge')).toBe(challenge);
  });

  it('menggabungkan 5 request paralel yang mendapat 401 menjadi TEPAT 1 kali refresh (Single-Flight)', async () => {
    const tokenStore = createInMemoryTokenStore('expired-token');
    const client = createAuthFetchClient({
      tokenStore,
      refreshSession: refreshViaBffCookie,
    });

    const ids = ['AR-101', 'AR-102', 'AR-103', 'AR-104', 'AR-105'];
    const responses = await Promise.all(
      ids.map((id) => client.authorizedFetch(`${API_BASE_URL}/bookings/${id}`)),
    );

    expect(responses.every((res) => res.status === 200)).toBe(true);
    expect(getRefreshCallCount()).toBe(1);
    expect(tokenStore.getAccessToken()).toBe('fresh-token-v1');
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('membersihkan token memori dan cache TanStack Query saat logout (BR-01)', async () => {
    const user = userEvent.setup();
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    queryClient.setQueryData(['tenant', 'salon-melati', 'bookings'], [{ id: 'AR-101' }]);

    render(
      <QueryClientProvider client={queryClient}>
        <SessionConsole />
      </QueryClientProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Kirim 5 Request Paralel (401 → 1 Refresh)' }));
    expect(await screen.findByText('AR-101: Pelanggan AR-101')).toBeTruthy();
    expect(getRefreshCallCount()).toBe(1);

    await user.click(screen.getByRole('button', { name: 'Logout & Bersihkan Sesi' }));
    expect((await screen.findByRole('status')).textContent).toContain('dibersihkan');
    expect(queryClient.getQueryData(['tenant', 'salon-melati', 'bookings'])).toBeUndefined();

    const store = createInMemoryTokenStore('secret-token');
    await logoutSession({ tokenStore: store, queryClient });
    expect(store.getAccessToken()).toBeNull();
  });

  it('tidak menghidupkan kembali token jika logout terjadi saat refresh masih pending', async () => {
    let resolveRefresh!: (token: string) => void;
    const tokenStore = createInMemoryTokenStore('expired-token');
    const queryClient = new QueryClient();
    const client = createAuthFetchClient({
      tokenStore,
      refreshSession: () =>
        new Promise<string>((resolve) => {
          resolveRefresh = resolve;
        }),
    });

    const pendingRefresh = client.runSingleFlightRefresh();
    await logoutSession({
      tokenStore,
      queryClient,
      invalidateSession: client.invalidateSession,
    });
    resolveRefresh('late-fresh-token');

    await expect(pendingRefresh).rejects.toThrow(/diakhiri/);
    expect(tokenStore.getAccessToken()).toBeNull();
  });

  it('memakai token terbaru tanpa refresh ganda bila token sudah dirotasi request sebelumnya', async () => {
    const tokenStore = createInMemoryTokenStore('expired-token');
    const client = createAuthFetchClient({
      tokenStore,
      refreshSession: refreshViaBffCookie,
    });

    const first = await client.authorizedFetch(`${API_BASE_URL}/bookings/AR-101`);
    expect(first.status).toBe(200);
    expect(getRefreshCallCount()).toBe(1);

    // Simulasikan pemanggil lain yang masih memegang token lama di memori sebelum rotasi
    const staleStore = createInMemoryTokenStore('expired-token');
    const staleClient = createAuthFetchClient({
      tokenStore: staleStore,
      refreshSession: async () => {
        staleStore.setAccessToken('fresh-token-v1');
        return 'fresh-token-v1';
      },
    });
    staleStore.setAccessToken('fresh-token-v1');
    const second = await staleClient.authorizedFetch(`${API_BASE_URL}/bookings/AR-102`);
    expect(second.status).toBe(200);
    expect(getRefreshCallCount()).toBe(1);
  });

  it('menolak pengiriman bearer token atau cookie ke origin asing yang tidak ada di allowlist', async () => {
    const tokenStore = createInMemoryTokenStore('secret-token');
    const client = createAuthFetchClient({
      tokenStore,
      refreshSession: refreshViaBffCookie,
    });

    await expect(client.authorizedFetch('https://evil.example/steal')).rejects.toThrow(
      /Origin tidak dipercaya/,
    );
    await expect(client.authorizedFetch('//evil.example/steal')).rejects.toThrow(
      /Origin tidak dipercaya/,
    );
  });

  it('mengembalikan header CORS origin eksplisit dengan credentials dan menolak wildcard', () => {
    const allowedHeaders = resolveCorsHeaders('https://app.antrerapi.test');
    expect(allowedHeaders['Access-Control-Allow-Origin']).toBe('https://app.antrerapi.test');
    expect(allowedHeaders['Access-Control-Allow-Credentials']).toBe('true');
    expect(allowedHeaders['Vary']).toBe('Origin');

    const deniedHeaders = resolveCorsHeaders('https://evil.example');
    expect(deniedHeaders['Access-Control-Allow-Origin']).toBeUndefined();
    expect(deniedHeaders['Access-Control-Allow-Credentials']).toBeUndefined();
  });
});
```

### Menjalankan dan menguji

Jalankan perintah berikut di PowerShell dari direktori `kode/` untuk memasang dependensi, menjalankan 7 pengujian Vitest pada `test/auth-session.test.tsx`, serta memverifikasi seluruh paket proyek dan keempat folder `solusi/` melalui `uji.ps1`:

```powershell
cd 01-react/bagian-3-production-ready/13-autentikasi-dan-manajemen-sesi-browser/kode
pnpm install --frozen-lockfile
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan dari `pwsh -NoProfile -File .\uji.ps1`:

```text
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (tsc --noEmit, vite build & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, dokumentasi README, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Build production OIDC PKCE + Single-Flight Refresh terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 13 React).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jangan pernah menyimpan access token atau refresh token di `localStorage`, `sessionStorage`, atau cookie non-`HttpOnly`. Pilih arsitektur BFF (`HttpOnly`, `Secure`, `SameSite=Lax`/`Strict`) atau in-memory access token berumur pendek plus refresh cookie, lindungi setiap pengiriman kredensial dengan `assertTrustedAuthUrl`, dan wajib bersihkan token memori beserta seluruh cache TanStack Query (`queryClient.clear()`) saat sesi berakhir atau tenant berganti (`BR-01`).

- **Gunakan allowlist CORS eksplisit tanpa wildcard `*` untuk kredensial:** Setiap layanan auth dan API yang menerima cookie atau header `Authorization` harus memvalidasi `Origin` terhadap daftar eksplisit (seperti `ALLOWED_CORS_ORIGINS`), memantulkan origin yang cocok bersama `Access-Control-Allow-Credentials: true`, dan selalu menyertakan `Vary: Origin`. Ingat bahwa CORS bukan kontrol autentikasi maupun rate limit; API wajib memvalidasi JWT, scope tenant, dan batas laju request secara mandiri.
- **Batasi retry `401` tepat satu kali:** Setelah `runSingleFlightRefresh()` mengembalikan token baru, ulangi permintaan asli maksimal sekali. Jika percobaan ulang masih mengembalikan `401`, langsung bersihkan sesi lokal dan arahkan pengguna ke layar login ulang agar browser tidak masuk loop tak terbatas.
- **Selalu lindungi alur refresh dengan `sessionEpoch`:** Setiap operasi logout atau pergantian tenant wajib menaikkan penghitung epoch secara sinkron sebelum request revokasi jaringan berangkat, sehingga respons refresh yang tertinggal di jaringan tidak pernah menulis ulang token ke dalam memori.
- **Validasi parameter `state` dan bersihkan callback URL:** Tolak callback OAuth jika `state` kosong atau berbeda dari nilai yang dibuat saat redirect dimulai. Segera hapus `code` dan `state` dari URL bar memakai `history.replaceState` sebelum melakukan pemanggilan API atau membiarkan skrip analitik membaca URL.
- **Jangan pernah mencatat token atau PII pelanggan ke telemetry:** Pastikan interceptor error, log console, maupun konfigurasi Sentry tidak pernah menyertakan header `Authorization`, cookie, `code_verifier`, maupun parameter callback OAuth.
- **Selaraskan TTL token dengan clock-skew buffer:** Jika aplikasi memeriksa kedaluwarsa access token secara lokal sebelum mengirim request, sisipkan buffer 30 detik (seperti pada Latihan 3) untuk mengompensasi selisih jam antara perangkat operator dan server autentikasi.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Memanggil `POST /v1/token/refresh` secara langsung di dalam setiap interceptor `401` tanpa Single-Flight lock memicu mekanisme *refresh token reuse detection* di Keycloak atau Authorization Server modern, sehingga bukan hanya satu request yang gagal—seluruh sesi operator di perangkat tersebut langsung dicabut seketika.

### 1. Menyimpan access token atau refresh token di `localStorage`

```typescript
// Kode salah: menyimpan JWT mentah di Web Storage
export function storeTokens(accessToken: string, refreshToken: string) {
  localStorage.setItem('access_token', accessToken);
  localStorage.setItem('refresh_token', refreshToken);
}
```

**Akibatnya:** Setiap celah XSS atau script pihak ketiga (termasuk tag analitik atau ekstensi browser yang disusupi) dapat membaca kedua token sekaligus dan menggunakannya dari mesin penyerang di luar browser korban hingga masa berlaku token habis.

```typescript
// Kode benar: simpan access token hanya di closure memori dan refresh token di cookie HttpOnly
const tokenStore = createInMemoryTokenStore();
tokenStore.setAccessToken(accessToken);
```

### 2. Menjalankan refresh token paralel tanpa antrean Single-Flight

```typescript
// Kode salah: 5 request paralel 401 = 5 panggilan refresh token serentak
async function fetchBooking(id: string) {
  const res = await fetch(`https://api.antrerapi.test/v1/bookings/${id}`);
  if (res.status === 401) {
    await fetch('https://auth.antrerapi.test/v1/token/refresh', {
      method: 'POST',
      credentials: 'include',
    });
  }
  return res;
}
```

**Akibatnya:** Empat permintaan berikutnya mengirim refresh token lama yang baru saja dirotasi oleh permintaan pertama. Seluruh batch gagal dengan `401`, operator terlempar ke halaman login di tengah antrean check-in yang ramai, dan metrik error auth melonjak tajam.

```typescript
// Kode benar: semua request paralel berbagi satu Promise inFlightRefresh melalui client terpusat
const response = await authClient.authorizedFetch(`${API_BASE_URL}/bookings/${id}`);
```

### 3. Menganggap `url.startsWith('/')` aman dan mengabaikan URL protocol-relative

```typescript
// Kode salah: lolos untuk '//evil.example/steal'!
function isSafeUrl(url: string) {
  return url.startsWith('/') || url.startsWith('https://api.antrerapi.test');
}
```

**Akibatnya:** Input `//evil.example/steal` dianggap path relatif padahal browser mengarahkannya ke domain asing `evil.example` sambil membawa `Authorization: Bearer ...` dan `credentials: 'include'`. Selain itu, `https://api.antrerapi.test.evil.example/steal` juga lolos pengecekan `startsWith` string polos.

```typescript
// Kode benar: tolak '//' dan verifikasi parsed.origin terhadap allowlist eksplisit
assertTrustedAuthUrl(targetUrl, DEFAULT_ALLOWED_AUTH_ORIGINS);
```

### 4. Mengembalikan wildcard CORS `*` atau membiarkan cache tenant tersisa saat logout

```typescript
// Kode salah: wildcard '*' tidak valid bersama credentials dan logout tidak membersihkan cache
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Credentials': 'true',
};

function badLogout(tokenStore: InMemoryTokenStore) {
  tokenStore.clear(); // Cache TanStack Query milik tenant lama masih utuh di RAM!
}
```

**Akibatnya:** Browser menolak respons API berkredensial yang memakai wildcard `*`, dan tidak menghapus cache query menyebabkan kebocoran lintas tenant (`BR-01`) saat perangkat dipakai bergantian oleh staf atau akun dari outlet berbeda.

```typescript
// Kode benar: allowlist origin eksplisit + Vary: Origin + bersihkan sessionEpoch dan queryClient
const corsHeaders = resolveCorsHeaders(requestOrigin);
await logoutSession({
  tokenStore,
  queryClient,
  invalidateSession: authClient.invalidateSession,
});
```

---

## Di dunia nyata

Bayangkan operasional pagi hari di sebuah jaringan salon dan klinik kecantikan multi-cabang yang memakai **AntreRapi Console** (`salon-melati.antrerapi.test`). Tepat pukul 09.00 WIB saat resepsionis membuka kembali tablet di meja kasir setelah idle beberapa jam, konsol secara bersamaan me-render 5 panel operasional: antrean check-in aktif, jadwal staf terapis, ketersediaan slot layanan, status ruangan, serta ringkasan pembayaran layanan harian dalam format Rupiah—misalnya total transaksi layanan pagi sebesar `Rp485.000` yang disimpan sebagai integer `485000` dan diformat di UI melalui `new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(485_000)`.

Karena access token berumur pendek sudah kedaluwarsa saat tablet idle, kelima request tersebut serentak memicu `401`. Berkat `createAuthFetchClient`, operator tidak melihat error merah atau terlempar keluar dari halaman antrean: tepat satu permintaan `POST /v1/token/refresh` dikirim memakai cookie `HttpOnly`, empat widget lain menunggu pada `Promise` yang sama, lalu seluruh widget tampil segar dalam satu siklus retry transparan. Pada saat bersamaan, jika admin cabang mencoba membuka tautan laporan eksternal atau konfigurasi webhook tidak tepercaya (`//vendor-lain.example/export`), guard `assertTrustedAuthUrl` langsung memblokir panggilan tersebut sebelum token sesi sempat keluar dari origin `*.antrerapi.test`.

Saat pergantian shift pukul 17.00 WIB, resepsionis menekan **Logout & Bersihkan Sesi**. Meskipun sinyal Wi-Fi di sudut meja kasir sedang tersendat sehingga panggilan revokasi `/v1/logout` membutuhkan waktu lama atau gagal, `logoutSession` tetap segera menaikkan `sessionEpoch`, mengosongkan token di memori, dan menjalankan `queryClient.clear()`. Resepsionis shift malam tidak pernah melihat sisa data pelanggan, jadwal, maupun ringkasan transaksi shift sebelumnya, dan tidak ada respons refresh terlambat yang sanggup menghidupkan kembali sesi lama di latar belakang.

---

## Latihan

Seluruh latihan berada di folder `solusi/latihan-1` hingga `solusi/latihan-4` dan dapat diverifikasi mandiri dengan `pnpm run typecheck` serta `pnpm test` di masing-masing folder:

1. **[Dasar]** Buat utilitas `deriveS256Challenge` (base64url RFC 7636) dan `verifyOAuthState` untuk melindungi callback dari Login CSRF ([solusi/latihan-1/](solusi/latihan-1/README.md)).
   - *Kriteria selesai:* Verifier standar RFC 7636 (`dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk`) menghasilkan challenge tepat 43 karakter `E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM`, `verifyOAuthState` menolak state berbeda (`false`), dan `pnpm test` di `solusi/latihan-1/` lulus tanpa error.
2. **[Menengah]** Implementasikan `createSingleFlightRefresher` generik agar banyak pemanggilan refresh paralel berbagi satu `Promise` aktif lalu slot kembali bersih setelah selesai ([solusi/latihan-2/](solusi/latihan-2/README.md)).
   - *Kriteria selesai:* Lima panggilan paralel pada batch pertama menghasilkan `calls === 1` dengan nilai kembalian identik `['token-1', 'token-1', 'token-1', 'token-1', 'token-1']`, pemanggilan berikutnya setelah selesai menghasilkan `calls === 2` (`'token-2'`), dan `pnpm test` di `solusi/latihan-2/` lulus.
3. **[Menengah]** Bangun `createTokenVault` in-memory dengan *clock-skew buffer* 30 detik (`30_000 ms`) tanpa menyentuh `localStorage` ([solusi/latihan-3/](solusi/latihan-3/README.md)).
   - *Kriteria selesai:* Token dengan TTL 120 detik pada `nowMs = 1_000_000` masih valid pada `1_050_000`, dianggap kedaluwarsa (`null`) pada `1_090_000` (30 detik sebelum habis), `localStorage.length === 0`, dan `pnpm test` di `solusi/latihan-3/` lulus.
4. **[Tantangan]** Bangun komponen React `SessionGate` yang otomatis me-refresh dan me-retry request `401` melalui MSW 3 serta menampilkan alert login ulang ketika refresh ikut ditolak ([solusi/latihan-4/](solusi/latihan-4/README.md)).
   - *Kriteria selesai:* Klik **Muat profil** saat token awal kedaluwarsa pulih otomatis dan menampilkan status `Halo, Ayu`, lalu ketika handler refresh diubah mengembalikan `401`, UI menampilkan elemen `role="alert"` berisi teks `login ulang`; seluruh test di `solusi/latihan-4/` lulus.

---

## Ringkasan

- Gunakan **OAuth 2.0 Authorization Code + PKCE (`S256`)** berbasis Web Crypto API untuk setiap public client SPA agar tidak ada `client_secret` maupun token di URL fragment.
- Wajib validasi parameter `state` saat callback OAuth untuk menutup celah Login CSRF, lalu segera hapus `code` dan `state` dari URL bar memakai `history.replaceState`.
- Jangan pernah menyimpan access token maupun refresh token di `localStorage` atau `sessionStorage`; pilih **BFF (`HttpOnly` cookie penuh)** atau **in-memory access token + refresh cookie**.
- Koordinasikan pembaruan token `401` lewat **Single-Flight Refresh Queue** dan penghitung `sessionEpoch` agar `N` request paralel hanya memicu 1 refresh, token yang sudah dirotasi dipakai ulang tanpa refresh ganda, dan respons terlambat pasca-logout tidak menghidupkan kembali sesi lama.
- Blokir origin asing serta URL protocol-relative (`//...`) melalui **`assertTrustedAuthUrl`** sebelum melampirkan header `Authorization` atau `credentials: 'include'`.
- Terapkan allowlist CORS eksplisit (`resolveCorsHeaders`) dengan `Access-Control-Allow-Credentials: true` dan `Vary: Origin` tanpa wildcard `*`, serta selalu ingat bahwa CORS adalah kebijakan browser—bukan autentikasi atau rate limit API.
- Batasi retry `401` maksimal satu kali agar kegagalan sesi tidak memicu loop jaringan tak terbatas.
- Pastikan logout selalu menaikkan `sessionEpoch`, mengosongkan token memori, menjalankan `queryClient.clear()` (`BR-01`), dan mengirim revokasi backend secara *best-effort* sesuai prinsip keamanan data UU PDP.

---

## Referensi resmi

- [MDN Web Docs · Cross-Origin Resource Sharing (CORS)](https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS)
- [OAuth 2.0 for Browser-Based Applications (IETF)](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-browser-based-apps)
- [RFC 7636 · Proof Key for Code Exchange (PKCE)](https://datatracker.ietf.org/doc/html/rfc7636)
- [Keycloak Documentation · Securing Applications](https://www.keycloak.org/documentation)
- [OWASP Cheat Sheet · JSON Web Token for JavaScript](https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_JavaScript_Cheat_Sheet.html)
- [OWASP Cheat Sheet · Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- [MSW Documentation · Intercepting Requests](https://mswjs.io/docs/)
- [Vitest Documentation · Guide](https://vitest.dev/guide/)

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M3):

- [ ] Alur login OIDC PKCE (`S256`) dengan validasi `state` + Single-Flight refresh queue dan `sessionEpoch` mencegah bentrokan refresh paralel pada request dashboard.
- [ ] Guard `assertTrustedAuthUrl` terpasang pada seluruh klien fetch terautentikasi dan kebijakan CORS server memakai allowlist origin eksplisit (`Vary: Origin`, tanpa wildcard `*`).
- [ ] Logout menghapus sesi memori/cookie dan membersihkan seluruh cache TanStack Query maupun state tenant (`BR-01`).

---

← [12 · Performa rendering & pengalaman pengguna](../../bagian-2-state-data-dan-ui/12-performa-rendering-dan-pengalaman-pengguna/README.md) · [Bagian III](../README.md) · [Silabus](../../../SILABUS.md) · [14 · Otorisasi, XSS/CSRF hardening & UU PDP](../14-otorisasi-xss-csrf-hardening-dan-uu-pdp/README.md) →
