<!-- kerangka:generated -->
# Silabus

> Dibuat otomatis oleh `scripts/generate-kerangka.mjs` dari `scripts/silabus-data.mjs`. Jangan edit file ini secara manual: ubah datanya, lalu jalankan `node scripts/generate-kerangka.mjs`.

## Progres

| Bagian | Unit | Selesai | Draft | Belum ditulis |
|---|---|---|---|---|
| 00 · Fondasi bersama | 16 | 0 | 0 | 16 |
| 01 · Track React | 31 | 0 | 1 | 30 |
| 02 · Track Next.js | 31 | 0 | 1 | 30 |
| 03 · Track Angular | 31 | 0 | 1 | 30 |
| 04 · Perbandingan | 9 | 0 | 0 | 9 |
| 05 · Lampiran | 7 | 0 | 1 | 6 |
| **Total** | 125 | 0 | 4 | 121 |

## Estimasi waktu belajar (jam)

| | React | Next.js | Angular |
|---|---|---|---|
| 00 · Fondasi bersama (sekali untuk semua track) | 65 | 65 | 65 |
| Bagian I · Fondasi framework | 30 | 30 | 30 |
| Bagian II · State, data & UI | 24 | 24 | 24 |
| Bagian III · Production-ready | 24 | 24 | 24 |
| Bagian IV · Arsitektur skala besar | 19 | 19 | 19 |
| Bagian V · DevOps & operasi | 13 | 13 | 13 |
| Bagian VI · Integrasi & topik khusus | 27 | 27 | 27 |
| Capstone (M1–M5) | 60 | 60 | 60 |
| **Total satu track (termasuk fondasi)** | **262** | **262** | **262** |

Estimasi ini untuk membaca, mengetik ulang contoh, dan mengerjakan latihan. Modul perbandingan menambah ±33 jam.

---

## 00 · Fondasi bersama · Fase 1

- **[F01 · Cara kerja browser, HTTP & web platform](00-fondasi/F01-cara-kerja-browser-http-dan-web-platform/README.md)** · 4 jam · Belum ditulis
  - Arsitektur proses browser (Browser, Renderer, Network, GPU) · HTTP/1.1, HTTP/2, HTTP/3, status code, header, dan caching browser · Same-Origin Policy, CORS preflight, serta Cookies vs Web Storage · Critical Rendering Path: DOM, CSSOM, Render Tree, Layout, Paint, dan Composite
- **[F02 · HTML semantik & aksesibilitas dasar](00-fondasi/F02-html-semantik-dan-aksesibilitas-dasar/README.md)** · 4 jam · Belum ditulis
  - Landmark HTML5 (main, nav, header, footer, article, section) dan struktur heading · Elemen interaktif native (button vs a vs div) dan keyboard navigation (Tab, Enter, Escape) · Form semantik (label, fieldset, autocomplete, aria-invalid, aria-describedby) · Pengantar WCAG 2.2 AA, alt text bermakna, dan ARIA live region untuk status dinamis
- **[F03 · CSS modern: Box Model, Flexbox & Grid](00-fondasi/F03-css-modern-box-model-flexbox-dan-grid/README.md)** · 5 jam · Belum ditulis
  - Box model (border-box), margin collapse, dan satuan responsif (rem, %, dvh, clamp) · Positioning, Stacking Context, dan jebakan z-index · Flexbox untuk layout satu dimensi dan alignment presisi · CSS Grid dua dimensi (repeat, minmax, subgrid) untuk layout halaman tanpa framework CSS
- **[F04 · CSS arsitektur: Custom Properties, @layer & Container Query](00-fondasi/F04-css-arsitektur-custom-properties-layer-dan-container-query/README.md)** · 4 jam · Belum ditulis
  - Specificity, inheritance, dan Cascade Layers (@layer) untuk mencegah perang !important · CSS Custom Properties untuk design tokens (warna, spacing, dark/light theme) · Container Queries (@container) dan selector :has() untuk komponen adaptif · Animasi aman 60fps berbasis transform dan opacity pada GPU compositor layer
- **[F05 · Terminal, Git & GitHub workflow](00-fondasi/F05-terminal-git-dan-github-workflow/README.md)** · 3 jam · Belum ditulis
  - Navigasi PowerShell dan bash, path relatif vs absolut, environment variable · Git staging, commit, branch, merge vs rebase, dan menyelesaikan conflict · Pull request, code review, dan Conventional Commits · .gitignore, .gitattributes (LF vs CRLF di Windows) untuk project frontend
- **[F06 · JavaScript 1: variabel, fungsi, closure & scope](00-fondasi/F06-javascript-1-variabel-fungsi-closure-dan-scope/README.md)** · 4 jam · Belum ditulis
  - const vs let (kenapa menghindari var), TDZ, dan primitive vs reference · Function declaration, expression, arrow function, dan perilaku lexical this · Lexical scope, execution context, closure, dan akar masalah stale closure · ES Modules (import/export, named vs default, circular dependency)
- **[F07 · JavaScript 2: object, array, immutability & prototipe](00-fondasi/F07-javascript-2-object-array-immutability-dan-prototipe/README.md)** · 4 jam · Belum ditulis
  - Transformasi array non-mutating (map, filter, reduce, toSorted) dan destructuring · Map, Set, WeakMap, serta Object.groupBy untuk agregasi data UI · Immutability, structural sharing, shallow vs deep copy, dan referential equality (Object.is) · Prototype chain, class modern, serta jebakan floating-point uang dan Intl formatting Indonesia
- **[F08 · JavaScript 3: Event Loop, Promise, async/await & fetch](00-fondasi/F08-javascript-3-event-loop-promise-async-await-dan-fetch/README.md)** · 5 jam · Belum ditulis
  - Call Stack, Web APIs, Microtask Queue, Macrotask Queue, dan Render Frame · Promise combinators (all, allSettled, race, any) dan pola async/await bersih · Fetch API, penanganan HTTP error (karena fetch tidak reject pada 4xx/5xx), retry dasar · AbortController untuk membatalkan request lama dan mencegah race condition di UI
- **[F09 · DOM API, Event Delegation, Storage & Web Workers](00-fondasi/F09-dom-api-event-delegation-storage-dan-web-workers/README.md)** · 4 jam · Belum ditulis
  - DOM selection, fragment update minimal, dan pencegahan layout thrashing · Event bubbling, capturing, dan event delegation untuk daftar dinamis · IntersectionObserver, ResizeObserver, dan MutationObserver · Storage browser (localStorage, sessionStorage, IndexedDB dasar) serta Web Worker untuk tugas CPU berat
- **[F10 · TypeScript 1: tipe dasar, union, narrowing & strict tsconfig](00-fondasi/F10-typescript-1-tipe-dasar-union-narrowing-dan-strict-tsconfig/README.md)** · 4 jam · Belum ditulis
  - Konfigurasi tsconfig strict (strict: true, noUncheckedIndexedAccess, exactOptionalPropertyTypes) · Tipe dasar, literal types, as const, dan satisfies operator · Union & intersection types, unknown vs any vs never · Type narrowing (typeof, in, instanceof, custom type predicates)
- **[F11 · TypeScript 2: generics, utility/mapped types & discriminated union](00-fondasi/F11-typescript-2-generics-utility-mapped-types-dan-discriminated-union/README.md)** · 5 jam · Belum ditulis
  - Generic function, interface, dan constraints (extends, keyof) · Discriminated union untuk memodelkan state mesin UI + exhaustiveness check (never) · Utility types (Pick, Omit, Partial, Required, Record, ReturnType, Awaited) · Mapped & conditional types dasar serta Branded Types untuk ID domain yang aman
- **[F12 · Tooling modern: Node.js, pnpm, bundler, Vite & linter](00-fondasi/F12-tooling-modern-nodejs-pnpm-bundler-vite-dan-linter/README.md)** · 4 jam · Belum ditulis
  - Runtime Node.js 26 LTS, npm scripts, dan pnpm lockfile (bebas phantom dependency) · Cara kerja dev server berbasis native ESM vs bundler production (Vite, Rollup/Rolldown, esbuild) · Tree-shaking, code splitting, environment variables saat build vs runtime · Code quality otomatis dengan Biome dan ESLint/Prettier + pre-commit checks
- **[F13 · Dasar testing web: Vitest & DOM testing](00-fondasi/F13-dasar-testing-web-vitest-dan-dom-testing/README.md)** · 4 jam · Belum ditulis
  - Filosofi Testing Trophy di frontend: unit, integration komponen, dan E2E · Menulis test dengan Vitest 5: describe/it/expect, spy, fake timers untuk waktu/debounce · Menguji manipulasi DOM dan interaksi event tanpa bergantung pada detail CSS internal · Menguji kode asinkron dan HTTP boundary dengan fetch mock yang bersih
- **[F14 · Kontrak API web: REST, RFC 9457, OpenAPI & CORS](00-fondasi/F14-kontrak-api-web-rest-rfc-9457-openapi-dan-cors/README.md)** · 4 jam · Belum ditulis
  - Konvensi REST (status code, idempotency key pada POST/checkout, pagination cursor vs offset) · Mem-parse format error standar Problem Details (RFC 9457) di client · Menghasilkan tipe TypeScript otomatis dari OpenAPI spec untuk frontend · Anti-Corruption Layer (mapper DTO API → model domain UI) dan timezone UTC → WIB/WITA/WIT
- **[F15 · Keamanan web dasar: XSS, CSRF, CSP & autentikasi browser](00-fondasi/F15-keamanan-web-dasar-xss-csrf-csp-dan-autentikasi-browser/README.md)** · 4 jam · Belum ditulis
  - Model ancaman XSS (Stored, Reflected, DOM XSS) dan bahaya innerHTML · CSRF dan perlindungan SameSite cookie + Origin/token checks · Content Security Policy (CSP) dan Trusted Types secara konseptual · OAuth 2.0 Authorization Code + PKCE dan trade-off penyimpanan token di browser vs BFF
