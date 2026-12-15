# Modul 13 · Autentikasi & manajemen sesi browser

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian III:** Production-ready · **Level:** Menengah · **Estimasi:** ±5 jam
>
> **Prasyarat:** [Modul 12 · Performa rendering & pengalaman pengguna](../../bagian-2-state-data-dan-ui/12-performa-rendering-dan-pengalaman-pengguna/README.md), [PKCE](../../../05-lampiran/glosarium.md#pkce), [BFF](../../../05-lampiran/glosarium.md#bff), Node.js `>= 26`, dan pnpm `>= 10`

Mengamankan sesi operator di konsol SaaS **AntreRapi** (`PT Antre Rapi Nusantara`) menuntut kehati-hatian ekstra di browser. Menyimpan JWT mentah di `localStorage` membuat token dapat dicuri oleh satu celah [XSS](../../../05-lampiran/glosarium.md#xss). Di sisi lain, saat access token kedaluwarsa dan 5 widget memanggil API bersamaan, aplikasi yang tidak memakai antrean refresh tunggal akan mengirim 5 kali permintaan refresh token sekaligus yang berujung membatalkan sesi pengguna.

Modul ini membahas alur **OAuth 2.0 Authorization Code + PKCE (`S256`)** melawan realm contoh Keycloak lokal ([antrerapi-realm.json](../../../infra/keycloak/realms/antrerapi-realm.json)), perbandingan **BFF (HttpOnly cookie)** vs **In-Memory Access Token + Refresh Cookie**, pola [Single-Flight Refresh](../../../05-lampiran/glosarium.md#single-flight-refresh) agar 5 request `401` paralel hanya memicu 1 refresh token, serta pembersihan total saat logout (`BR-01`).

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Mengimplementasikan pembangkit `code_verifier`, `code_challenge` (`SHA-256` base64url), dan URL otorisasi **OAuth 2.0 + PKCE (`S256`)** menggunakan Web Crypto API standar browser.
2. Membandingkan pola **BFF (HttpOnly cookie penuh)** vs **In-Memory Access Token + Refresh Cookie** tanpa pernah menyentuh `localStorage` maupun `sessionStorage`.
3. Membangun **Single-Flight Silent Refresh Queue** sehingga banyak request paralel yang mendapat `401 Unauthorized` bergabung pada satu Promise refresh yang sama sebelum melakukan retry.
4. Membersihkan token memori serta seluruh cache TanStack Query (`queryClient.clear()`) saat logout atau perpindahan tenant (`BR-01`), sekaligus mengenali bahaya codebase legacy.

---

## Konsep

```mermaid
sequenceDiagram
    participant UI as "5 Request Paralel UI"
    participant Client as "createAuthFetchClient"
    participant Auth as "Auth Server / BFF (/token/refresh)"
    participant API as "AntreRapi API"

    UI->>Client: 5x authorizedFetch() serentak
    Client->>API: 5x GET dengan Bearer expired-token
    API-->>Client: 5x HTTP 401 Unauthorized
    Client->>Auth: TEPAT 1x POST /v1/token/refresh (Single-Flight lock)
    Auth-->>Client: fresh-token-v1
    Client->>API: 5x retry GET dengan Bearer fresh-token-v1
    API-->>UI: 5x HTTP 200 OK
```

### Masalah yang diselesaikan

Ada dua celah umum pada aplikasi SPA React yang terhubung ke Identity Provider seperti Keycloak. Pertama, penggunaan `localStorage` atau Implicit Flow (`response_type=token`) mengekspos token berumur panjang di URL fragment maupun penyimpanan yang dapat dibaca JavaScript. Kedua, rotasi refresh token di server OAuth modern langsung mencabut refresh token apabila dua request paralel mencoba menukar refresh token yang sama pada waktu bersamaan.

### 1. OAuth 2.0 Authorization Code + PKCE (`S256`)

Pada public client SPA (`publicClient: true`), browser tidak boleh menyimpan `client_secret`. Sebagai gantinya, klien membangkitkan string acak rahasia (`code_verifier`), menghitung hash `SHA-256` base64url-nya (`code_challenge`), lalu mengirim hanya `code_challenge` dan `code_challenge_method=S256` saat redirect ke Keycloak. Saat menukar `code` menjadi token, klien membuktikan kepemilikan dengan mengirim `code_verifier` asli.

### 2. BFF (`HttpOnly` Cookie) vs In-Memory Access Token

- **Backend-for-Frontend (BFF):** Seluruh token tetap berada di server BFF; browser hanya menerima cookie sesi `HttpOnly`, `Secure`, `SameSite=Lax` yang tidak dapat dibaca JavaScript.
- **In-Memory Access Token + Refresh Cookie:** Access token berumur pendek disimpan hanya di closure memori JavaScript (hilang otomatis saat tab ditutup dan tidak terbaca dari `localStorage`), sementara refresh token disimpan di cookie `HttpOnly` yang hanya dikirim ke endpoint `/token/refresh`.

### 3. Single-Flight Refresh Queue & Pembersihan Logout

Dengan menyimpan satu referensi `inFlightRefresh: Promise<string> | null` di closure client HTTP, request pertama yang menerima `401` membuat Promise refresh, sedangkan 4 request paralel lainnya menunggu Promise yang persis sama. Saat pengguna menekan **Logout**, klien wajib mengosongkan token di memori, memanggil endpoint logout server, dan menjalankan `queryClient.clear()` agar data tenant sebelumnya (`BR-01`) ikut terhapus.

### Legacy Bridge Note

Codebase React lama (2017–2021) sering memakai Implicit Flow atau menyimpan JWT langsung di `localStorage`:

```typescript
// Pseudo-code, tidak untuk dijalankan
localStorage.setItem('jwt', response.accessToken); // Rentan dicuri via XSS!
```

Membaca pola ini di proyek legacy berarti tim perlu memindahkannya bertahap ke Authorization Code + PKCE dan menyimpan sesi di BFF `HttpOnly` cookie atau closure memori.

---

## Praktik

Proyek pendamping di [`kode/`](kode/README.md) (`antrerapi-m13-auth-session`) mempraktikkan pembangkit PKCE `S256` dan Single-Flight refresh yang diuji dengan MSW 3. Untuk eksperimen opsional melawan Keycloak lokal (`infra/docker-compose.yml` profil `auth`), impor realm contoh [`antrerapi-realm.json`](../../../infra/keycloak/realms/antrerapi-realm.json) dengan akun demo lokal `owner@salon-melati.test` / `local-dev-owner-only` (hanya untuk pengembangan lokal).

### Langkah 1 · Generator PKCE `S256` dengan Web Crypto API

```typescript
// File: src/auth/pkce.ts
// ...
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
```

### Langkah 2 · In-Memory Token Store & Single-Flight Refresh

```typescript
// File: src/auth/session-client.ts
// ...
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
```

### Menjalankan dan menguji proyek pendamping

```powershell
cd 01-react/bagian-3-production-ready/13-autentikasi-dan-manajemen-sesi-browser/kode
pnpm install --frozen-lockfile
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (7/7 pemeriksaan Modul 13 React).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jangan pernah menyimpan access token atau refresh token di `localStorage`, `sessionStorage`, atau cookie non-`HttpOnly`. Selalu bersihkan token memori dan cache TanStack Query (`queryClient.clear()`) saat sesi berakhir atau tenant berganti (`BR-01`).

- **Gunakan `credentials: 'include'` secara terarah:** Sertakan hanya pada endpoint auth/BFF yang tepercaya agar cookie sesi tidak bocor ke domain pihak ketiga.
- **Batasi retry `401` maksimal 1 kali:** Setelah `runSingleFlightRefresh()` menghasilkan token baru, ulangi request hanya sekali agar server tidak masuk loop tak terbatas ketika sesi memang ditolak.
- **Validasi parameter `state` saat callback:** Tolak callback OAuth apabila `state` tidak cocok dengan nilai acak yang disimpan sebelum redirect login.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Memanggil `POST /token/refresh` langsung di setiap interceptor `401` tanpa Single-Flight lock memicu refresh token reuse detection di Keycloak sehingga seluruh sesi pengguna langsung dicabut.

### 1. Menyimpan JWT di `localStorage`

```typescript
// Pseudo-code, tidak untuk dijalankan
const token = localStorage.getItem('access_token');
```

**Akibatnya:** Setiap script pihak ketiga atau celah XSS dapat membaca dan mengekstrak token keluar browser. **Perbaikannya:**

```typescript
// Kode benar: simpan access token hanya di closure memori dan pakai BFF HttpOnly cookie
const tokenStore = createInMemoryTokenStore();
```

### 2. Melakukan refresh token paralel tanpa antrean Single-Flight

```typescript
// Pseudo-code, tidak untuk dijalankan
if (res.status === 401) {
  const fresh = await fetch('/token/refresh', { method: 'POST' }); // 5 request = 5x refresh!
}
```

**Akibatnya:** Empat permintaan berikutnya memakai refresh token yang sudah dirotasi dan seluruhnya gagal `401`. **Perbaikannya:**

```typescript
// Kode benar: seluruh pemanggil paralel menunggu Promise inFlightRefresh yang sama
const refreshedToken = await runSingleFlightRefresh();
```

---

## Di dunia nyata

Konsol SaaS B2B seperti AntreRapi membuka banyak widget paralel saat dashboard dimuat (daftar antrean, jadwal staf, ringkasan omzet). Menggabungkan PKCE `S256`, penyimpanan token di memori, Single-Flight refresh, serta pembersihan total saat logout menjaga kestabilan sesi sekaligus menutup jalur kebocoran token klasik.

---

## Latihan

Seluruh latihan berada di folder `solusi/latihan-1` sampai `solusi/latihan-4`:

1. **[Dasar]** Buat fungsi `deriveS256Challenge` ber-format base64url RFC 7636 dan `verifyOAuthState` ([solusi/latihan-1/](solusi/latihan-1/README.md)).
   - *Kriteria selesai:* Verifier RFC 7636 menghasilkan challenge sepanjang 43 karakter dan mismatch `state` mengembalikan `false`.
2. **[Menengah]** Implementasikan `createSingleFlightRefresher` generik agar 5 panggilan paralel hanya menjalankan `refreshFn` 1 kali ([solusi/latihan-2/](solusi/latihan-2/README.md)).
   - *Kriteria selesai:* `calls === 1` saat batch pertama 5 panggilan paralel, dan `calls === 2` pada pemanggilan berikutnya setelah selesai.
3. **[Menengah]** Bangun `createTokenVault` in-memory dengan clock-skew buffer 30 detik yang tidak menyentuh `localStorage` ([solusi/latihan-3/](solusi/latihan-3/README.md)).
   - *Kriteria selesai:* Token dianggap kedaluwarsa 30 detik sebelum `expiresAtMs` dan `localStorage.length === 0`.
4. **[Tantangan]** Bangun komponen `SessionGate` yang otomatis me-retry request `401` lewat MSW 3 dan menampilkan alert login ulang bila refresh gagal ([solusi/latihan-4/](solusi/latihan-4/README.md)).
   - *Kriteria selesai:* Request awal `401` pulih otomatis menampilkan nama pengguna, lalu menampilkan `role="alert"` saat refresh `401`.

---

## Ringkasan

- Gunakan **OAuth 2.0 Authorization Code + PKCE (`S256`)** untuk public client SPA tanpa menyimpan `client_secret` di browser.
- Hindari `localStorage` dan `sessionStorage` untuk token; pilih **BFF (`HttpOnly` cookie)** atau **in-memory token store**.
- Lindungi rotasi refresh token dengan **Single-Flight Refresh Queue** agar `N` request `401` paralel hanya mengirim 1 permintaan refresh.
- Bersihkan token memori dan cache TanStack Query (`queryClient.clear()`) saat logout maupun saat perpindahan tenant (`BR-01`).

---

## Referensi resmi

- [OAuth 2.0 for Browser-Based Applications (IETF)](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-browser-based-apps)
- [RFC 7636 · Proof Key for Code Exchange (PKCE)](https://datatracker.ietf.org/doc/html/rfc7636)
- [Keycloak Documentation · Securing Applications](https://www.keycloak.org/documentation)
- [OWASP Cheat Sheet · JSON Web Token for JavaScript](https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_JavaScript_Cheat_Sheet.html)

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M3):

- [ ] Alur login OIDC PKCE + Single-Flight refresh queue mencegah bentrokan refresh paralel pada request dashboard.
- [ ] Logout menghapus sesi memori/cookie dan membersihkan seluruh cache TanStack Query maupun state tenant (`BR-01`).

---

← [12 · Performa rendering & pengalaman pengguna](../../bagian-2-state-data-dan-ui/12-performa-rendering-dan-pengalaman-pengguna/README.md) · [Bagian III](../README.md) · [Silabus](../../../SILABUS.md) · [14 · Otorisasi, XSS/CSRF hardening & UU PDP](../14-otorisasi-xss-csrf-hardening-dan-uu-pdp/README.md) →
