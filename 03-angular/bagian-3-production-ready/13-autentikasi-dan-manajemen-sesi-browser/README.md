<!-- kerangka:stub -->
# Modul 13 · Autentikasi & manajemen sesi browser

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian III:** Production-ready · **Estimasi:** ±5 jam · **Status:** Belum ditulis (Fase 4)

Halaman ini masih kerangka. Isi lengkapnya ditulis pada Fase 4 mengikuti [template modul](../../../_template/README-modul.md) dan [panduan penulisan](../../../PANDUAN-PENULISAN.md).

## Cakupan yang direncanakan

- Integrasi OIDC PKCE / BFF Keycloak di Angular dengan route guard (CanActivateFn / CanMatchFn)
- Auth HttpInterceptorFn dengan antrean single-flight token refresh dan pembersihan sesi on-401
- Menyinkronkan status auth lintas tab (BroadcastChannel / storage event) untuk FinCore
- Legacy Bridge: class-based AuthInterceptor dengan BehaviorSubject klasik

---

← [12 · Performa rendering & pengalaman pengguna](../../bagian-2-state-data-dan-ui/12-performa-rendering-dan-pengalaman-pengguna/README.md) · [Bagian III](../README.md) · [Silabus](../../../SILABUS.md) · [14 · Otorisasi, XSS/CSRF hardening & UU PDP](../14-otorisasi-xss-csrf-hardening-dan-uu-pdp/README.md) →