- **[F16 · Peta arsitektur rendering & performa](00-fondasi/F16-peta-arsitektur-rendering-dan-performa/README.md)** · 3 jam · Belum ditulis
  - Spektrum rendering: CSR (Vite SPA), SSR, SSG, ISR, Streaming SSR, dan Partial Prerendering · Bagaimana Hydration dan Incremental Hydration bekerja di browser · Mengukur kualitas lewat Core Web Vitals (TTFB, LCP, INP, CLS) · Memetakan fondasi web ini ke tiga track: React 19, Next.js 16 App Router, dan Angular 22

---

## 01 · Track [React](01-react/README.md) (TypeScript 7 · Vite 8)

**Profil industri:** Startup SaaS, dashboard operasional, aplikasi web interaktif · **Capstone:** [SaaS Booking Console (AntreRapi)](01-react/capstone-saas-booking-console/README.md)

### Bagian I · [Fondasi framework](01-react/bagian-1-fondasi-framework/README.md) · Fase 2 · ±30 jam

- **[01 · Anatomi project & mental model rendering](01-react/bagian-1-fondasi-framework/01-anatomi-project-dan-mental-model-rendering/README.md)** · 4 jam · Belum ditulis
  - Struktur project Vite 8 + React 19.3 dengan TypeScript strict · JSX, React Element tree, Virtual DOM, dan Fiber reconciliation loop · Component tree CSR, StrictMode, dan aturan kemurnian fungsi render · Legacy Bridge: Class Component & ReactDOM.render lama vs createRoot modern
- **[02 · Komponen, komposisi & control flow](01-react/bagian-1-fondasi-framework/02-komponen-komposisi-dan-control-flow/README.md)** · 4 jam · Belum ditulis
  - Props, callback props, dan meneruskan ref sebagai prop biasa di React 19 (tanpa forwardRef) · Komposisi children, slot props, dan render props untuk komponen UI fleksibel · Conditional rendering (&& aman dari angka 0 vs ternary) dan list rendering + aturan key · Legacy Bridge: forwardRef dan defaultProps pada React 18 ke bawah
- **[03 · Reactivity, lifecycle & side effect](01-react/bagian-1-fondasi-framework/03-reactivity-lifecycle-dan-side-effect/README.md)** · 5 jam · Belum ditulis
  - useState, batching update, dan updater function saat state bergantung nilai sebelumnya · Membedakan render, commit phase, dan side effect: kapan TIDAK membutuhkan useEffect (derived state) · useEffect cleanup, useLayoutEffect untuk pengukuran DOM, useRef (termasuk ref cleanup function React 19), dan useSyncExternalStore · Legacy Bridge: componentDidMount/Update/Unmount vs hooks & effect dependencies
- **[04 · Dependency sharing & code reuse](01-react/bagian-1-fondasi-framework/04-dependency-sharing-dan-code-reuse/README.md)** · 4 jam · Belum ditulis
  - Ekstraksi logika berulang menjadi Custom Hooks yang teruji dan terpisah dari DOM · React Context API (React 19 <Context value={...}> langsung), pemisahan state vs dispatch untuk cegah re-render massal · Pola Compound Components dan Headless UI hooks untuk design system · Legacy Bridge: Context.Provider verbose dan Higher-Order Components (HOC) di kode lama
- **[05 · Routing & navigasi](01-react/bagian-1-fondasi-framework/05-routing-dan-navigasi/README.md)** · 4 jam · Belum ditulis
  - URL sebagai Single Source of Truth (filter, halaman, urutan di search params) · React Router v8 (import dari react-router & react-router/dom): nested routes, Outlet, loaders/actions, dan splitRouteModules · Route-based lazy loading dan pembanding cepat dengan TanStack Router type-safe · Legacy Bridge: migrasi paket react-router-dom v6 ke react-router v8
- **[06 · Forms & validasi kompleks](01-react/bagian-1-fondasi-framework/06-forms-dan-validasi-kompleks/README.md)** · 5 jam · Belum ditulis
  - Controlled vs Uncontrolled form, aksesibilitas error & focus management saat submit gagal · React 19 Form Actions (useActionState, useFormStatus, action prop pada <form>) · React Hook Form + Zod 4 untuk multi-step wizard, dynamic field arrays, dan cross-field validation · Legacy Bridge: Formik / Redux Form dan uncontrolled refs manual lama
- **[07 · Asynchronous UI & concurrent patterns](01-react/bagian-1-fondasi-framework/07-asynchronous-ui-dan-concurrent-patterns/README.md)** · 4 jam · Belum ditulis
  - React Concurrent rendering: useTransition, useDeferredValue, dan pembatalan fetch dengan AbortController · <Suspense> boundaries untuk data/code splitting dan React 19 use() API · Mencegah race condition saat user mengetik pencarian cepat atau berpindah tab · Legacy Bridge: flag boolean manual isCancelled pada useEffect lama

### Bagian II · [State, data & UI](01-react/bagian-2-state-data-dan-ui/README.md) · Fase 3 · ±24 jam

- **[08 · Client state & state machine](01-react/bagian-2-state-data-dan-ui/08-client-state-dan-state-machine/README.md)** · 5 jam · Belum ditulis
  - Taksonomi state: local UI state vs URL state vs shared client state vs server state · useReducer dengan Discriminated Union untuk transisi Finite State Machine bebas impossible state · Zustand 5 dengan selector atomik (useShallow), middleware persist, dan batas kapan tidak butuh global store · Legacy Bridge: membaca Redux klasik (action types, reducers, connect/useSelector)
- **[09 · Integrasi API, caching & anti-corruption layer](01-react/bagian-2-state-data-dan-ui/09-integrasi-api-caching-dan-anti-corruption-layer/README.md)** · 5 jam · Belum ditulis
  - TanStack Query 5: queryKey factory, staleTime vs gcTime, deduplikasi request, dan pagination · Mutations, invalidation terarah, optimistic update dengan rollback aman, dan MSW 3 mock handler · Menghasilkan tipe dari OpenAPI, parsing Problem Details (RFC 9457), dan lapisan Anti-Corruption Layer (ACL) · Legacy Bridge: fetch manual di useEffect + loading state tersebar di Redux thunks
- **[10 · Styling modern, design system & aksesibilitas](01-react/bagian-2-state-data-dan-ui/10-styling-modern-design-system-dan-aksesibilitas/README.md)** · 4 jam · Belum ditulis
  - Tailwind CSS 4.3 (@theme tokens, CSS-first config) dan pencegahan konflik class (tailwind-merge/cva) · Komponen headless Radix UI & pola kepemilikan komponen ala shadcn/ui · Aksesibilitas WCAG 2.2 AA nyata: modal focus trap, keyboard roving tabindex, dialog/menu ARIA, dan kontras · Legacy Bridge: CSS-in-JS runtime (styled-components/Emotion) dan kenapa berat di React modern
- **[11 · Real-time UI: SSE, WebSocket & backpressure](01-react/bagian-2-state-data-dan-ui/11-realtime-ui-sse-websocket-dan-backpressure/README.md)** · 5 jam · Belum ditulis
  - Memilih polling vs Server-Sent Events (SSE) vs WebSocket sesuai frekuensi pembaruan antrean · Mengonsumsi SSE dan Socket.IO/WebSocket di custom hook dengan reconnect backoff & sinkronisasi TanStack Query · Menahan lonjakan pesan UI (throttling/batching) dan optimistic update via React 19 useOptimistic · Legacy Bridge: timer setInterval kasar tanpa visibilitas tab (Page Visibility API)
- **[12 · Performa rendering & pengalaman pengguna](01-react/bagian-2-state-data-dan-ui/12-performa-rendering-dan-pengalaman-pengguna/README.md)** · 5 jam · Belum ditulis
  - Mengukur bottleneck via React DevTools Profiler: membedakan masalah re-render vs layout berat · Kapan memoization manual (useMemo/useCallback/memo) masih diperlukan vs peran React Compiler · List virtualization untuk ribuan baris, Web Worker untuk komputasi/export CSV, serta audit LCP/INP/CLS SPA · Legacy Bridge: PureComponent & shouldComponentUpdate di codebase lama

### Bagian III · [Production-ready](01-react/bagian-3-production-ready/README.md) · Fase 4 · ±24 jam

- **[13 · Autentikasi & manajemen sesi browser](01-react/bagian-3-production-ready/13-autentikasi-dan-manajemen-sesi-browser/README.md)** · 5 jam · Belum ditulis
  - OAuth 2.0 Authorization Code + PKCE melawan Keycloak (infra/ opsional) & trade-off token di SPA · Pola BFF (HttpOnly cookie session) vs In-Memory Access Token + Refresh Cookie · Menangani silent refresh queue (Single-Flight) agar 5 API paralel tidak memicu 5 refresh token tabrakan · Legacy Bridge: bahaya menyimpan JWT di localStorage dan migrasi dari implicit flow lama
- **[14 · Otorisasi, XSS/CSRF hardening & UU PDP](01-react/bagian-3-production-ready/14-otorisasi-xss-csrf-hardening-dan-uu-pdp/README.md)** · 5 jam · Belum ditulis
  - RBAC/ABAC di UI React (prinsip UX saja, bukan batas keamanan sebenarnya) + protected route & conditional menu · Mencegah XSS: bahaya dangerouslySetInnerHTML, sanitasi DOMPurify, dan konfigurasi CSP + Trusted Types · Proteksi CSRF saat berbicara ke BFF dan masking data pribadi (NIK/telepon/saldo) sesuai UU PDP · Legacy Bridge: me-render HTML user langsung tanpa sanitasi di komponen rich text lama
- **[15 · Testing piramida: unit, komponen & integrasi](01-react/bagian-3-production-ready/15-testing-piramida-unit-komponen-dan-integrasi/README.md)** · 5 jam · Belum ditulis
  - Vitest 5 + React Testing Library + user-event: query berbasis aksesibilitas (getByRole/getByLabelText) · Integrasi jaringan nyata di test menggunakan MSW 3 (server.use untuk skenario error 4xx/5xx) · Menguji custom hooks (renderHook), TanStack Query cache, serta pengecekan aksesibilitas vitest-axe · Legacy Bridge: migrasi Jest + Enzyme shallow rendering ke Vitest + Testing Library
