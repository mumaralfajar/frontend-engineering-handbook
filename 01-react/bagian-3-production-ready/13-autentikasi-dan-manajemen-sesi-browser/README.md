<!-- kerangka:stub -->
# Modul 13 · Autentikasi & manajemen sesi browser

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian III:** Production-ready · **Estimasi:** ±5 jam · **Status:** Belum ditulis (Fase 4)

Halaman ini masih kerangka. Isi lengkapnya ditulis pada Fase 4 mengikuti [template modul](../../../_template/README-modul.md) dan [panduan penulisan](../../../PANDUAN-PENULISAN.md).

## Cakupan yang direncanakan

- OAuth 2.0 Authorization Code + PKCE melawan Keycloak (infra/ opsional) & trade-off token di SPA
- Pola BFF (HttpOnly cookie session) vs In-Memory Access Token + Refresh Cookie
- Menangani silent refresh queue (Single-Flight) agar 5 API paralel tidak memicu 5 refresh token tabrakan
- Legacy Bridge: bahaya menyimpan JWT di localStorage dan migrasi dari implicit flow lama

---

← [12 · Performa rendering & pengalaman pengguna](../../bagian-2-state-data-dan-ui/12-performa-rendering-dan-pengalaman-pengguna/README.md) · [Bagian III](../README.md) · [Silabus](../../../SILABUS.md) · [14 · Otorisasi, XSS/CSRF hardening & UU PDP](../14-otorisasi-xss-csrf-hardening-dan-uu-pdp/README.md) →
