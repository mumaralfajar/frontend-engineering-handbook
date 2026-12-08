# Bab 05: Arsitektur Komponen & Template

> **Bagian:** 02 — Core Framework Side-by-Side | **Level:** Pemula → Menengah | **Prasyarat:** [Bab 03](../01-fondasi/03-typescript-untuk-arsitektur-frontend.md) | **Estimasi Baca:** 45 menit

[Daftar Isi](../README.md) | [← Bab 04: Tooling, Build System & DX](../01-fondasi/04-tooling-build-system-dan-dx.md) | [Bab Berikutnya: Reactivity, Rendering & Lifecycle →](./06-reactivity-rendering-dan-lifecycle.md)

---

## Mental Model Dasar: Library Berbasis JavaScript vs Platform Berbasis Template

Perbedaan paling mendasar antara React dan Angular bukan terletak pada apakah keduanya memakai komponen — keduanya sama-sama menganut **Component-Driven Architecture** dengan aliran data satu arah (*unidirectional data flow*: data mengalir turun, event mengalir naik). Perbedaan filosofisnya ada pada **di mana UI diekspresikan**:

- **React (UI-as-a-Function / JSX-Centric)**: UI adalah nilai kembalian dari fungsi JavaScript (`UI = f(state)`). Tidak ada bahasa template terpisah; perulangan, kondisional, dan komposisi memakai sintaks JavaScript murni (`.map()`, `ternary`, `&&`).
- **Angular (HTML-Enhanced Declarative Platform)**: Komponen adalah sebuah `class` TypeScript yang terhubung dengan template HTML deklaratif via metadata `@Component`. Mulai Angular v19+, seluruh komponen bersifat **standalone secara default** (properti `standalone: true` otomatis aktif sehingga tidak perlu ditulis lagi), serta menggunakan *built-in control flow* (`@if`, `@for`, `@switch`, `@let`) yang dikompilasi oleh Angular compiler menjadi instruksi DOM yang sangat cepat.

```mermaid
flowchart LR
    P["Parent Component"]
    C["Child Component"]

    P -- "React: Props (data & ref) / Angular: input()" --> C
    C -- "React: Callback Props onSelect() / Angular: output()" --> P
    P -. "React: children / Angular: ng-content slot" .-> C
```

---

## 1. Struktur Komponen, Inputs/Props, Outputs & Two-Way Model

Mari membangun komponen `ProductBadgeCard` yang menerima data produk, menangani aksi klik tambah ke keranjang, dan mendukung mode terpilih.

### Implementasi React 19+

Di React 19, `ref` dapat diteruskan langsung sebagai prop biasa tanpa `forwardRef`.

```tsx
// ProductCard.tsx
import type { ReactNode, Ref } from "react";

export interface ProductSummary {
  id: string;
  name: string;
  priceIDR: number;
  stock: number;
}

interface ProductCardProps {
  product: ProductSummary;
  isSelected?: boolean;
  onAddToCart: (productId: string) => void;
  onSelectedChange?: (selected: boolean) => void;
  badgeSlot?: ReactNode;          // Slot named prop eksplisit
  children?: ReactNode;           // Default slot
  ref?: Ref<HTMLElement>;         // React 19: ref langsung sebagai prop!
}

export function ProductCard({
  product,
  isSelected = false,
  onAddToCart,
  onSelectedChange,
  badgeSlot,
  children,
  ref,
}: ProductCardProps) {
  const isOutOfStock = product.stock === 0;

  return (
    <article
      ref={ref}
      className={isSelected ? "card card--selected" : "card"}
      aria-pressed={isSelected}
    >
      <header className="card__header">
        <h3>{product.name}</h3>
        {badgeSlot}
      </header>

      <div className="card__body">{children}</div>

      <footer className="card__footer">
        <span>Rp {product.priceIDR.toLocaleString("id-ID")}</span>
        <button
          type="button"
          onClick={() => onSelectedChange?.(!isSelected)}
        >
          {isSelected ? "Batal Pilih" : "Pilih"}
        </button>
        <button
          type="button"
          disabled={isOutOfStock}
          onClick={() => onAddToCart(product.id)}
        >
          {isOutOfStock ? "Stok Habis" : "Tambah"}
        </button>
      </footer>
    </article>
  );
}
```