- **[16 · End-to-end testing, visual regression & CI gates](01-react/bagian-3-production-ready/16-end-to-end-testing-visual-regression-dan-ci-gates/README.md)** · 5 jam · Belum ditulis
  - Playwright 1.66: Page Object Model, reusable auth storageState, dan web-first assertions bebas sleep · Network mocking deterministik di Playwright (route.fulfill / HAR) + visual snapshot regression · Accessibility E2E gate (@axe-core/playwright) dan bundle size budget di CI (size-limit) · Legacy Bridge: migrasi suite Cypress/Selenium lambat dan flaky ke Playwright paralel
- **[17 · Error handling, observability & monitoring web](01-react/bagian-3-production-ready/17-error-handling-observability-dan-monitoring-web/README.md)** · 4 jam · Belum ditulis
  - Error Boundaries (react-error-boundary) per widget agar satu error tidak memicu White Screen total · Global unhandledrejection capture & pelaporan ke Sentry dengan source maps aman (hidden dari user) · OpenTelemetry Browser: menyuntikkan header traceparent W3C ke API backend + merekam RUM Core Web Vitals · Legacy Bridge: class getDerivedStateFromError manual tanpa fallback recovery tombol retry

### Bagian IV · [Arsitektur skala besar](01-react/bagian-4-arsitektur-skala-besar/README.md) · Fase 5 · ±19 jam

- **[18 · Arsitektur folder, Feature-Sliced Design & boundaries](01-react/bagian-4-arsitektur-skala-besar/18-arsitektur-folder-feature-sliced-design-dan-boundaries/README.md)** · 5 jam · Belum ditulis
  - Mengapa struktur berdasarkan tipe file (/components, /hooks, /utils) runtuh di skala besar · Feature-Based Architecture vs Feature-Sliced Design (FSD: app/pages/widgets/features/entities/shared) · Disiplin Public API (index.ts), mencegah circular dependency & import melompati layer via ESLint/Biome · Legacy Bridge: refactor folder flat warisan CRA menjadi modular feature-sliced bertahap
- **[19 · Design patterns & clean architecture di frontend](01-react/bagian-4-arsitektur-skala-besar/19-design-patterns-dan-clean-architecture-di-frontend/README.md)** · 4 jam · Belum ditulis
  - Clean/Hexagonal ringan di frontend: domain model murni vs DTO API, kapan over-engineering vs tepat guna · Facade Pattern (membungkus query + store kompleks dalam hook domain), Adapter/ACL, Strategy, dan Command (undo/redo) · Menghindari over-abstraksi (wrapper class tanpa guna di atas React Hooks) · Legacy Bridge: membongkar God Component dan service class OOP kaku di codebase React lama
- **[20 · Monorepo, shared design system & tooling](01-react/bagian-4-arsitektur-skala-besar/20-monorepo-shared-design-system-dan-tooling/README.md)** · 5 jam · Belum ditulis
  - Monorepo modern dengan pnpm workspaces + Turborepo: caching build, lint, dan test antar-aplikasi · Membangun paket @antrerapi/ui (Tailwind 4 + Radix + tokens) dan @antrerapi/contracts (Zod/OpenAPI) · Dokumentasi & visual testing komponen design system dengan Storybook 8/9 dan versioning paket · Legacy Bridge: repository terpisah dengan copy-paste komponen antar-aplikasi atau Lerna lama
- **[21 · Micro-frontends & migrasi legacy (Strangler Fig)](01-react/bagian-4-arsitektur-skala-besar/21-micro-frontends-dan-migrasi-legacy-strangler-fig/README.md)** · 5 jam · Belum ditulis
  - Trade-off Micro-Frontends (MFE): kapan masalahnya sebenarnya adalah organisasi, bukan teknologi · Module Federation 2.0 di Vite/Rspack: host-remote contract, shared React singleton, dan fallback error remote · Web Components bridge dan strategi Strangler Fig (reverse proxy routing) untuk mengganti app lama bertahap · Legacy Bridge: iframe legacy dan Module Federation v1 Webpack 5 konfigurasi rapuh

### Bagian V · [DevOps & operasi](01-react/bagian-5-devops-dan-operasi/README.md) · Fase 6 · ±13 jam

- **[22 · Containerization, multi-stage Docker & runtime config](01-react/bagian-5-devops-dan-operasi/22-containerization-multistage-docker-dan-runtime-config/README.md)** · 4 jam · Belum ditulis
  - Multi-stage Dockerfile untuk React SPA: build dengan Node/pnpm → sajikan statis lewat Nginx non-root (port 8080) · Mengatasi masalah VITE_* yang terbakar saat build: pola runtime config window.__ENV__ / env.js saat container start · Security headers Nginx untuk SPA fallback (try_files $uri /index.html) & healthcheck · Legacy Bridge: satu image Nginx berat berisi seluruh node_modules atau image terpisah per environment dev/staging/prod
- **[23 · CI/CD, supply chain security & feature flags](01-react/bagian-5-devops-dan-operasi/23-cicd-supply-chain-security-dan-feature-flags/README.md)** · 4 jam · Belum ditulis
  - GitHub Actions workflow produksi: pnpm store cache, typecheck, Biome/ESLint, Vitest coverage, dan Playwright CI · Supply chain hygiene: pnpm --frozen-lockfile, pnpm audit, Dependabot, dan SBOM/lockfile review · Trunk-based deployment dengan feature flags standar OpenFeature (react-sdk) + gradual rollout & kill switch · Legacy Bridge: deploy FTP/manual dari laptop dan feature toggle hardcode berbasis environment variable
- **[24 · Hosting, CDN caching & PWA / offline-first](01-react/bagian-5-devops-dan-operasi/24-hosting-cdn-caching-dan-pwa-offline-first/README.md)** · 5 jam · Belum ditulis
  - Aturan emas CDN caching untuk SPA: Cache-Control: immutable max-age=1 tahun untuk hashed JS/CSS, no-cache untuk index.html · Opsi deployment: Nginx/Cloudflare/Vercel/Object Storage + CDN dan penanganan ChunkLoadError pasca-deploy · PWA & Offline-First AntreRapi dengan Workbox + antrean mutasi check-in di IndexedDB saat sinyal putus · Legacy Bridge: Service Worker kustom penuh bug yang men-cache index.html selamanya sehingga user terjebak versi lama

### Bagian VI · [Integrasi & topik khusus](01-react/bagian-6-integrasi-dan-topik-khusus/README.md) · Fase 7 · ±27 jam

- **[25 · Internationalization (i18n), format Indonesia & multi-timezone](01-react/bagian-6-integrasi-dan-topik-khusus/25-internationalization-format-indonesia-dan-multi-timezone/README.md)** · 4 jam · Belum ditulis
  - Lokalisasi UI (ID/EN) dengan react-intl / i18next dan lazy loading namespace kamus bahasa · Format uang IDR bebas floating-point, pemisah ribuan Indonesia, dan tanggal lintas WIB/WITA/WIT · Menghindari inkonsistensi locale server/browser dan mengatur i18n dengan RTL/pluralization yang benar · Legacy Bridge: penggabungan string manual ("Rp " + angka) atau kamus JSON raksasa termuat sekaligus
- **[26 · Integrasi AI/LLM di frontend (streaming, RAG UI & MCP)](01-react/bagian-6-integrasi-dan-topik-khusus/26-integrasi-ai-llm-di-frontend-streaming-rag-ui-dan-mcp/README.md)** · 5 jam · Belum ditulis
  - Membangun UI chat AI streaming real-time (fetch ReadableStream / SSE / Vercel AI SDK React) · Optimistic messages, tombol Stop (AbortController), auto-scroll pintar, dan rendering sitasi sumber RAG · Me-render output terstruktur (tool call preview untuk cek/buat jadwal AntreRapi) serta sanitasi XSS atas Markdown LLM · Legacy Bridge: pola request-response loading spinner 15 detik menunggu respons AI penuh tanpa streaming
- **[27 · React 19 Compiler & fine-grained optimization](01-react/bagian-6-integrasi-dan-topik-khusus/27-react-19-compiler-dan-fine-grained-optimization/README.md)** · 5 jam · Belum ditulis
  - Cara kerja build-time auto-memoization di React Compiler dan Rules of React sebagai prasyaratnya · Mengaudit komponen mana yang berhasil di-compile vs dilewati karena side effect mutasi terselubung · Menghapus boilerplate useMemo/useCallback usang sambil mengenali kasus identitas referensi khusus · Legacy Bridge: optimasi manual useMemo di mana-mana sebelum React Compiler hadir
- **[28 · Canvas, data visualization & rich interactive editor](01-react/bagian-6-integrasi-dan-topik-khusus/28-canvas-data-visualization-dan-rich-interactive-editor/README.md)** · 5 jam · Belum ditulis
  - Integrasi library non-React (HTML5 Canvas / chart / kalender scheduler interaktif) lewat useRef & ref cleanup · Menjaga 60fps saat drag-and-drop slot jadwal AntreRapi tanpa memicu re-render seluruh React tree · Komponen rich text / calendar dengan kontrol aksesibilitas keyboard yang baik · Legacy Bridge: manipulasi DOM jQuery/wrapper class komponen dengan componentDidUpdate
- **[29 · Migrasi codebase React legacy (CRA/Webpack → Vite 8 & React 19)](01-react/bagian-6-integrasi-dan-topik-khusus/29-migrasi-codebase-react-legacy-ke-vite-dan-react-19/README.md)** · 4 jam · Belum ditulis
  - Rencana bertahap keluar dari Create React App / Webpack lambat menuju Vite 8 tanpa menghentikan rilis · Codemod otomatis & audit breaking changes React 17/18 → React 19 (forwardRef, PropTypes, string refs) · Mengganti Redux/Axios/Enzyme lawas secara inkremental per fitur · Legacy Bridge: kompatibilitas sementara polyfill global dan commonjs-plugin saat transisi
