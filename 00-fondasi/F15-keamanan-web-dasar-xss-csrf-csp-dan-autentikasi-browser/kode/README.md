# Kode · Modul F15 · Keamanan Web Dasar: XSS, CSRF, CSP & Autentikasi Browser

Project contoh untuk [materi modul ini](../README.md) menggunakan **TypeScript 7.0** dan **Node.js 26 LTS** (Web Crypto API + `node:crypto`) guna mempraktikkan pertahanan XSS (`escapeHtml` + allowlist URL), verifikasi CSRF (`Origin` / `Sec-Fetch-Site` + `timingSafeEqual`), header `Content-Security-Policy` + Trusted Types + `SameSite` cookie, serta alur **OAuth 2.0 Authorization Code + PKCE (`S256`)** dan evaluasi BFF.

## Prasyarat

| Kebutuhan | Versi | Cek dengan |
|---|---|---|
| Node.js | 26.x LTS | `node --version` |
| pnpm | 10.x | `pnpm --version` |
| TypeScript | 7.0.2 (lokal `devDependencies`) | `pnpm exec tsc --version` |

## Menjalankan

```powershell
pnpm install
pnpm start
```

## Menguji

```powershell
pnpm run typecheck
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (6/6 pemeriksaan Modul F15).
```

## Struktur

```text
kode/
├── package.json              # konfigurasi ESM & skrip Node 26 + TypeScript 7.0
├── pnpm-lock.yaml            # lockfile deterministik
├── tsconfig.json             # aturan strict TypeScript 7.0 + Node 26
├── src/
│   ├── csp-and-csrf.ts       # CSP nonce/Trusted Types, Set-Cookie aman & verifikasi CSRF
│   ├── demo.ts               # skrip demonstrasi CLI
│   ├── pkce-oauth.ts         # generator/verifier PKCE S256 nyata & evaluasi storage BFF
│   └── xss-defense.ts        # HTML escaping, allowlist protokol URL & audit sink DOM
├── test/
│   └── web-security.test.ts  # unit & crypto test node:test
└── uji.ps1                   # verifikasi typecheck, test & kelengkapan Modul F15
```

## Versi dependency

- `typescript`: `7.0.2`
- `@types/node`: `26.6.12`