### Implementasi Angular v19+

Di Angular v19+, kita memakai **Signal Inputs** (`input()`, `input.required()`), **Outputs** (`output()`), dan **Model Input** (`model()`) untuk sinkronisasi dua arah yang type-safe.

```typescript
// product-card.component.ts
import { ChangeDetectionStrategy, Component, computed, input, model, output } from "@angular/core";

export interface ProductSummary {
  id: string;
  name: string;
  priceIDR: number;
  stock: number;
}

@Component({
  selector: "app-product-card",
  // Di Angular v19+, standalone: true adalah default dan boleh tidak ditulis
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="card" [class.card--selected]="isSelected()" [attr.aria-pressed]="isSelected()">
      @let p = product();

      <header class="card__header">
        <h3>{{ p.name }}</h3>
        <!-- Named Content Projection -->
        <ng-content select="[slot=badge]" />
      </header>

      <div class="card__body">
        <!-- Default Content Projection -->
        <ng-content />
      </div>

      <footer class="card__footer">
        <span>Rp {{ formattedPrice() }}</span>
        <button type="button" (click)="toggleSelect()">
          {{ isSelected() ? "Batal Pilih" : "Pilih" }}
        </button>
        <button type="button" [disabled]="isOutOfStock()" (click)="addToCart.emit(p.id)">
          {{ isOutOfStock() ? "Stok Habis" : "Tambah" }}
        </button>
      </footer>
    </article>
  `,
})
export class ProductCardComponent {
  readonly product = input.required<ProductSummary>();
  readonly isSelected = model<boolean>(false); // Mendukung [(isSelected)] two-way binding!
  readonly addToCart = output<string>();

  protected readonly isOutOfStock = computed(() => this.product().stock === 0);
  protected readonly formattedPrice = computed(() =>
    this.product().priceIDR.toLocaleString("id-ID")
  );

  protected toggleSelect(): void {
    this.isSelected.update((prev) => !prev);
  }
}
```

---

## 2. Komposisi Konten: Children/Render Props vs Content Projection (`<ng-content>` & `ngTemplateOutlet`)

Keduanya menyediakan cara menyisipkan UI dari Parent ke dalam Child agar komponen tetap fleksibel (*Inversion of Control*):

1. **Default & Multi-Slot Projection**:
   - **React**: `children` untuk slot utama, plus prop bertipe `ReactNode` (misal `headerActions`, `badgeSlot`) untuk slot bernama. Sangat fleksibel karena semua adalah props.
   - **Angular**: `<ng-content />` untuk slot default dan `<ng-content select="[slot=badge]" />` (berbasis CSS selector) untuk multi-slot, serta `<ng-content>Fallback text</ng-content>` (didukung sejak Angular v18+) untuk konten fallback bila parent tidak mengirim apapun.
2. **Parameterized / Dynamic Rendering per Item (misal Custom Row di Table)**:
   - **React**: **Render Prop** (`renderRow={(item, index) => <CustomRow item={item} />}`).
   - **Angular**: **`ng-template` + `ngTemplateOutlet`** dengan `$implicit` context (`let-item`), sehingga parent mengontrol tampilan item sementara child mengontrol looping dan layout tabel.

```html
<!-- Contoh Angular: Parent mengirim template kustom untuk tiap item ke child DataList -->
<app-data-list [items]="products()">
  <ng-template #rowTemplate let-product let-idx="index">
    <div class="custom-row">{{ idx + 1 }}. {{ product.name }}</div>
  </ng-template>