- **[30 · Headless UI architecture & publishing design system](01-react/bagian-6-integrasi-dan-topik-khusus/30-headless-ui-architecture-dan-publishing-design-system/README.md)** · 4 jam · Belum ditulis
  - Merancang API komponen headless yang fleksibel: controlled vs uncontrolled state (useControllableState) · Polimorfisme asChild / Slot pattern, state attributes (data-state), dan keyboard ARIA lengkap · Mengemas & mempublikasikan paket design system ESM/TS siap tree-shaking (tsdown/Vite library mode) · Legacy Bridge: design system kaku berbasis props boolean bertumpuk dan as-prop rentan type error

### Capstone · [SaaS Booking Console (AntreRapi)](01-react/capstone-saas-booking-console/README.md) · Draft

| Milestone | Dikerjakan setelah | Fase | Estimasi | Isi |
|---|---|---|---|---|
| M1 | Bagian I | 2 | 10 jam | Fondasi UI, routing, komponen & alur form tervalidasi (mock lokal) |
| M2 | Bagian II | 3 | 12 jam | State management, API sync/caching, design system WCAG AA & real-time stream |
| M3 | Bagian III | 4 | 14 jam | Auth OIDC/BFF (Keycloak), keamanan XSS/CSRF/UU PDP, suite Vitest/Playwright & OTel |
| M4 | Bagian IV–V | 6 | 12 jam | Arsitektur monorepo/FSD, Docker non-root + runtime config, CI budgets & PWA offline |
| M5 | Bagian VI | 7 | 12 jam | i18n WIB/WIT & IDR, asisten AI streaming, fitur khusus track & hardening final |

---

## 02 · Track [Next.js](02-nextjs/README.md) (TypeScript 7 · App Router)

**Profil industri:** Consumer e-commerce, media/editorial, SaaS publik SEO-critical & BFF · **Capstone:** [Consumer E-Commerce & Editorial (NusaMarket)](02-nextjs/capstone-nusamarket/README.md)

### Bagian I · [Fondasi framework](02-nextjs/bagian-1-fondasi-framework/README.md) · Fase 2 · ±30 jam

- **[01 · Anatomi project & mental model rendering](02-nextjs/bagian-1-fondasi-framework/01-anatomi-project-dan-mental-model-rendering/README.md)** · 4 jam · Belum ditulis
  - Anatomi project Next.js 16.5 App Router (src/app, next.config.ts, proxy.ts) · Mental model Server-First: Server Component sebagai default vs Client Component ("use client") · Alur request browser → RSC Payload → HTML SSR → selective hydration · Legacy Bridge: membedakan App Router dengan Pages Router (_app.tsx, pages/)
- **[02 · Komponen, komposisi & control flow](02-nextjs/bagian-1-fondasi-framework/02-komponen-komposisi-dan-control-flow/README.md)** · 4 jam · Belum ditulis
  - Pola komposisi Server Component dan Client Component (passing Server JSX via children) · Aturan serialisasi props melintasi network boundary Server → Client · Rendering kondisional & list + key di JSX, ditambah boundary <Suspense> dasar · Legacy Bridge: komponen React lama yang menaruh seluruh halaman di bawah wrapper client
- **[03 · Reactivity, lifecycle & side effect](02-nextjs/bagian-1-fondasi-framework/03-reactivity-lifecycle-dan-side-effect/README.md)** · 5 jam · Belum ditulis
  - Menghindari useEffect untuk fetch awal dengan memindahkan pembacaan data ke Server Component dan state UI ke URL · Isolasi interaktivitas browser di komponen daun "use client" agar bundle client kecil · Lifecycle request server di Next.js: after() untuk tugas pasca-response tanpa memblokir TTFB · Legacy Bridge: migrasi pola useEffect + fetch pada SPA lama menjadi Server-First component
- **[04 · Dependency sharing & code reuse](02-nextjs/bagian-1-fondasi-framework/04-dependency-sharing-dan-code-reuse/README.md)** · 4 jam · Belum ditulis
  - Mengisolasi modul dengan "server-only" dan "client-only" agar kredensial tidak bocor ke client bundle · Deduplikasi request per HTTP request di Server Components dengan React cache() · Menempatkan Context Providers hanya di Client boundary subtree tanpa memblokir SSR halaman · Legacy Bridge: prop drilling di getServerSideProps lama vs Data Access Layer modern
- **[05 · Routing & navigasi](02-nextjs/bagian-1-fondasi-framework/05-routing-dan-navigasi/README.md)** · 4 jam · Belum ditulis
  - File-based routing di App Router: page.tsx, layout.tsx, template.tsx, loading.tsx, error.tsx, not-found.tsx · Dynamic segments ([slug], [...catchAll]), route groups (marketing), serta async params/searchParams di Next.js 16 · Parallel routes (@modal) dan intercepting routes ((.)photo) untuk modal ber-URL · Legacy Bridge: pages/ directory dan useRouter dari next/router vs next/navigation
- **[06 · Forms & validasi kompleks](02-nextjs/bagian-1-fondasi-framework/06-forms-dan-validasi-kompleks/README.md)** · 5 jam · Belum ditulis
  - Server Actions ("use server") sebagai mutation endpoint ber-POST untuk form Next.js · Validasi skema Zod di client (UX cepat) dan wajib ulang di server (keamanan mutlak) · useActionState untuk pending state, error per-field, serta progressive enhancement tanpa JS penuh · Legacy Bridge: submit form via API routes manual pages/api/... + fetch
- **[07 · Asynchronous UI & concurrent patterns](02-nextjs/bagian-1-fondasi-framework/07-asynchronous-ui-dan-concurrent-patterns/README.md)** · 4 jam · Belum ditulis
  - Streaming SSR bertahap dengan nested <Suspense> agar shell & bagian cepat langsung tampil · Parallel data fetching (Promise.all) vs mencegah request waterfall berantai · Pola modern meneruskan Promise dari Server Component ke Client Component lalu membaca via use() · Legacy Bridge: blocking getServerSideProps yang menunggu semua query selesai sebelum kirim 1 byte HTML

### Bagian II · [State, data & UI](02-nextjs/bagian-2-state-data-dan-ui/README.md) · Fase 3 · ±24 jam

- **[08 · Client state & state machine](02-nextjs/bagian-2-state-data-dan-ui/08-client-state-dan-state-machine/README.md)** · 5 jam · Belum ditulis
  - Memilih URL searchParams & cookies vs Server state vs Client store di arsitektur Next.js · Pola Store Context per-tree untuk Zustand 5 di Next.js App Router agar antar-request SSR tidak bocor state global · Sinkronisasi UI checkout/keranjang bertahap dengan Finite State Machine + persistence aman hydration · Legacy Bridge: next-redux-wrapper di Pages Router lama
- **[09 · Integrasi API, caching & anti-corruption layer](02-nextjs/bagian-2-state-data-dan-ui/09-integrasi-api-caching-dan-anti-corruption-layer/README.md)** · 5 jam · Belum ditulis
  - Data Access Layer (DAL) di server, fetch caching & Cache Components ("use cache", cacheTag, revalidateTag, updateTag) · Route Handlers (route.ts) sebagai BFF tipis untuk webhook/third-party REST & normalisasi RFC 9457 · Kapan memadukan TanStack Query di Client island (infinite scroll interaktif) dengan data awal dari Server · Legacy Bridge: fetch cache implisit App Router v13–14 dan getStaticProps revalidate
- **[10 · Styling modern, design system & aksesibilitas](02-nextjs/bagian-2-state-data-dan-ui/10-styling-modern-design-system-dan-aksesibilitas/README.md)** · 4 jam · Belum ditulis
  - Tailwind CSS 4.3 + shadcn/ui di App Router tanpa mem-bundle seluruh design system ke Client · Optimasi font tanpa CLS via next/font/google & next/font/local · Dark mode bebas flash-of-unstyled-content dan audit aksesibilitas pada streaming SSR · Legacy Bridge: _document.tsx custom style injection dan CSS-in-JS SSR registry lama
- **[11 · Real-time UI: SSE, WebSocket & backpressure](02-nextjs/bagian-2-state-data-dan-ui/11-realtime-ui-sse-websocket-dan-backpressure/README.md)** · 5 jam · Belum ditulis
  - Membangun SSE streaming endpoint langsung di App Router Route Handler (ReadableStream) · Menghubungkan Client island ke WebSocket eksternal/BFF NestJS dengan cleanup & auth token aman · Menyelaraskan update real-time di browser dengan Cache Components (router.refresh / revalidate) · Legacy Bridge: mengemas server Node custom di luar Next.js hanya untuk SSE sederhana
- **[12 · Performa rendering & pengalaman pengguna](02-nextjs/bagian-2-state-data-dan-ui/12-performa-rendering-dan-pengalaman-pengguna/README.md)** · 5 jam · Belum ditulis
  - Streaming Suspense, Partial Prerendering (PPR), dan optimasi gambar LCP memakai next/image (priority/sizes) · Mendeteksi "use client" terlalu tinggi yang membengkakkan Client bundle memakai bundle analyzer · Script pihak ketiga aman performa dengan next/script dan menjaga INP/CLS tetap hijau · Legacy Bridge: tag <img> mentah dan pemuatan sinkron semua komponen halaman di Pages Router

### Bagian III · [Production-ready](02-nextjs/bagian-3-production-ready/README.md) · Fase 4 · ±24 jam

- **[13 · Autentikasi & manajemen sesi browser](02-nextjs/bagian-3-production-ready/13-autentikasi-dan-manajemen-sesi-browser/README.md)** · 5 jam · Belum ditulis
  - OAuth/OIDC + Keycloak di App Router: BFF Route Handler + HttpOnly encrypted session cookie · Optimistic auth redirect di proxy.ts vs otorisasi wajib berulang di Data Access Layer & Server Actions · Silent refresh aman pada Server Component render & Client fetch · Legacy Bridge: migrasi auth HOC getInitialProps/middleware.ts Next.js lama ke proxy.ts + DAL
