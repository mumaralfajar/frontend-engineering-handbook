# P02 · Rosetta Stone: Pola UI & Kode di Tiga Framework

**Bagian:** 04 · Perbandingan Lintas Framework  
**Level:** Menengah–Lanjut  
**Estimasi:** ±4 jam  
**Prasyarat:** Memahami dasar komponen dan state pada minimal dua track framework.

> **Ringkasan singkat:** Menyandingkan implementasi fitur yang identik (pencarian terfilter dan form mutasi tervalidasi) di React 19, Next.js 16, dan Angular 22 lengkap dengan tabel pemetaan konsep satu-ke-satu agar developer dapat berpindah track dengan cepat tanpa salah kaprah.

---

## Tujuan pembelajaran

Setelah mempelajari modul ini, Anda mampu:

1. Memetakan konsep inti secara langsung antar-ketiga framework (Props vs [Signal input](../../05-lampiran/glosarium.md#signal-input), Context vs Dependency Injection, Hooks vs Signals/Composables).
2. Membaca dan menulis ulang komponen UI reaktif sederhana dari satu framework ke dua framework lainnya.
3. Menghindari anti-pola penerjemahan mentah (misalnya memaksakan pola `useEffect` ke dalam Angular `effect` atau `Server Component`).

---

## Analisis & perbandingan

```mermaid
flowchart LR
    A["Konsep UI Sama"] --> B["React 19: Function + Props + Hooks"]
    A --> C["Next.js 16: Server Component + Client Island + Server Action"]
    A --> D["Angular 22: Standalone Component + Signal Input + DI Service"]
```

### Peta Konsep Satu-ke-Satu

| Konsep | React 19 + Vite 8 | Next.js 16 App Router | Angular 22 (Signals/Zoneless) |
|---|---|---|---|
| **Unit komponen** | Function Component (JSX) | Server Component (default) / `"use client"` | [Standalone component](../../05-lampiran/glosarium.md#standalone-component) (`@Component`) |
| **Input dari parent** | `props` pada argumen fungsi | `props` (wajib serializable jika melewati batas RSC) | `input()` / `input.required()` ([Signal input](../../05-lampiran/glosarium.md#signal-input)) |
| **Derived state** | Hitung langsung saat render / `useMemo` | Hitung di server atau render client | `computed(() => ...)` |
| **Shared dependency** | React `Context` / module singleton | Server DAL / Context per-tree | `@Injectable({ providedIn: 'root' })` + `inject()` |
| **Routing** | React Router v8 | [App Router](../../05-lampiran/glosarium.md#app-router) berbasis folder (`page.tsx`) | `Routes` array + `provideRouter` |
| **Mutasi data** | Form Actions / TanStack Mutation | [Server Actions](../../05-lampiran/glosarium.md#server-actions) (`"use server"`) | `HttpClient` + `exhaustMap` / Signal Forms |

### Perbandingan Kode Side-by-Side (Filter Daftar Sederhana)

```tsx
// React 19: state lokal + derived array langsung saat render
export function AccountFilter({ items }: { items: readonly string[] }) {
  const [query, setQuery] = useState('');
  const filtered = items.filter((item) => item.includes(query));
  return <input value={query} onChange={(e) => setQuery(e.target.value)} />;
}
```

```ts
// Angular 22: Signal input + signal lokal + computed()
@Component({ selector: 'fc-account-filter', standalone: true, template: '...' })
export class AccountFilterComponent {
  readonly items = input.required<readonly string[]>();
  readonly query = signal('');
  readonly filtered = computed(() => this.items().filter((i) => i.includes(this.query())));
}
```

> [!IMPORTANT]
> **Di production:** Jangan menyalin pola `useEffect` React ke Angular `effect()`. Di React maupun Angular modern, nilai turunan selalu dihitung lewat ekspresi langsung saat render atau `computed()`, bukan disinkronkan lewat side effect.

> [!WARNING]
> **Jebakan:** Di Next.js 16, mengirim callback fungsi atau instance `Date` kompleks dari Server Component ke Client Component akan gagal serialisasi pada batas [RSC](../../05-lampiran/glosarium.md#rsc), berbeda dengan React SPA atau Angular yang berjalan penuh di memori browser.

---

## Di dunia nyata

Tim yang menangani beberapa lini produk sekaligus (misalnya portal admin di React/Angular dan storefront publik di Next.js) menggunakan peta Rosetta Stone ini saat melakukan rotasi engineer:
- **Code review lintas-squad:** Reviewer yang terbiasa dengan Angular DI dapat langsung memetakan kebutuhan abstraksi repositori ke DAL Next.js atau custom hook React tanpa memaksakan sintaks kelas di React.

---

## Latihan refleksi

1. Terjemahkan komponen Angular dengan `input.required<number>()` dan `computed()` menjadi komponen React 19 tanpa memakai `useEffect`.
2. Mengapa Angular tidak membutuhkan aturan "Rules of Hooks" seperti React?
3. Kapan sebuah komponen di Next.js 16 harus diberi direktif `"use client"`, dan bagian mana yang tetap dipertahankan sebagai Server Component?

---

## Bacaan lanjutan

- [React Docs: Describing the UI](https://react.dev/learn/describing-the-ui)
- [Angular Docs: Signals Overview](https://angular.dev/guide/signals)
- [Next.js Docs: Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)

---

**Navigasi:** [← P01 · Filosofi, Ekosistem & Pasar Kerja](../P01-filosofi-ekosistem-dan-pasar-kerja-frontend-indonesia/README.md) · [Perbandingan](../README.md) · [Silabus](../../SILABUS.md) · [P03 · Reactivity & Rendering Model →](../P03-reactivity-dan-rendering-model/README.md)
