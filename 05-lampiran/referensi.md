# Daftar Referensi Resmi

> **Status:** Selesai · Kumpulan dokumentasi resmi, spesifikasi standar web, dan acuan regulasi Indonesia yang dirujuk di seluruh **Frontend Engineering Handbook**.

---

## 1. Standar Web, Aksesibilitas & Keamanan

- **HTML, DOM & Web Streams:** [WHATWG Living Standards](https://spec.whatwg.org/) · [MDN Web Docs](https://developer.mozilla.org/)
- **Aksesibilitas (WCAG 2.2 AA & WAI-ARIA):** [W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/) · [WAI-ARIA Authoring Practices Guide (APG)](https://www.w3.org/WAI/ARIA/apg/)
- **Core Web Vitals (LCP, INP, CLS):** [web.dev Web Vitals](https://web.dev/articles/vitals)
- **Format Error HTTP Terstandar:** [IETF RFC 9457 · Problem Details for HTTP APIs](https://www.rfc-editor.org/rfc/rfc9457)
- **Keamanan Aplikasi Web:** [OWASP Cheat Sheet Series](https://cheatsheetseries.owasp.org/) (XSS Prevention, CSRF Prevention, CSP)
- **Observability:** [OpenTelemetry Web Documentation](https://opentelemetry.io/docs/languages/js/getting-started/browser/)

---

## 2. Dokumentasi Resmi Framework & Ecosystem

- **React 19:** [react.dev](https://react.dev/) (Hooks, Concurrent UI, Form Actions, React Compiler)
- **Vite 8:** [vite.dev](https://vite.dev/) (Rolldown, Oxc, HMR, Environment Variables)
- **Next.js 16 (App Router):** [nextjs.org/docs](https://nextjs.org/docs) (RSC, Cache Components, Server Actions, `proxy.ts`, Standalone Output)
- **Angular 22:** [angular.dev](https://angular.dev/) (Signals, Zoneless, Signal Forms, `httpResource`, `provideAppInitializer`, `@angular/service-worker`, Migrations)
- **Angular Material & CDK:** [material.angular.io](https://material.angular.io/) (A11y, Overlay, ComponentHarness)
- **TypeScript:** [typescriptlang.org/docs](https://www.typescriptlang.org/docs/)
- **State & Data Libraries:**
  - [TanStack Query](https://tanstack.com/query/latest)
  - [Zustand](https://zustand.docs.pmnd.rs/)
  - [NgRx SignalStore](https://ngrx.io/guide/signals)
  - [RxJS](https://rxjs.dev/)
  - [React Hook Form](https://react-hook-form.com/) · [Zod](https://zod.dev/)
- **Testing & Monorepo:**
  - [Vitest](https://vitest.dev/) · [Testing Library](https://testing-library.com/) · [Mock Service Worker (MSW)](https://mswjs.io/)
  - [Playwright](https://playwright.dev/) · [axe-core](https://github.com/dequelabs/axe-core)
  - [Turborepo](https://turbo.build/repo/docs) · [Nx](https://nx.dev/) · [pnpm](https://pnpm.io/)

---

## 3. Regulasi & Standar Domain Indonesia

- **Perlindungan Data Pribadi:** Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP) — acuan redaksi/masking NIK 16 digit dan PII (`BR-04`).
- **Standar Pembayaran & Open API Perbankan:** Bank Indonesia — Standar Nasional Open API Pembayaran (SNAP BI) & QRIS (`QR Code Indonesian Standard`).
- **Mata Uang & Zona Waktu:** ISO 4217 `IDR` (integer rupiah tanpa pecahan desimal pada domain transaksi `BR-02`) serta zona waktu IANA Indonesia: `Asia/Jakarta` (WIB), `Asia/Makassar` (WITA), dan `Asia/Jayapura` (WIT).

---

← [Lampiran](README.md) · [Silabus](../SILABUS.md)