- **[14 · Otorisasi, XSS/CSRF hardening & UU PDP](02-nextjs/bagian-3-production-ready/14-otorisasi-xss-csrf-hardening-dan-uu-pdp/README.md)** · 5 jam · Belum ditulis
  - Membangun CSP dengan cryptographic nonce dinamis di proxy.ts dan security headers di next.config.ts · Perlindungan CSRF bawaan Server Actions + validasi Origin header pada Route Handlers · Pencegahan bocornya data antar-user via React taint APIs / DTO mapper ketat di DAL + kepatuhan UU PDP · Legacy Bridge: header CSP statis unsafe-inline di konfigurasi Nginx lama
- **[15 · Testing piramida: unit, komponen & integrasi](02-nextjs/bagian-3-production-ready/15-testing-piramida-unit-komponen-dan-integrasi/README.md)** · 5 jam · Belum ditulis
  - Strategi test Next.js: unit test murni untuk Server Actions & DAL (mock database/fetch) di Vitest · Component integration test untuk Client Components & form validation memakai Testing Library + MSW 3 · Menguji async Server Component yang mengembalikan JSX secara terisolasi vs menyerahkan full render ke E2E · Legacy Bridge: test berbasis Jest + next-router-mock lama
- **[16 · End-to-end testing, visual regression & CI gates](02-nextjs/bagian-3-production-ready/16-end-to-end-testing-visual-regression-dan-ci-gates/README.md)** · 5 jam · Belum ditulis
  - Menjalankan Playwright melawan build production sesungguhnya (next build && next start) · Menguji end-to-end Server Actions, redirect proxy.ts, header caching, dan SSR HTML status code (200/404) · Audit otomatis Lighthouse/Web Vitals dan pemantauan ukuran First Load Client JS per route · Legacy Bridge: pengujian SSR manual tanpa verifikasi hydration error di console browser
- **[17 · Error handling, observability & monitoring web](02-nextjs/bagian-3-production-ready/17-error-handling-observability-dan-monitoring-web/README.md)** · 4 jam · Belum ditulis
  - Hirarki pemulihan error App Router: error.tsx, global-error.tsx, not-found.tsx, dan reset() · Next.js instrumentation.ts + OpenTelemetry bawaan untuk menghubungkan trace Server Components ↔ Backend · Integrasi Sentry dual-side (Server error, Edge/Proxy error, Client browser) + Web Vitals telemetry · Legacy Bridge: halaman _error.tsx statis di Pages Router lama

### Bagian IV · [Arsitektur skala besar](02-nextjs/bagian-4-arsitektur-skala-besar/README.md) · Fase 5 · ±19 jam

- **[18 · Arsitektur folder, Feature-Sliced Design & boundaries](02-nextjs/bagian-4-arsitektur-skala-besar/18-arsitektur-folder-feature-sliced-design-dan-boundaries/README.md)** · 5 jam · Belum ditulis
  - Kolokasi file fitur di App Router: menjaga src/app/ tetap tipis sebagai routing shell · Menyusun lapisan src/features/, src/entities/, dan src/server/dal/ lengkap dengan batas server-only · Penegakan aturan import lintas fitur via ESLint boundaries agar Server/Client kode tetap rapi · Legacy Bridge: memindahkan helper campuran server/client dari utils/ tunggal ke boundary yang benar
- **[19 · Design patterns & clean architecture di frontend](02-nextjs/bagian-4-arsitektur-skala-besar/19-design-patterns-dan-clean-architecture-di-frontend/README.md)** · 4 jam · Belum ditulis
  - Data Access Layer (DAL) + DTO transformation aman agar data sensitif server tidak lolos ke komponen UI · Facade Server Actions + optimistic UI adapter dan Strategy pattern untuk metode pembayaran QRIS/VA · Memisahkan business logic murni (dapat dites di Vitest tanpa Next runtime) dari adapter App Router · Legacy Bridge: logika bisnis yang tersebar langsung di dalam getServerSideProps atau API route handler
- **[20 · Monorepo, shared design system & tooling](02-nextjs/bagian-4-arsitektur-skala-besar/20-monorepo-shared-design-system-dan-tooling/README.md)** · 5 jam · Belum ditulis
  - Turborepo + Next.js: berbagi paket UI, validasi Zod, dan auth utilities lintas portal & storefront · Konfigurasi transpilePackages, CSS Tailwind monorepo source scanning, dan shared eslint/tsconfig presets · Menguji perubahan paket bersama terhadap seluruh aplikasi di PR memakai remote/local Turbo cache · Legacy Bridge: build manual tarballs npm atau symlink rapuh sebelum workspaces
- **[21 · Micro-frontends & migrasi legacy (Strangler Fig)](02-nextjs/bagian-4-arsitektur-skala-besar/21-micro-frontends-dan-migrasi-legacy-strangler-fig/README.md)** · 5 jam · Belum ditulis
  - Next.js Multi-Zones: memecah aplikasi raksasa menjadi beberapa app Next.js terpisah via rewrites & assetPrefix · Berbagi sesi login cookie & navigasi hard vs soft antar-zone pada domain NusaMarket · Strategi migrasi Strangler Fig dari aplikasi legacy/SPA menuju Next.js App Router rute demi rute · Legacy Bridge: aplikasi monolitik Pages Router raksasa dengan waktu build puluhan menit

### Bagian V · [DevOps & operasi](02-nextjs/bagian-5-devops-dan-operasi/README.md) · Fase 6 · ±13 jam

- **[22 · Containerization, multi-stage Docker & runtime config](02-nextjs/bagian-5-devops-dan-operasi/22-containerization-multistage-docker-dan-runtime-config/README.md)** · 4 jam · Belum ditulis
  - Multi-stage Dockerfile optimal dengan output: "standalone" di next.config.ts (ukuran image minimal, non-root user) · Membedakan environment variable runtime server (tanpa rebuild) vs NEXT_PUBLIC_* build-time · Menjalankan Next.js di container replika horizontal: catatan cache handler (Redis) & sticky session/statelessness · Legacy Bridge: menjalankan next start dengan seluruh devDependencies di image produksi 1GB+
- **[23 · CI/CD, supply chain security & feature flags](02-nextjs/bagian-5-devops-dan-operasi/23-cicd-supply-chain-security-dan-feature-flags/README.md)** · 4 jam · Belum ditulis
  - CI/CD Next.js di GitHub Actions: preview environment, audit kebocoran secret ke client chunks, & route bundle checks · Supply chain security & pinned dependencies untuk runtime server Next.js · Feature flags evaluasi server-side tanpa layout flicker memakai OpenFeature + middleware/proxy context · Legacy Bridge: branch long-lived per fitur dan toggle client-only yang menyebabkan flash UI sebelum redirect
- **[24 · Hosting, CDN caching & PWA / offline-first](02-nextjs/bagian-5-devops-dan-operasi/24-hosting-cdn-caching-dan-pwa-offline-first/README.md)** · 5 jam · Belum ditulis
  - Arsitektur CDN & Reverse Proxy di depan Next.js: Cache-Control s-maxage, stale-while-revalidate, ISR, & Cache Components · Opsi hosting: Vercel vs Node standalone container (Cloud Run / VPS) dan implikasi Next.js Image Optimization & cache persistence · PWA di Next.js App Router menggunakan Serwist (penerus modern next-pwa) dengan cache halaman offline aman auth · Legacy Bridge: next-pwa lama yang tidak kompatibel dengan App Router

### Bagian VI · [Integrasi & topik khusus](02-nextjs/bagian-6-integrasi-dan-topik-khusus/README.md) · Fase 7 · ±27 jam

- **[25 · Internationalization (i18n), format Indonesia & multi-timezone](02-nextjs/bagian-6-integrasi-dan-topik-khusus/25-internationalization-format-indonesia-dan-multi-timezone/README.md)** · 4 jam · Belum ditulis
  - i18n di Next.js App Router dengan next-intl: segment [locale], proxy locale detection, dan metadata SEO multilingual (hreflang) · Memisahkan terjemahan Server Component dari bundle client agar ukuran JS tetap minimal · Rendering timezone deterministik tanpa Hydration Mismatch antara UTC server dan WIB/WITA/WIT browser · Legacy Bridge: i18n bawaan Pages Router i18n config di next.config.js yang tidak dipakai App Router
- **[26 · Integrasi AI/LLM di frontend (streaming, RAG UI & MCP)](02-nextjs/bagian-6-integrasi-dan-topik-khusus/26-integrasi-ai-llm-di-frontend-streaming-rag-ui-dan-mcp/README.md)** · 5 jam · Belum ditulis
  - Route Handler AI streaming aman di Next.js: rate limiting, validasi sesi server, dan perlindungan API key LLM · Menghubungkan Server Tools / MCP (Model Context Protocol) ke backend RAG NusaMarket dan streaming UI progresif · Generative UI aman: membatasi komponen yang boleh di-render model via Zod schema whitelist · Legacy Bridge: memanggil SDK LLM langsung dari browser (membocorkan API key rahasia!)
- **[27 · Cache Components, PPR & edge vs Node runtime](02-nextjs/bagian-6-integrasi-dan-topik-khusus/27-cache-components-ppr-dan-edge-runtime-tradeoff/README.md)** · 5 jam · Belum ditulis
  - Mendalami Cache Components Next.js 16 ("use cache", cacheLife, cacheTag, updateTag) di halaman hibrid · Partial Prerendering (PPR): menggabungkan static shell CDN dengan dynamic Suspense hole personalisasi · Membandingkan Node.js runtime vs Edge runtime: cold start, kompatibilitas library Node, dan koneksi DB · Legacy Bridge: migrasi konfigurasi segment cache lama (export const dynamic/revalidate)