</app-data-list>
```

---

## 3. Conditional Rendering, Loops & Identitas Item (`key` vs `track`)

Mengapa identitas unik item dalam daftar sangat krusial? Tanpa identitas stabil, ketika satu item disisipkan di indeks ke-0, framework terpaksa menghancurkan dan membuat ulang semua node DOM atau salah mengasosiasikan state input di dalam item baris!

### React 19+ (`&&` / Ternary + `.map()` dengan `key`)

```tsx
export function OrderItemList({ items }: { items: ProductSummary[] }) {
  if (items.length === 0) {
    return <p className="empty-state">Keranjang masih kosong.</p>;
  }

  return (
    <ul>
      {items.map((item) => (
        <li key={item.id}>
          <span>{item.name}</span>
          {item.stock > 0 && item.stock < 5 ? (
            <small className="warning">Tersisa {item.stock}</small>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
```

### Angular v19+ (`@if`, `@for ...; track ...`, `@empty`, `@switch`, `@let`)

Angular mewajibkan ekspresi `track` di `@for` pada level compiler (error saat compile jika lupa!), sekaligus menyediakan blok `@empty` bawaan dan variabel kontekstual seperti `$index`, `$first`, `$last`, dan `$even`.

```html
@if (items().length === 0) {
  <p class="empty-state">Keranjang masih kosong.</p>
} @else {
  <ul>
    @for (item of items(); track item.id; let idx = $index) {
      @let isLowStock = item.stock > 0 && item.stock < 5;
      <li>
        <span>{{ idx + 1 }}. {{ item.name }}</span>
        @if (isLowStock) {
          <small class="warning">Tersisa {{ item.stock }}</small>
        }
      </li>
    } @empty {
      <!-- Alternatif lebih bersih jika tidak butuh wrapper <ul> terpisah -->
      <li>Tidak ada item.</li>
    }
  </ul>
}
```

---

## 4. Isolasi Styling: CSS Modules / Tailwind vs `ViewEncapsulation`

| Aspek Styling Komponen | React 19+ | Angular v19+ |
| :--- | :--- | :--- |
| **Mekanisme Scoping** | Tidak ada scoping CSS bawaan di React; tim memakai **CSS Modules** (`Card.module.css` → hash class unik) atau **Tailwind CSS**. | Bawaan di setiap `@Component` via **`ViewEncapsulation.Emulated`** (default): compiler otomatis menambahkan atribut unik (misal `_ngcontent-abc-12`) ke HTML dan selector CSS. |
| **Menargetkan Elemen Host** | Wrapper DOM ditulis eksplisit di JSX (`<article className={styles.card}>`). | Komponen punya elemen custom host (`<app-product-card>`). Gunakan selector `:host` di file CSS komponen untuk menata elemen luarnya. |
| **Native Shadow DOM / Global** | Web Components manual atau global CSS. | `ViewEncapsulation.ShadowDom` (isolasi penuh Shadow DOM) atau `ViewEncapsulation.None` (style bocor global). |

---

## 5. Anti-Pattern (Bad) vs Production Best Practice (Good)

### Kasus 1: Memakai Index Array sebagai `key` / `track` pada List Dinamis & Jebakan `0 && <JSX />`

```tsx
// BAD (React):
// 1. `items.length && <List />` akan merender angka `0` di layar saat items kosong!
// 2. `key={index}` menyebabkan state checkbox/input di dalam item tertukar saat item diurutkan/dihapus.
function CartBad({ items }: { items: ProductSummary[] }) {
  return (
    <div>
      {items.length && items.map((item, index) => (
        <CartRow key={index} item={item} />
      ))}
    </div>
  );
}

// GOOD (React): Paksa kondisi boolean eksplisit + key ID stabil dari domain
function CartGood({ items }: { items: ProductSummary[] }) {
  return (
    <div>
      {items.length > 0 ? (
        items.map((item) => <CartRow key={item.id} item={item} />)
      ) : (
        <EmptyCartState />
      )}
    </div>
  );
}
```

### Kasus 2: Memanggil Method Berat di Template & `track $index` Tanpa Alasan di Angular

```html
<!-- BAD (Angular): Memanggil fungsi yang membuat array baru/perhitungan berat di binding template,
     serta menggunakan `track $index` padahal list bisa di-reorder/filter -->
@for (order of getFilteredOrders(); track $index) {
  <div>{{ calculateTax(order) }}</div>
}

<!-- GOOD (Angular): Gunakan `computed()` Signal yang ter-memoize & `track` dengan ID unik -->
@for (order of filteredOrders(); track order.id) {
  <div>{{ order.formattedTax }}</div>
}
```

---

## 6. Legacy Bridge Note (Untuk Codebase Enterprise Lama)

Saat menghadapi codebase berusia 3–6 tahun, kamu akan menemukan pola berikut:

- **Di React Legacy (v16–v18)**:
  - **Class Components** (`class Card extends React.Component`) dengan `this.props` dan `this.state`.
  - **`React.FC<Props>`** di React <18 yang dulu diam-diam menyertakan `children` secara implisit meskipun komponen tidak memakainya.
  - **`forwardRef((props, ref) => ...)`** yang wajib dipakai sebelum React 19 untuk meneruskan `ref`.
- **Di Angular Legacy (v2–v16)**:
  - **`NgModules`** (`@NgModule({ declarations, imports, exports })`): semua komponen harus didaftarkan dalam modul sebelum dipakai; sulit di-tree-shake per komponen.
  - **Decorator `@Input()` & `@Output() = new EventEmitter()`** sebagai pengganti `input()` dan `output()` Signals.
  - **Structural Directives lama `*ngIf`, `*ngFor="let item of items; trackBy: trackById"`, `[ngSwitch]`** yang membutuhkan import `CommonModule`. Jalankan `ng generate @angular/core:control-flow` untuk migrasi otomatis ke `@if`/`@for`.

---

## 7. Matriks Keputusan Teknis & Trade-off (ADR-Style)

### ADR: Pendekatan Template & API Desain Komponen

| Kriteria | React JSX + Props | Angular Template + Signal I/O | Implikasi Desain |
| :--- | :--- | :--- | :--- |
| **Ekspresivitas Logika UI** | Sangat tinggi (JS penuh, mudah membuat abstraction dinamis & *render props*). | Terstruktur dan terbatas di HTML DSL (`@if`, `@for`, pipes). | **React** lebih luwes untuk UI sangat dinamis (visual canvas/editor), namun berisiko mencampur logika bisnis berat ke dalam JSX jika disiplin tim rendah. **Angular** memaksa pemisahan bersih antara template deklaratif dan logika di class TypeScript. |
| **Kompilasi & Optimasi Template** | Dioptimalkan oleh React Compiler / runtime Fiber diffing. | **Ahead-of-Time (AOT) Template Type Checking** + compiler menghasilkan instruksi DOM langsung saat build. | Kesalahan typo nama properti atau argumen di HTML Angular langsung terdeteksi compiler bahkan sebelum runtime. |
| **Scoping CSS Bawaan** | Tidak ada (harus memilih CSS Modules, Tailwind, dll.). | Bawaan (`ViewEncapsulation.Emulated` default). | Angular memberi isolasi CSS *out-of-the-box*, sementara React menuntut tim menentukan konvensi styling di hari pertama. |

---

## 8. Cek Pemahaman & Mini-Challenge

1. **Bug Hunting React**: Mengapa `{notifications.length && <Badge count={notifications.length} />}` sering menampilkan angka `0` liar di UI React, sementara `@if (notifications().length)` di Angular aman?
2. **Angular v19 Signals I/O**: Kapan kamu sebaiknya memilih `model()` dibandingkan kombinasi `input()` + `output()`?
3. **Mini-Challenge**: Rancang antarmuka komponen `DataCard` di React 19 dan Angular v19+ yang menerima slot `header`, slot `actions` (opsional), dan konten utama, serta mendukung forwarding/akses elemen DOM wrapper untuk keperluan *scroll-into-view*.

---

[Daftar Isi](../README.md) | [← Bab 04: Tooling, Build System & DX](../01-fondasi/04-tooling-build-system-dan-dx.md) | [Bab Berikutnya: Reactivity, Rendering & Lifecycle →](./06-reactivity-rendering-dan-lifecycle.md)