- **[28 · Next.js sebagai BFF penuh dengan PostgreSQL & Drizzle/Prisma](02-nextjs/bagian-6-integrasi-dan-topik-khusus/28-nextjs-sebagai-bff-penuh-postgresql-dan-orm/README.md)** · 5 jam · Belum ditulis
  - Merancang Next.js Route Handlers & Server Actions terhubung PostgreSQL/Drizzle atau Prisma (koneksi pool aman) · Transaksi checkout NusaMarket, idempotency key QRIS sandbox, dan validasi stok di server · Kapan Next.js cukup menjadi full-stack BFF vs kapan backend terpisah (NestJS/Spring/ASP.NET Core) wajib hadir · Legacy Bridge: singleton global PrismaClient di hot-reload development lama
- **[29 · Technical SEO, OpenGraph dinamis, sitemap & proxy.ts lanjutan](02-nextjs/bagian-6-integrasi-dan-topik-khusus/29-technical-seo-opengraph-dinamis-sitemap-dan-proxy-lanjutan/README.md)** · 4 jam · Belum ditulis
  - Metadata API dinamis (generateMetadata), JSON-LD Schema.org produk/artikel NusaMarket · Generasi gambar OpenGraph dinamis (opengraph-image.tsx), sitemap.ts bertahap, dan robots.ts · Pola lanjutan proxy.ts: geo/AB split header, rate limit ringan, dan canonical redirect SEO-safe · Legacy Bridge: react-helmet / next/head manual di Pages Router
- **[30 · Migrasi Pages Router → App Router & multi-zone scaling](02-nextjs/bagian-6-integrasi-dan-topik-khusus/30-migrasi-pages-router-ke-app-router-dan-multi-zone-scaling/README.md)** · 4 jam · Belum ditulis
  - Checklist migrasi bertahap Pages Router (pages/) berdampingan dengan App Router (app/) · Memindahkan getServerSideProps/getStaticProps dan _app/_document ke layout/Server Components modern · Pola penskalaan organisasi besar dengan Multi-Zones dan pemantauan cache hit ratio CDN · Legacy Bridge: menjaga kesamaan header, footer, dan sesi cookie saat pages/ dan app/ hidup bersama

### Capstone · [Consumer E-Commerce & Editorial (NusaMarket)](02-nextjs/capstone-nusamarket/README.md) · Draft

| Milestone | Dikerjakan setelah | Fase | Estimasi | Isi |
|---|---|---|---|---|
| M1 | Bagian I | 2 | 10 jam | Fondasi UI, routing, komponen & alur form tervalidasi (mock lokal) |
| M2 | Bagian II | 3 | 12 jam | State management, API sync/caching, design system WCAG AA & real-time stream |
| M3 | Bagian III | 4 | 14 jam | Auth OIDC/BFF (Keycloak), keamanan XSS/CSRF/UU PDP, suite Vitest/Playwright & OTel |
| M4 | Bagian IV–V | 6 | 12 jam | Arsitektur monorepo/FSD, Docker non-root + runtime config, CI budgets & PWA offline |
| M5 | Bagian VI | 7 | 12 jam | i18n WIB/WIT & IDR, asisten AI streaming, fitur khusus track & hardening final |

---

## 03 · Track [Angular](03-angular/README.md) (TypeScript 6 · Signals/Zoneless)

**Profil industri:** Perbankan, finansial, BUMN, portal enterprise berregulasi ketat · **Capstone:** [Enterprise Core Banking Portal (FinCore)](03-angular/capstone-fincore-portal/README.md)

### Bagian I · [Fondasi framework](03-angular/bagian-1-fondasi-framework/README.md) · Fase 2 · ±30 jam

- **[01 · Anatomi project & mental model rendering](03-angular/bagian-1-fondasi-framework/01-anatomi-project-dan-mental-model-rendering/README.md)** · 4 jam · Belum ditulis
  - Anatomi project Angular 22 (angular.json, TypeScript 6.0, main.ts, app.config.ts) · Standalone Components by default (tanpa NgModule) dan AOT template compiler · Mental model Signals + OnPush + Zoneless change detection sebagai default v22 · Legacy Bridge: struktur NgModule (AppModule, declarations/imports) pada codebase lama
- **[02 · Komponen, komposisi & control flow](03-angular/bagian-1-fondasi-framework/02-komponen-komposisi-dan-control-flow/README.md)** · 4 jam · Belum ditulis
  - Signal Inputs (input(), input.required()), outputs (output()), dan two-way model() · Content projection (<ng-content select>, multi-slot) dan ngTemplateOutlet · Built-in control flow (@if, @for ...; track ..., @empty, @switch, @let) dan fitur template v22 · ViewEncapsulation (Emulated vs None vs ShadowDom) dan Legacy Bridge (@Input/@Output, *ngIf/*ngFor)
- **[03 · Reactivity, lifecycle & side effect](03-angular/bagian-1-fondasi-framework/03-reactivity-lifecycle-dan-side-effect/README.md)** · 5 jam · Belum ditulis
  - Signals inti (signal, computed, linkedSignal, untracked) dan grafik reaktivitas halus · effect() yang aman, cleanup onCleanup, serta DestroyRef + takeUntilDestroyed() · Arsitektur Zoneless & OnPush (vs ChangeDetectionStrategy.Eager lama) tanpa Zone.js overhead · Legacy Bridge: ngOnInit, ngOnChanges, ngOnDestroy, dan markForCheck() pada codebase Zone.js
- **[04 · Dependency sharing & code reuse](03-angular/bagian-1-fondasi-framework/04-dependency-sharing-dan-code-reuse/README.md)** · 4 jam · Belum ditulis
  - Hierarchical Dependency Injection (root injector, environment injector, component providers/viewProviders) · inject() function, @Service(), InjectionToken, dan resolution modifiers (optional, self, skipSelf, host) · Directives, HostBinding/host object, hostDirectives (Directive Composition API), dan Pipes murni · Legacy Bridge: constructor injection tradisional dan NgModule.forRoot()
- **[05 · Routing & navigasi](03-angular/bagian-1-fondasi-framework/05-routing-dan-navigasi/README.md)** · 4 jam · Belum ditulis
  - Konfigurasi router modern: provideRouter, withComponentInputBinding, withViewTransitions · Lazy loading komponen & child routes (loadComponent, loadChildren) · Functional Route Guards (CanActivateFn, CanDeactivateFn, CanMatchFn) dan Resolvers · Legacy Bridge: class-based Guards/Resolvers dan RouterModule.forRoot() lama
- **[06 · Forms & validasi kompleks](03-angular/bagian-1-fondasi-framework/06-forms-dan-validasi-kompleks/README.md)** · 5 jam · Belum ditulis
  - Signal Forms stabil di Angular 22 (form(), [formField], skema validasi reaktif berbasis Signals) · Typed Reactive Forms (FormGroup, FormArray dinamis, NonNullableFormBuilder) untuk codebase korporasi · Cross-field validator, async validator (debounced check CIF/email), dan ControlValueAccessor (CVA) · Legacy Bridge: untyped Reactive Forms dan Template-Driven ngModel klasik
- **[07 · Asynchronous UI & concurrent patterns](03-angular/bagian-1-fondasi-framework/07-asynchronous-ui-dan-concurrent-patterns/README.md)** · 4 jam · Belum ditulis
  - RxJS inti: Observable vs Promise, Cold vs Hot Observable, Subject & BehaviorSubject · Flattening operators penentu kebenaran UI: switchMap, exhaustMap, concatMap, mergeMap · Memory-safe subscription dengan AsyncPipe, takeUntilDestroyed(), dan RxJS ↔ Signals interop (toSignal, toObservable) · Legacy Bridge: manual Subscription.unsubscribe() di ngOnDestroy dan Subject takeUntil

### Bagian II · [State, data & UI](03-angular/bagian-2-state-data-dan-ui/README.md) · Fase 3 · ±24 jam

- **[08 · Client state & state machine](03-angular/bagian-2-state-data-dan-ui/08-client-state-dan-state-machine/README.md)** · 5 jam · Belum ditulis
  - Signal Service ringan sebagai default untuk shared state fitur lokal · @ngrx/signals SignalStore 22 (withState, withComputed, withMethods, rxMethod) untuk domain terstruktur · Pemodelan state machine dengan Discriminated Union dan computed selectors · Legacy Bridge: membaca NgRx Store klasik (Actions, Reducers, Effects, Feature Selectors)
- **[09 · Integrasi API, caching & anti-corruption layer](03-angular/bagian-2-state-data-dan-ui/09-integrasi-api-caching-dan-anti-corruption-layer/README.md)** · 5 jam · Belum ditulis
  - HttpClient dengan FetchBackend (default v22) dan functional HttpInterceptorFn (base URL, retry, mapping RFC 9457) · Data fetching deklaratif stabil di v22: resource(), rxResource(), dan httpResource() berbasis Signals · Anti-Corruption Layer service untuk memetakan DTO backend core banking ke model domain FinCore · Legacy Bridge: class-based HttpInterceptor, XMLHttpRequest backend, dan manual pipe(catchError) per komponen
- **[10 · Styling modern, design system & aksesibilitas](03-angular/bagian-2-state-data-dan-ui/10-styling-modern-design-system-dan-aksesibilitas/README.md)** · 4 jam · Belum ditulis
  - Tailwind CSS 4.3 berdampingan dengan Angular Material 22 (M3 theming tokens) dan Angular CDK · Membangun dialog, overlay, dan listbox aksesibel dengan Angular CDK (Dialog, Overlay, A11yModule) · Menguji komponen Material/CDK dengan ComponentHarness tanpa ketergantungan selector DOM internal · Legacy Bridge: Angular Material v14 ke bawah (MDC migration) & custom SCSS global tanpa @layer
- **[11 · Real-time UI: SSE, WebSocket & backpressure](03-angular/bagian-2-state-data-dan-ui/11-realtime-ui-sse-websocket-dan-backpressure/README.md)** · 5 jam · Belum ditulis
  - Stream real-time deklaratif dengan RxJS webSocket & Observable SSE dari EventSource · Menangani backpressure trafik tinggi di FinCore (bufferTime, auditTime, sampleTime) sebelum update Signal · Menggabungkan snapshot awal httpResource() dengan delta stream real-time ke SignalStore · Legacy Bridge: manual WebSocket wrapper berbasis NgZone.run()
- **[12 · Performa rendering & pengalaman pengguna](03-angular/bagian-2-state-data-dan-ui/12-performa-rendering-dan-pengalaman-pengguna/README.md)** · 5 jam · Belum ditulis
  - Deferred views (@defer (on viewport; on interaction; on idle) dengan @placeholder/@loading) · Menurunkan INP lewat Zoneless + OnPush profiling serta Angular CDK Virtual Scrolling · Pengantar @angular/ssr (Hybrid Rendering per route, Event Replay, TransferState, Incremental Hydration) · Legacy Bridge: zone-flags.ts tuning dan preloading module berat di startup aplikasi

### Bagian III · [Production-ready](03-angular/bagian-3-production-ready/README.md) · Fase 4 · ±24 jam

- **[13 · Autentikasi & manajemen sesi browser](03-angular/bagian-3-production-ready/13-autentikasi-dan-manajemen-sesi-browser/README.md)** · 5 jam · Belum ditulis
  - Integrasi OIDC PKCE / BFF Keycloak di Angular dengan route guard (CanActivateFn / CanMatchFn) · Auth HttpInterceptorFn dengan antrean single-flight token refresh dan pembersihan sesi on-401 · Menyinkronkan status auth lintas tab (BroadcastChannel / storage event) untuk FinCore · Legacy Bridge: class-based AuthInterceptor dengan BehaviorSubject klasik
- **[14 · Otorisasi, XSS/CSRF hardening & UU PDP](03-angular/bagian-3-production-ready/14-otorisasi-xss-csrf-hardening-dan-uu-pdp/README.md)** · 5 jam · Belum ditulis
  - Otorisasi RBAC + ABAC (alur maker-checker FinCore) lewat CanMatchFn guard & permission directive · Security context bawaan Angular: DomSanitizer, auto-escaping template, CSP nonce & Trusted Types · Proteksi XSRF bawaan HttpClient (withXsrfConfiguration) serta masking NIK & audit action UU PDP · Legacy Bridge: bypassSecurityTrustHtml berlebihan tanpa audit sanitizer
- **[15 · Testing piramida: unit, komponen & integrasi](03-angular/bagian-3-production-ready/15-testing-piramida-unit-komponen-dan-integrasi/README.md)** · 5 jam · Belum ditulis
  - Vitest 5 sebagai default test runner Angular 22 + TestBed mode Zoneless · Menulis test komponen tangguh menggunakan Angular Testing Library dan CDK ComponentHarness · Mocking HTTP dengan provideHttpClientTesting() + HttpTestingController dan uji SignalStore · Legacy Bridge: migrasi test Karma/Jasmine & fixture.detectChanges() berbasis Zone.js ke Vitest Zoneless
- **[16 · End-to-end testing, visual regression & CI gates](03-angular/bagian-3-production-ready/16-end-to-end-testing-visual-regression-dan-ci-gates/README.md)** · 5 jam · Belum ditulis
  - Playwright melawan production build Angular (ng build & server preview) pada alur maker-checker FinCore · Menegakkan budget ukuran bundle langsung lewat angular.json (budgets: initial, anyComponentStyle) · Coverage gate Vitest dan audit WCAG otomatis dengan axe-core di setiap PR · Legacy Bridge: migrasi Protractor lama ke Playwright modern
- **[17 · Error handling, observability & monitoring web](03-angular/bagian-3-production-ready/17-error-handling-observability-dan-monitoring-web/README.md)** · 4 jam · Belum ditulis
  - Global ErrorHandler kustom + HttpInterceptorFn terpusat untuk logging terstruktur & retry UX · Propagasi header W3C traceparent dan X-Correlation-Id ke API perbankan Spring Boot · Integrasi OpenTelemetry Web + Sentry Angular serta pelacakan Web Vitals ke otel-lgtm Grafana · Legacy Bridge: menangkap error secara senyap di subscribe() tanpa handler error terpusat

### Bagian IV · [Arsitektur skala besar](03-angular/bagian-4-arsitektur-skala-besar/README.md) · Fase 5 · ±19 jam

- **[18 · Arsitektur folder, Feature-Sliced Design & boundaries](03-angular/bagian-4-arsitektur-skala-besar/18-arsitektur-folder-feature-sliced-design-dan-boundaries/README.md)** · 5 jam · Belum ditulis
  - Arsitektur modular enterprise Angular: feature, data-access, ui, dan util libraries per domain · Menegakkan dependency graph searah otomatis memakai @nx/enforce-module-boundaries · Disiplin barrel file agar tidak mematahkan tree-shaking atau memicu circular dependency · Legacy Bridge: CoreModule/SharedModule raksasa di arsitektur NgModule lama menjadi feature libs tipis
- **[19 · Design patterns & clean architecture di frontend](03-angular/bagian-4-arsitektur-skala-besar/19-design-patterns-dan-clean-architecture-di-frontend/README.md)** · 4 jam · Belum ditulis
  - Penerapan Clean Architecture proporsional di FinCore: Domain models murni vs Infrastructure/Data-Access services · Facade dengan SignalStore/RxJS, Strategy pattern via InjectionToken multi: true, dan Adapter mapper · Kapan membiarkan komponen mengakses Store langsung vs menambahkan Facade service · Legacy Bridge: over-engineering ala Java enterprise lama (10 layer wrapper untuk 1 form CRUD)
- **[20 · Monorepo, shared design system & tooling](03-angular/bagian-4-arsitektur-skala-besar/20-monorepo-shared-design-system-dan-tooling/README.md)** · 5 jam · Belum ditulis
  - Nx Workspace untuk enterprise FinCore: project graph, nx affected di CI, dan generator tim internal · Berbagi library UI Angular Material/Tailwind, auth, dan validation schema lintas banyak portal bank · Membangun library dapat-distribusi dengan ng-packagr (Angular Package Format) & Storybook · Legacy Bridge: angular.json multi-project tanpa task caching atau batas dependency
- **[21 · Micro-frontends & migrasi legacy (Strangler Fig)](03-angular/bagian-4-arsitektur-skala-besar/21-micro-frontends-dan-migrasi-legacy-strangler-fig/README.md)** · 5 jam · Belum ditulis
  - Native Federation berbasis ES Modules & Import Maps di ekosistem Angular (esbuild friendly, tanpa Webpack) · Membungkus komponen Angular sebagai Web Components lewat @angular/elements untuk halaman host non-Angular · Strategi Strangler Fig untuk portal perbankan lama (JSP/ASP.NET WebForms/AngularJS) menuju Angular 22 · Legacy Bridge: Webpack Module Federation lama yang mengunci versi Angular seluruh remote bersamaan

### Bagian V · [DevOps & operasi](03-angular/bagian-5-devops-dan-operasi/README.md) · Fase 6 · ±13 jam

- **[22 · Containerization, multi-stage Docker & runtime config](03-angular/bagian-5-devops-dan-operasi/22-containerization-multistage-docker-dan-runtime-config/README.md)** · 4 jam · Belum ditulis
  - Dua topologi Docker Angular 22: Nginx non-root untuk SPA murni vs Node non-root untuk server @angular/ssr · Injeksi konfigurasi runtime environment sebelum aplikasi boot via provideAppInitializer() memuat /config.json · Reverse proxy headers, gzip/brotli pre-compression, dan non-root hardening container · Legacy Bridge: file-replacements build per environment (environment.staging.ts/environment.prod.ts) yang melanggar "build once, deploy anywhere"
- **[23 · CI/CD, supply chain security & feature flags](03-angular/bagian-5-devops-dan-operasi/23-cicd-supply-chain-security-dan-feature-flags/README.md)** · 4 jam · Belum ditulis
  - Pipeline CI Angular + Nx affected: hanya build/test library yang terdampak sambil menegakkan CLI budgets · Audit security dependency, CSP strict verification, dan artefact signing untuk rilis portal perbankan · Feature flags berbasis OpenFeature terhubung ke route guards (CanMatchFn) dan Signal service · Legacy Bridge: pipeline monolitik yang me-rebuild seluruh suite 45 menit di setiap commit kecil
- **[24 · Hosting, CDN caching & PWA / offline-first](03-angular/bagian-5-devops-dan-operasi/24-hosting-cdn-caching-dan-pwa-offline-first/README.md)** · 5 jam · Belum ditulis
  - Strategi caching Nginx/CDN untuk bundle Angular hashed + fallback app shell dan penanganan versi baru (SwUpdate) · Membangun PWA enterprise menggunakan @angular/service-worker (ngsw-config.json) + notifikasi update versi · Antrean draf offline terenkripsi/terbatas di IndexedDB untuk input cabang di daerah jaringan lemah · Legacy Bridge: Application Cache (AppCache) HTML lama atau cache-busting query string manual

### Bagian VI · [Integrasi & topik khusus](03-angular/bagian-6-integrasi-dan-topik-khusus/README.md) · Fase 7 · ±27 jam

- **[25 · Internationalization (i18n), format Indonesia & multi-timezone](03-angular/bagian-6-integrasi-dan-topik-khusus/25-internationalization-format-indonesia-dan-multi-timezone/README.md)** · 4 jam · Belum ditulis
  - Memilih @angular/localize (compile-time multi-build cepat) vs Transloco (runtime dynamic switch bahasa) · Konfigurasi LOCALE_ID id-ID, registerLocaleData, CurrencyPipe/DatePipe untuk IDR & WIB/WITA/WIT · Menangani formatting input nominal rupiah yang ramah keyboard tanpa merusak Signal model angka integer · Legacy Bridge: ng2-translate lama atau library Moment.js raksasa di codebase enterprise
- **[26 · Integrasi AI/LLM di frontend (streaming, RAG UI & MCP)](03-angular/bagian-6-integrasi-dan-topik-khusus/26-integrasi-ai-llm-di-frontend-streaming-rag-ui-dan-mcp/README.md)** · 5 jam · Belum ditulis
  - Membaca stream token AI ke Signal / RxJS stream di Angular 22 untuk asisten CS internal FinCore berbasis SOP · Sanitasi Markdown hasil LLM menggunakan DomSanitizer/DOMPurify + Trusted Types agar bebas prompt-injection XSS · Menampilkan audit log referensi dokumen RAG dan status konfirmasi manusia (human-in-the-loop) sebelum aksi finansial · Legacy Bridge: polling berulang endpoint AI job lama untuk mengambil hasil respons
- **[27 · RxJS & Reactive Architecture mendalam untuk finansial](03-angular/bagian-6-integrasi-dan-topik-khusus/27-rxjs-dan-reactive-architecture-mendalam-finansial/README.md)** · 5 jam · Belum ditulis
  - Arsitektur reaktif tingkat lanjut untuk ticker kurs, order book, dan antrean mutasi FinCore · Kombinasi operator multi-stream (combineLatest, withLatestFrom, scan, shareReplay(1)) tanpa glitch/race condition · Sinergi murni Signals (synchronous derived UI) vs RxJS (asynchronous event orchestration) · Legacy Bridge: nested .subscribe() ("callback hell RxJS") dan memory leak tanpa shareReplay refCount
- **[28 · Dynamic Forms, approval workflow UI & enterprise data grid](03-angular/bagian-6-integrasi-dan-topik-khusus/28-dynamic-forms-approval-workflow-dan-enterprise-data-grid/README.md)** · 5 jam · Belum ditulis
  - Membangun JSON-driven Dynamic Forms berbasis Signal Forms / Typed Reactive Forms untuk konfigurasi produk bank · Desain UI workflow persetujuan multi-tahap (Maker-Checker-Verifier) yang auditable · Arsitektur enterprise data grid: server-side pagination/sorting, pinned columns, inline edit, dan keyboard nav · Legacy Bridge: form generator kaku berbasis string template atau library grid komersial berlisensi berat
- **[29 · Migrasi Angular klasik (NgModules/Zone.js → Standalone/Signals/Zoneless)](03-angular/bagian-6-integrasi-dan-topik-khusus/29-migrasi-angular-klasik-ke-standalone-signals-dan-zoneless/README.md)** · 4 jam · Belum ditulis
  - Menjalankan schematic resmi Angular CLI (standalone, control flow, inject(), signal inputs) · Menghilangkan ketergantungan Zone.js secara bertahap dan mengetes kompatibilitas library pihak ketiga · Peta peningkatan bertahap Angular v16–18 → v22 tanpa big-bang rewrite · Legacy Bridge: koeksistensi aplikasi hibrid selama fase transisi
- **[30 · Angular CLI schematics, custom builders & CDK overlay architecture](03-angular/bagian-6-integrasi-dan-topik-khusus/30-angular-cli-schematics-custom-builders-dan-cdk-overlay/README.md)** · 4 jam · Belum ditulis
  - Membuat custom Angular Schematics untuk menegakkan standar generator fitur di tim perbankan besar · Memahami arsitektur Angular Architect / esbuild application builder & custom esbuild plugins · Menguasai CDK Portal & Overlay (posisi dinamis, scroll strategy, stacking modal kompleks) · Legacy Bridge: webpack-custom-builder konvensional di workspace lama

### Capstone · [Enterprise Core Banking Portal (FinCore)](03-angular/capstone-fincore-portal/README.md) · Draft

| Milestone | Dikerjakan setelah | Fase | Estimasi | Isi |
|---|---|---|---|---|
| M1 | Bagian I | 2 | 10 jam | Fondasi UI, routing, komponen & alur form tervalidasi (mock lokal) |
| M2 | Bagian II | 3 | 12 jam | State management, API sync/caching, design system WCAG AA & real-time stream |
| M3 | Bagian III | 4 | 14 jam | Auth OIDC/BFF (Keycloak), keamanan XSS/CSRF/UU PDP, suite Vitest/Playwright & OTel |
| M4 | Bagian IV–V | 6 | 12 jam | Arsitektur monorepo/FSD, Docker non-root + runtime config, CI budgets & PWA offline |
| M5 | Bagian VI | 7 | 12 jam | i18n WIB/WIT & IDR, asisten AI streaming, fitur khusus track & hardening final |

---

## 04 · [Perbandingan](04-perbandingan/README.md) · Fase 8

- **[P01 · Filosofi, ekosistem & pasar kerja frontend Indonesia](04-perbandingan/P01-filosofi-ekosistem-dan-pasar-kerja-frontend-indonesia/README.md)** · 3 jam · Belum ditulis
  - Library fleksibel (React) vs Full-stack Meta-framework (Next.js) vs Platform Batteries-Included (Angular) · Peta lowongan, ukuran tim, dan kecenderungan sektor industri di Indonesia · Kematangan ekosistem, siklus upgrade (v19/v16/v22), dan biaya onboarding developer
- **[P02 · Rosetta Stone: pola UI & kode di tiga framework](04-perbandingan/P02-rosetta-stone-pola-ui-dan-kode-di-tiga-framework/README.md)** · 4 jam · Belum ditulis
  - Menyandingkan fitur identik (daftar filterable + detail modal + form mutasi) di React 19, Next.js 16, dan Angular 22 · Pemetaan konsep satu-ke-satu (Props/Signals, Context/DI, Router/App Router, Actions/Reactive Forms) · Panduan cepat pindah track bagi developer yang sudah menguasai salah satu framework
- **[P03 · Reactivity & rendering model (Fiber vs RSC vs Signals)](04-perbandingan/P03-reactivity-dan-rendering-model/README.md)** · 4 jam · Belum ditulis
  - Perbandingan top-down re-render Fiber (+ React Compiler) vs eksekusi server-client RSC vs Signal graph lokal Angular 22 · Kompleksitas mental model stale closure, rules of hooks, dan efek reaktif · Dampak terhadap INP pada UI tabel & form berskala besar
- **[P04 · Routing, data fetching & caching](04-perbandingan/P04-routing-data-fetching-dan-caching/README.md)** · 4 jam · Belum ditulis
  - React Router v8 + TanStack Query vs Next.js App Router + Cache Components vs Angular Router + HttpClient/httpResource · Strategi invalidasi cache, deduplikasi, dan pencegahan waterfall · Penanganan error HTTP RFC 9457 dan batas Anti-Corruption Layer
- **[P05 · Forms, validasi & state management](04-perbandingan/P05-forms-validasi-dan-state-management/README.md)** · 4 jam · Belum ditulis
  - React Hook Form + Zod + Form Actions vs Next.js Server Actions vs Angular Signal Forms + Typed Reactive Forms · Zustand 5 vs URL State vs NgRx SignalStore · Kapan cukup state lokal/URL dan kapan butuh state machine formal
- **[P06 · Security, SSR & hydration model](04-perbandingan/P06-security-ssr-dan-hydration/README.md)** · 4 jam · Belum ditulis
  - SPA CSR + BFF/PKCE vs Next.js BFF RSC + proxy.ts vs Angular SSR Hybrid Rendering + Event Replay · Perbandingan mitigasi XSS, CSRF, CSP nonce, dan Trusted Types bawaan · Risiko kebocoran data sensitif lewat serialized payload HTML/RSC/TransferState
- **[P07 · Testing, DX & build toolchain](04-perbandingan/P07-testing-dx-dan-build-toolchain/README.md)** · 3 jam · Belum ditulis
  - Vite 8 vs Turbopack/Webpack Next.js vs Angular CLI esbuild Application Builder · Kecepatan HMR, Strict TypeScript (TS 7 vs TS 6 di Angular), dan ekosistem testing Vitest + Playwright · Pengaturan monorepo Turborepo vs Nx pada tim multi-squad
- **[P08 · Benchmark bundle size, Core Web Vitals & memory footprint](04-perbandingan/P08-benchmark-bundle-size-cwv-dan-footprint/README.md)** · 4 jam · Belum ditulis
  - Cara merancang dan membaca benchmark frontend yang jujur (First Load JS, TTFB, LCP, INP, memori runtime) · Eksperimen mengukur ketiga capstone pada skenario cold load, navigasi SPA, dan tabel padat · Membedakan biaya baseline framework vs kesalahan aplikasi sendiri
- **[P09 · Scorecard & ADR: kapan memilih React, Next.js, atau Angular](04-perbandingan/P09-scorecard-dan-adr-kapan-memilih-yang-mana/README.md)** · 3 jam · Belum ditulis
  - Matriks keputusan 20+ dimensi (SEO, interaktivitas, komposisi tim, regulasi, hosting) · Skenario nyata kapan memilih React Vite SPA, kapan wajib Next.js, kapan Angular paling hemat risiko · Template Architecture Decision Record (ADR) siap pakai untuk presentasi ke VP/CTO

## 05 · [Lampiran](05-lampiran/README.md)

- **[Glosarium istilah](05-lampiran/glosarium.md)** · Fase 0 · Draft
- **[Cheat sheet CLI](05-lampiran/cheat-sheet-cli.md)** · Fase 8 · Belum ditulis
- **[Troubleshooting Windows](05-lampiran/troubleshooting-windows.md)** · Fase 8 · Belum ditulis
- **[Bank soal interview: React](05-lampiran/soal-interview-react.md)** · Fase 8 · Belum ditulis
- **[Bank soal interview: Next.js](05-lampiran/soal-interview-nextjs.md)** · Fase 8 · Belum ditulis
- **[Bank soal interview: Angular](05-lampiran/soal-interview-angular.md)** · Fase 8 · Belum ditulis
- **[Daftar referensi resmi](05-lampiran/referensi.md)** · Fase 8 · Belum ditulis
