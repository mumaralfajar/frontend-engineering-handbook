# Modul 05 · Routing & Navigasi

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian I:** Fondasi framework · **Level:** Pemula · **Estimasi:** ±4 jam
> **Prasyarat:** Memahami Standalone Components dan `inject()` (Modul 01–04).

Modul ini memandu Anda membangun arsitektur navigasi modern di Angular 22 berbasis fungsi (`provideRouter`, `withComponentInputBinding()`, dan `withViewTransitions()`), [code splitting](../../../05-lampiran/glosarium.md#code-splitting) dengan `loadComponent`, functional route guards (`CanMatchFn`, `CanDeactivateFn`), serta preloading deterministik lewat `ResolveFn`. Seluruh contoh memakai domain FinCore Portal (`portal.fincore.test`) agar Anda langsung menghadapi pemisahan peran maker-checker (`BR-01`) dan perlindungan data pribadi nasabah (`BR-04`).

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengonfigurasi Angular Router modern di `app.config.ts` memakai `provideRouter`, `withComponentInputBinding()`, dan `withViewTransitions()` dalam mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless) dengan change detection `OnPush`.
2. Menjelaskan urutan eksekusi pipeline navigasi router mulai dari pencocokan URL, pemeriksaan `CanMatchFn`, pengunduhan lazy chunk, eksekusi `ResolveFn`, hingga pelepasan komponen lama via `CanDeactivateFn`.
3. Memecah fitur portal FinCore menjadi chunk JavaScript terpisah menggunakan `loadComponent` atau `loadChildren` untuk menjaga ukuran bundle awal tetap mematuhi [bundle budget](../../../05-lampiran/glosarium.md#bundle-budget).
4. Membedakan peran dan trade-off antara `CanMatchFn`, `CanActivateFn`, `CanActivateChildFn`, dan `CanDeactivateFn` serta menerapkan functional guard dengan `inject()` tanpa boilerplate class.
5. Mengimplementasikan `ResolveFn` yang ringkas dan deterministik untuk memvalidasi parameter rute serta menyediakan data awal sebelum komponen di-render.
6. Menguji navigasi, pengikatan parameter rute ke [signal input](../../../05-lampiran/glosarium.md#signal-input), dan penolakan role guard secara terisolasi menggunakan `RouterTestingHarness` di [Vitest](../../../05-lampiran/glosarium.md#vitest) 5.

---

## Konsep

### Masalah yang diselesaikan

Pada aplikasi operasional perbankan internal seperti FinCore Portal, operator berpindah di antara daftar nasabah CIF, detail nasabah, formulir transfer internal, antrean persetujuan supervisor, dan log audit. Menyimpan halaman aktif di satu Signal atau boolean `activeTab` segera gagal ketika berhadapan dengan operasional harian cabang:

- **URL tidak dapat di-bookmark:** Supervisor yang diminta memeriksa `CIF-1001` tidak dapat menerima tautan langsung `https://portal.fincore.test/customers/CIF-1001`.
- **Tombol Back dan Forward browser rusak:** Teller yang menekan kembali malah keluar dari aplikasi, bukan ke daftar sebelumnya.
- **Semua fitur masuk ke bundle awal:** Impor statis memaksa browser mengunduh kode layar supervisor dan laporan meski pengguna hanya membuka daftar nasabah.
- **Tidak ada kontrol siklus hidup navigasi:** Klik tidak sengaja menghapus draf formulir transfer tanpa peringatan, sementara auditor tetap mengunduh chunk transfer walau menunya disembunyikan.

Angular Router menjadikan URL sebagai sumber kebenaran layar aktif sekaligus mengatur kapan chunk di-download, siapa yang boleh mencocokkan rute, data apa yang disiapkan sebelum render, dan kapan pengguna boleh keluar.

### Arsitektur router modern: `provideRouter` dan fitur berbasis fungsi

Sejak standalone component menjadi default, konfigurasi router tidak lagi dibungkus `NgModule` melalui `RouterModule.forRoot(routes)`. Di Angular 22, Anda mendaftarkan router sebagai provider fungsional di `ApplicationConfig` lewat `provideRouter(routes, ...features)`.

Ada dua keunggulan arsitektural utamanya di production:

1. **Ramah [tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking):** Setiap kapabilitas opsional dikemas sebagai fungsi `with*()`. Fitur yang tidak dipanggil (seperti `withHashLocation()`) tidak ikut masuk ke bundle akhir.
2. **Alami di mode Zoneless:** Guard dan resolver memakai `inject()` tanpa class `@Injectable()`. Bersama `provideZonelessChangeDetection()`, perubahan Signal langsung menjadwalkan pembaruan tampilan tanpa monkey-patching [NgZone / Zone.js](../../../05-lampiran/glosarium.md#ngzone).

| Fitur router | Fungsi utama | Konteks FinCore Portal |
|---|---|---|
| `withComponentInputBinding()` | Mengikat path param, query param, `data`, dan `resolve` ke `input()` | Default agar halaman bebas `ActivatedRoute` |
| `withViewTransitions()` | Transisi halus via View Transitions API browser | Perpindahan daftar ke detail tanpa library tambahan |
| `withPreloading(strategy)` | Mengunduh lazy chunk di latar belakang | Hanya dengan strategi selektif yang menghormati RBAC |
| `withInMemoryScrolling()` | Pemulihan posisi scroll dan anchor scrolling | Daftar mutasi panjang dan dokumen kebijakan |
| `withRouterConfig()` | Mengubah opsi seperti `paramsInheritanceStrategy` | Saat rute anak mewarisi `:cif` induk |
| `withNavigationErrorHandler()` | Menangkap error navigasi global (misalnya chunk gagal) | Telemetry dan pemulihan rilis baru |

### Alur eksekusi navigasi router

Kesalahan paling sering saat belajar routing adalah membayangkan router sebagai pernyataan `switch/case` sederhana yang memetakan string URL ke sebuah komponen. Di balik layar, Angular Router menjalankan pipeline asinkron berlapis dengan urutan yang sangat ketat. Memahami urutan ini krusial agar Anda tidak menempatkan logika yang salah di hook yang salah.

```mermaid
flowchart TD
    A["Pemicu Navigasi (routerLink / navigateByUrl)"] --> B["Parse URL & Terapkan redirectTo"]
    B --> C{"Cek CanMatchFn pada rute kandidat"}
    C -->|"False"| D["Lanjut cari rute kandidat berikutnya"]
    D --> E["Error NG04002 atau rute wildcard"]
    C -->|"UrlTree / RedirectCommand"| F["Batalkan & mulai navigasi baru"]
    C -->|"True"| G["Unduh Lazy Chunk (loadComponent / loadChildren)"]
    G --> H{"Cek CanDeactivateFn (rute lama) & CanActivateFn (rute baru)"}
    H -->|"False"| I["Batalkan navigasi, tetap di rute lama"]
    H -->|"UrlTree / RedirectCommand"| F
    H -->|"True"| J["Jalankan ResolveFn secara paralel"]
    J --> K["Aktifkan Komponen & Bind Input (withComponentInputBinding)"]
    K --> L["Jalankan View Transition & Perbarui URL Browser"]
```

Titik keputusan utama dalam pipeline tersebut:

1. **Pencocokan URL dan redirect:** Router mengurai URL menjadi `UrlTree` dan mencocokkan `routes` dari atas ke bawah (first-match wins). Rute root `path: ''` selalu memerlukan `pathMatch: 'full'` agar tidak cocok dengan setiap URL.
2. **Gerbang `CanMatchFn` sebelum chunk di-download:** Sebelum memanggil dynamic `import()`, router memeriksa `CanMatchFn`. Nilai `false` membuat router mencari kandidat rute berikutnya atau melempar `NG04002` bila tidak ada lagi yang cocok.
3. **Unduhan lazy chunk:** Hanya rute yang lolos `CanMatchFn` yang mengunduh JavaScript-nya, menghemat bandwidth cabang dan mencegah kode fitur terlarang masuk ke cache browser.
4. **Guard keluar dan masuk:** `CanDeactivateFn` memeriksa komponen aktif sebelum dihancurkan, sementara `CanActivateFn` dan `CanActivateChildFn` mengizinkan atau membatalkan masuk ke rute tujuan.
5. **Eksekusi `ResolveFn`:** Seluruh resolver berjalan sebelum aktivasi komponen; `Promise`/`Observable` menahan transisi sampai selesai atau dibelokkan via `RedirectCommand`.
6. **Aktivasi dan input binding:** Komponen dibuat, parameter rute di-bind ke `input()`, lalu tampilan di-render dalam konteks [change detection](../../../05-lampiran/glosarium.md#change-detection) Zoneless.

Pada guard `async`, letakkan semua pemanggilan `inject()` di baris paling atas sebelum `await` pertama agar tetap berada di Angular injection context.

### Pengikatan parameter langsung dengan `withComponentInputBinding()`

Pada aplikasi Angular klasik, membaca parameter `:cif` dari URL `/customers/CIF-1001` memaksa komponen halaman bergantung pada `ActivatedRoute`. Pengembang harus memutuskan apakah memakai `route.snapshot.paramMap.get('cif')` (yang rawan bug stale data saat pengguna berpindah dari `/customers/CIF-1001` langsung ke `/customers/CIF-1002` karena router memakai ulang instance komponen yang sama) atau melakukan subscribe ke `route.paramMap` lalu mengonversinya dengan `toSignal()` atau `async` pipe.

Dengan mengaktifkan `withComponentInputBinding()` pada `provideRouter(...)`, kontrak komponen halaman berubah secara drastis menjadi jauh lebih bersih dan mudah diuji:

```ts
// Tanpa ActivatedRoute: parameter rute langsung menjadi Signal Input
export class CustomerDetailComponent {
  readonly cif = input.required<string>();
  readonly tier = input<string>('PRIORITAS');
}
```

Mengapa pola ini terasa begitu natural di Angular 22?

- **Komponen menjadi agnostik terhadap router:** Saat Anda me-render `CustomerDetailComponent` di unit test biasa atau menggunakannya ulang di dalam panel drawer samping, Anda tidak perlu me-mock `ActivatedRoute` yang kompleks; cukup berikan input `cif`.
- **Reaktif otomatis saat parameter URL berubah:** Ketika teller mengklik tautan dari `/customers/CIF-1001` ke `/customers/CIF-1002`, Angular Router tidak menghancurkan instance komponen. Ia hanya memperbarui nilai Signal `cif()`, sehingga seluruh `computed()` dan ekspresi template di dalamnya langsung di-render ulang secara presisi dalam mode Zoneless `OnPush`.
- **Sumber nilai yang seragam:** Angular memetakan empat sumber data rute ke nama input yang sama menurut urutan prioritas dari tertinggi ke terendah: **data resolver (`resolve`)** → **data statis (`data`)** → **path parameter (`:cif`)** → **query parameter (`?tab=mutasi`)**.

Mengetahui urutan prioritas ini sangat penting. Jika Anda kebetulan memiliki path parameter `:tier` sekaligus resolver bernama `tier`, nilai dari resolver akan menang menimpa path parameter. Jika Anda memiliki `input.required<string>()` untuk query parameter opsional yang tidak selalu ada di URL, Angular akan memberikan `undefined` saat runtime sehingga tipe deklaratif menjadi menyesatkan. Oleh karena itu, gunakan `input.required<T>()` hanya untuk path parameter wajib dan resolver yang selalu mengembalikan nilai, sedangkan untuk query parameter opsional gunakan `input<string | undefined>()` atau beri nilai default seperti `input('ringkasan')`.

Satu hal lagi yang perlu diperhatikan adalah transformasi tipe. Semua nilai dari URL path dan query parameter pada dasarnya bertipe `string`. Jika Anda membutuhkan angka halaman (`?page=2`), Anda dapat memanfaatkan opsi `transform` bawaan Signal input seperti `input(1, { transform: (v) => Number(v) || 1 })` atau memvalidasinya secara terpusat di dalam resolver.

### Code splitting dan lazy loading dengan `loadComponent` serta `loadChildren`

Dalam aplikasi frontend modern, waktu muat awal menentukan produktivitas operator di kantor cabang yang terhubung melalui intranet atau VPN berkapasitas terbatas. [Code splitting](../../../05-lampiran/glosarium.md#code-splitting) memecah hasil kompilasi aplikasi menjadi potongan file kecil (chunks) yang hanya diunduh ketika pengguna benar-benar menuju rute terkait.

Angular 22 menyediakan dua mekanisme lazy loading utama pada definisi rute:

1. **`loadComponent`:** Memuat satu standalone component secara dinamis melalui syntax standard ECMAScript dynamic `import()`. Ini adalah pilihan paling tepat dan ringan untuk halaman tunggal seperti `/customers`, `/customers/:cif`, atau `/transfers`.
2. **`loadChildren`:** Memuat sebuah file array `Routes` terpisah (misalnya `approvals.routes.ts`) ketika sebuah domain fitur memiliki banyak sub-halaman bersarang, guard bersama, atau provider DI khusus fitur (`providers: [...]` di level rute induk).

Perhatikan contoh perbedaan ukuran dan tanggung jawab pada diagram berikut:

```mermaid
flowchart LR
    A["Bundle Awal (main.js)"] --> B["AppComponent + Router Config"]
    B -->|"Klik /customers"| C["Chunk customers.component.js"]
    B -->|"Klik /customers/CIF-1001"| D["Chunk customer-detail.component.js"]
    B -->|"Lolos CanMatchFn"| E["Chunk transfers.component.js"]
    B -->|"Gagal CanMatchFn"| F["Chunk transfers tidak diunduh"]
```

Perbandingan praktis antara tiga strategi pemuatan komponen rute dapat diringkas sebagai berikut:

| Strategi | Dampak ke `main.js` awal | Perilaku unduhan saat runtime | Kapan dipakai |
|---|---|---|---|
| `component: PageComponent` (eager) | Membesar karena seluruh dependency halaman ikut masuk | Tidak ada request chunk tambahan saat navigasi | Hampir dihindari untuk halaman fitur; hanya cocok untuk shell minimal atau halaman error super ringan |
| `loadComponent: () => import(...)` | Tetap kecil; halaman dipecah ke chunk sendiri | Diunduh saat rute pertama kali cocok (lalu di-cache browser) | Default untuk hampir semua halaman fitur standalone |
| `loadChildren: () => import(...)` | Tetap kecil; seluruh sub-rute terisolasi dalam grup chunk | Diunduh saat prefix URL fitur dimasuki | Domain besar dengan sub-rute bersarang dan provider DI khusus fitur |

Selain menjaga beban jaringan, `loadComponent` juga memungkinkan konfigurasi `budgets` pada `angular.json` bekerja sebagai pagar kualitas otomatis di CI. Dalam lab modul ini, budget `initial` dibatasi `maximumWarning: "500kB"` dan `maximumError: "1MB"`. Begitu seseorang tanpa sengaja mengganti `loadComponent` menjadi `component` statis untuk halaman yang berat, pipeline CI akan langsung memberi peringatan sebelum kode tersebut masuk ke branch utama.

### Functional route guards: `CanMatchFn`, `CanActivateFn`, `CanActivateChildFn`, dan `CanDeactivateFn`

Route guard adalah fungsi penjaga gerbang yang mengembalikan keputusan sinkron maupun asinkron (`boolean | UrlTree | RedirectCommand | Observable<...> | Promise<...>`). Di Angular 22, seluruh guard ditulis sebagai fungsi murni bertipe khusus sehingga jauh lebih ringkas dan mudah di-compose dibanding class guard lawas.

Empat jenis guard yang paling sering dipakai di aplikasi operasional seperti FinCore memiliki peran yang berbeda secara fundamental:

| Jenis Guard | Kapan dieksekusi | Mencegah unduhan lazy chunk? | Contoh penggunaan nyata di FinCore |
|---|---|---|---|
| `CanMatchFn` | Paling awal, saat pencocokan URL | **Ya** | Memastikan hanya `TELLER_MAKER` yang dapat mencocokkan dan mengunduh modul `/transfers` |
| `CanActivateFn` | Setelah chunk diunduh, sebelum rute diaktifkan | Tidak | Memeriksa apakah sesi aktif valid atau nasabah berhak melihat detail tertentu |
| `CanActivateChildFn` | Sebelum setiap rute anak di dalam `children` diaktifkan | Tidak (chunk induk sudah diunduh) | Melindungi seluruh sub-rute `/settings/*` dari pengguna tanpa izin administrator |
| `CanDeactivateFn<T>` | Sebelum meninggalkan komponen aktif saat ini | Tidak relevan (sudah aktif) | Mencegah teller menutup form transfer yang masih memiliki draf belum tersimpan |

Salah satu aturan emas yang wajib dipegang setiap engineer Angular adalah: **jika sebuah pembatasan terkait hak akses role atau feature flag, dahulukan `CanMatchFn` dibanding `CanActivateFn`**. Alasannya bukan hanya keamanan tampilan semata, melainkan juga efisiensi dan kebersihan bundle. Dengan `CanActivateFn`, chunk JavaScript halaman terlarang tetap diunduh oleh browser sebelum akhirnya akses ditolak. Bahkan lebih jauh lagi, `CanMatchFn` mendukung skenario multi-definisi rute dengan `path` yang identik: misalnya rute `/dashboard` pertama cocok untuk `SUPERVISOR_CHECKER` (memuat layar antrean persetujuan), sedangkan rute `/dashboard` kedua cocok untuk `TELLER_MAKER` (memuat ringkasan transaksi harian cabang).

> [!NOTE]
> Perlu ditegaskan bahwa **seluruh route guard di sisi client hanyalah penjaga pengalaman pengguna (UX) dan kebersihan chunk, bukan batas keamanan sebenarnya**. Pengguna yang teknis tetap dapat memanggil API backend secara langsung menggunakan curl atau DevTools. Aturan [RBAC](../../../05-lampiran/glosarium.md#rbac), [ABAC](../../../05-lampiran/glosarium.md#abac), dan validasi maker-checker `BR-01` wajib selalu ditegakkan ulang di server pada setiap endpoint API.

Bagaimana dengan nilai kembalian guard ketika akses ditolak? Di Angular modern, Anda memiliki tiga opsi:
- Mengembalikan `false`: navigasi dibatalkan. Pada `CanMatchFn`, jika tidak ada rute cadangan lain yang cocok, router memicu error `NG04002` (seperti yang sengaja diuji pada spec Modul 05 ini). Di aplikasi production, Anda biasanya memasang rute wildcard `path: '**'` atau mengembalikan redirect agar pengguna melihat layar penjelasan yang ramah.
- Mengembalikan `UrlTree` (melalui `inject(Router).createUrlTree(['/customers'])`) atau `new RedirectCommand(urlTree)`: router segera membatalkan navigasi sekarang dan mengalihkan pengguna ke halaman tujuan secara deterministik tanpa merusak riwayat tombol Back. `RedirectCommand` bahkan memungkinkan Anda mengatur `navigationBehaviorOptions` seperti `{ replaceUrl: true }`.
- Menjalankan konfirmasi pada `CanDeactivateFn`: guard ini menerima parameter pertama berupa instance komponen yang sedang aktif (`component`), sehingga Anda bisa langsung membaca Signal publik seperti `component.hasDraft()`. Pada aplikasi nyata, daripada memakai `window.confirm()` bawaan browser yang memblokir main thread dan sulit diuji, praktik terbaiknya adalah menampilkan dialog konfirmasi kustom yang mengembalikan `Promise<boolean>` atau `Observable<boolean>`.

### Preloading data deterministik dengan `ResolveFn`

`ResolveFn<T>` adalah fungsi yang dijalankan router tepat setelah guard mengizinkan akses dan sebelum komponen tujuan di-render. Nilai kembaliannya otomatis ditempatkan di bawah kunci properti `resolve` pada definisi rute dan langsung di-bind ke `input()` komponen apabila `withComponentInputBinding()` aktif.

Kapan `ResolveFn` benar-benar membantu?
- **Validasi format parameter sebelum halaman muncul:** Seperti contoh validasi kode `CIF-1001` sebelum komponen `CustomerDetailComponent` dibuat. Jika parameter URL korup (misalnya `/customers/SALAH`), resolver dapat mengembalikan `RedirectCommand` ke daftar nasabah atau halaman 404 sebelum komponen sempat mencoba me-render data kosong.
- **Metadata ringan dan deterministik:** Menurunkan status tier nasabah (`PRIORITAS` atau `REGULER`), membaca batas limit harian dalam integer Rupiah yang sudah diformat di layer tampilan via `Intl.NumberFormat('id-ID', ...)`, atau menentukan judul halaman dinamis.

Kapan sebaiknya Anda **menghindari** `ResolveFn`?
- **Pemanggilan API lambat atau laporan berat (> 300–500 ms):** Karena Angular menahan aktivasi komponen sampai semua `ResolveFn` selesai, API lambat membuat aplikasi terasa "membeku" saat pengguna mengklik tautan. Untuk data berat tersebut, biarkan navigasi selesai seketika, tampilkan skeleton state atau spinner lokal, lalu ambil data dari dalam komponen memakai `httpResource()` / `resource()` atau service store berbasis Signal.

Berikut contoh pola `ResolveFn` di production yang menggabungkan validasi format, `RedirectCommand`, dan format batas limit dalam integer Rupiah (tanpa floating-point):

```ts
import { inject } from '@angular/core';
import { RedirectCommand, Router, type ResolveFn } from '@angular/router';

export interface TransferLimitSummary {
  readonly cif: string;
  readonly tier: 'PRIORITAS' | 'REGULER';
  readonly dailyLimitIdr: number;
}

const idrFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

export const customerLimitResolver: ResolveFn<TransferLimitSummary> = (route) => {
  const router = inject(Router);
  const cif = route.paramMap.get('cif') ?? '';

  if (!/^CIF-\d{4,}$/.test(cif)) {
    return new RedirectCommand(router.parseUrl('/customers'));
  }

  const tier = cif.endsWith('1') ? 'PRIORITAS' : 'REGULER';
  const dailyLimitIdr = tier === 'PRIORITAS' ? 500_000_000 : 100_000_000;
  // Contoh tampilan: idrFormatter.format(dailyLimitIdr) -> "Rp 500.000.000"
  void idrFormatter;

  return { cif, tier, dailyLimitIdr };
};
```

Perhatikan betapa bersihnya pemisahan tanggung jawab di atas: tidak ada floating-point untuk nominal uang, tidak ada komponen yang dipaksa menangani string `cif` cacat, dan tipe kembalian `TransferLimitSummary` langsung terverifikasi TypeScript 6 strict mode.

### Navigasi transisional dengan `withViewTransitions()` dan aksesibilitas fokus

Dengan menambahkan `withViewTransitions()` pada `provideRouter(...)`, Angular membungkus pembaruan DOM pergantian rute di dalam `document.startViewTransition()` milik browser. Browser mengambil snapshot visual halaman lama dan halaman baru lalu menjalankan transisi silang (cross-fade) halus tanpa library animasi tambahan.

Beberapa detail penting yang perlu Anda perhatikan untuk pengalaman pengguna dan aksesibilitas:
- **Graceful degradation:** Pada browser lama yang belum mendukung View Transitions API, Angular Router secara otomatis melewati animasi dan tetap menukar tampilan secara normal tanpa error.
- **Hormati preferensi pengguna (`prefers-reduced-motion`):** Operator yang mengaktifkan pengurangan gerak pada sistem operasi wajib tetap nyaman. Pastikan CSS global Anda menonaktifkan atau memperpendek durasi animasi transisi view ketika `@media (prefers-reduced-motion: reduce)` aktif.
- **Kejelasan tautan aktif dan fokus keyboard:** Pada bilah navigasi, selalu pasangkan `routerLink` dengan `routerLinkActive` beserta `ariaCurrentWhenActive="page"` agar pembaca layar (screen reader) mengumumkan halaman yang sedang aktif. Dalam aplikasi single-page, saat konten `<router-outlet />` berganti, browser tidak secara otomatis mengembalikan fokus ke awal halaman seperti reload dokumen HTML biasa; memindahkan fokus ke heading utama (`<h1>`) atau menyediakan skip link menuju `<main>` memastikan operator berbasis keyboard tidak tersesat.

### Legacy Bridge Note

Apabila Anda masuk ke codebase enterprise Angular yang sudah berjalan lama (Angular 10–16), Anda pasti akan menemukan pola routing klasik berbasis `NgModule`, decorator, class guard, dan `Zone.js`. Meskipun konsep dasarnya tetap sama, API yang dipakai telah berubah drastis di Angular 22. Memahami jembatan migrasi ini membantu Anda membaca kode lama sekaligus memodernisasinya secara bertahap tanpa menulis ulang seluruh aplikasi sekaligus.

| Aspek routing | Pola legacy (`NgModule` + `Zone.js`) | Pola modern Angular 22 (Signals / Zoneless) |
|---|---|---|
| Registrasi router | `RouterModule.forRoot(routes)` di `AppModule` & `RouterModule.forChild()` di feature module | `provideRouter(routes, withComponentInputBinding(), withViewTransitions())` di `app.config.ts` |
| Lazy loading fitur | `loadChildren: () => import('./x.module').then(m => m.XModule)` | `loadComponent` untuk halaman tunggal atau `loadChildren` ke array `Routes` murni |
| Route guard | Class `@Injectable()` mengimplementasikan `CanActivate` / `CanDeactivate` dengan `constructor` DI | Fungsi murni `CanMatchFn` / `CanActivateFn` / `CanDeactivateFn` memanggil `inject()` |
| Route resolver | Class `@Injectable()` mengimplementasikan `Resolve<T>` | Fungsi murni `ResolveFn<T>` |
| Membaca parameter URL | `constructor(private route: ActivatedRoute)` + `paramMap.subscribe(...)` | `withComponentInputBinding()` + `input.required<string>()` / `input<string>()` |
| Pengujian router | `RouterTestingModule.withRoutes(routes)` di Karma/Jasmine | `provideRouter(routes, ...)` + `RouterTestingHarness` di Vitest 5 |

Lihat betapa jauhnya pengurangan boilerplate ketika sebuah class guard lama dimigrasikan ke functional guard:

```ts
// Legacy (Angular lama): class guard dengan interface & constructor DI
@Injectable({ providedIn: 'root' })
export class MakerOnlyGuard implements CanActivate {
  constructor(private readonly roleSvc: PortalRoleService) {}

  canActivate(): boolean {
    return this.roleSvc.currentRole() === 'TELLER_MAKER';
  }
}

// Modern (Angular 22): functional CanMatchFn tanpa class boilerplate
export const makerOnlyGuard: CanMatchFn = () => {
  const roleSvc = inject(PortalRoleService);
  return roleSvc.currentRole() === 'TELLER_MAKER';
};
```

Tips migrasi bertahap yang aman: Angular 22 tetap kompatibel dengan `CanMatchFn` baru di dalam array `routes` fitur yang masih di-load oleh modul lama. Anda bisa mulai mengonversi guard dan resolver satu per satu menjadi fungsi murni terlebih dahulu, memigrasikan `loadChildren` menuju file `.routes.ts` standalone, lalu terakhir menghapus `AppModule` dan berpindah penuh ke `bootstrapApplication` + `provideRouter`. Dengan demikian, setiap pull request tetap kecil, terisolasi, dan mudah diuji di CI.

---

## Praktik

Pada bagian ini kita menelusuri implementasi nyata di dalam folder [`./kode/`](kode/README.md). Proyek ini menjalankan Angular 22.3.3, TypeScript 6.0.3 dengan `strictTemplates: true`, `provideZonelessChangeDetection()`, dan Vitest 5.1.2 melalui `@angular/build:unit-test`.

### Langkah 1 · Bootstrap aplikasi dan konfigurasi `provideRouter`

Titik masuk aplikasi memanggil `bootstrapApplication` dengan `appConfig` tanpa membutuhkan `AppModule`. Seluruh konfigurasi router berada pada satu file terpusat sehingga fitur apa pun yang diaktifkan mudah diaudit.

```ts
// File: src/main.ts
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

bootstrapApplication(AppComponent, appConfig).catch((err) => console.error(err));
```

Di `src/app/app.config.ts`, kita mengaktifkan mode Zoneless dan mendaftarkan router lengkap dengan dua fitur komposisional: `withComponentInputBinding()` dan `withViewTransitions()`.

```ts
// File: src/app/app.config.ts
import {
  type ApplicationConfig,
  provideZonelessChangeDetection,
} from '@angular/core';
import {
  provideRouter,
  withComponentInputBinding,
  withViewTransitions,
} from '@angular/router';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideRouter(routes, withComponentInputBinding(), withViewTransitions()),
  ],
};
```

Perhatikan bahwa baik `provideZonelessChangeDetection()` maupun `provideRouter(...)` berjalan sebagai `EnvironmentProviders`. Anda tidak lagi mengimpor `Zone.js` di mana pun pada proyek ini.

### Langkah 2 · Menyediakan state role berbasis Signal

Untuk menyimulasikan kontrol akses operasional FinCore Portal, kita membuat service singleton yang menyimpan peran aktif pengguna dalam bentuk Signal writable. Service ini nantinya di-inject langsung dari dalam functional guard `CanMatchFn`.

```ts
// File: src/app/portal-role.service.ts
import { Injectable, signal } from '@angular/core';

export type PortalRole = 'TELLER_MAKER' | 'SUPERVISOR_CHECKER' | 'AUDITOR_READONLY';

@Injectable({ providedIn: 'root' })
export class PortalRoleService {
  readonly currentRole = signal<PortalRole>('TELLER_MAKER');
}
```

Penggunaan union type `'TELLER_MAKER' | 'SUPERVISOR_CHECKER' | 'AUDITOR_READONLY'` mencegah typo string peran saat guard atau test mengubah peran aktif.

### Langkah 3 · Mendefinisikan rute lazy, functional guards, dan resolver

Seluruh definisi rute, guard, dan resolver dikumpulkan secara eksplisit di `src/app/app.routes.ts`. Perhatikan penggunaan `import type` untuk `TransfersComponent` agar bundler tidak menarik kode komponen transfer ke chunk utama `main.js` hanya karena tipe parameter generic pada `CanDeactivateFn<TransfersComponent>`.

```ts
// File: src/app/app.routes.ts
import { inject } from '@angular/core';
import type {
  CanDeactivateFn,
  CanMatchFn,
  ResolveFn,
  Routes,
} from '@angular/router';
import { PortalRoleService } from './portal-role.service';
import type { TransfersComponent } from './transfers.component';

export const makerOnlyGuard: CanMatchFn = () => {
  const roleSvc = inject(PortalRoleService);
  return roleSvc.currentRole() === 'TELLER_MAKER';
};

export const draftGuard: CanDeactivateFn<TransfersComponent> = (component) => {
  if (!component.hasDraft()) return true;
  return false;
};

export const tierResolver: ResolveFn<string> = (route) => {
  const cif = route.paramMap.get('cif') ?? '';
  return cif.endsWith('1') ? 'PRIORITAS' : 'REGULER';
};

export const routes: Routes = [
  { path: '', redirectTo: 'customers', pathMatch: 'full' },
  {
    path: 'customers',
    loadComponent: () =>
      import('./customers.component').then((m) => m.CustomersComponent),
  },
  {
    path: 'customers/:cif',
    resolve: { tier: tierResolver },
    loadComponent: () =>
      import('./customer-detail.component').then((m) => m.CustomerDetailComponent),
  },
  {
    path: 'transfers',
    canMatch: [makerOnlyGuard],
    canDeactivate: [draftGuard],
    loadComponent: () =>
      import('./transfers.component').then((m) => m.TransfersComponent),
  },
];
```

Tiga detail penting patut Anda catat di sini:
- `makerOnlyGuard` dipasang pada `canMatch`, bukan `canActivate`, agar pengguna dengan role `AUDITOR_READONLY` tidak pernah memicu unduhan chunk `transfers.component`.
- `draftGuard` bersifat generic terhadap `TransfersComponent` sehingga `component.hasDraft()` diperiksa secara ketat oleh TypeScript compiler.
- Seluruh tiga rute fitur memakai `loadComponent` sehingga hanya kerangka shell navigasi yang masuk ke bundle awal.

### Langkah 4 · Membangun shell navigasi dan halaman fitur `OnPush`

Komponen root hanya mendeklarasikan bilah navigasi semantik dan slot `<router-outlet />` untuk me-render komponen halaman yang sedang aktif.

```ts
// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';

@Component({
  selector: 'fc-root',
  imports: [RouterOutlet, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <nav aria-label="Navigasi FinCore">
        <a routerLink="/customers">Nasabah</a> |
        <a routerLink="/transfers">Transfer</a>
      </nav>
      <router-outlet />
    </main>
  `,
})
export class AppComponent {}
```

Halaman daftar nasabah memakai `routerLink` statis menuju detail `CIF-1001`.

```ts
// File: src/app/customers.component.ts
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'fc-customers-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section>
      <h2>Daftar Nasabah CIF</h2>
      <a routerLink="/customers/CIF-1001">Buka CIF-1001</a>
    </section>
  `,
})
export class CustomersComponent {}
```

Halaman detail nasabah menerima baik parameter `:cif` dari URL maupun hasil `tierResolver` langsung melalui Signal input tanpa menyuntikkan `ActivatedRoute`.

```ts
// File: src/app/customer-detail.component.ts
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'fc-customer-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section>
      <h2 data-testid="cif-heading">Detail CIF: {{ cif() }}</h2>
      <p data-testid="resolved-tier">Tier Nasabah: {{ tier() }}</p>
    </section>
  `,
})
export class CustomerDetailComponent {
  readonly cif = input.required<string>();
  readonly tier = input<string>('PRIORITAS');
}
```

Halaman transfer menyimpan status draf dalam Signal lokal `hasDraft` yang nantinya dibaca oleh `draftGuard` saat operator hendak berpindah rute.

```ts
// File: src/app/transfers.component.ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

@Component({
  selector: 'fc-transfers-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section>
      <h2 data-testid="transfers-heading">Transfer Internal FinCore</h2>
      <p>Status draft: {{ hasDraft() ? 'Belum disimpan' : 'Bersih' }}</p>
    </section>
  `,
})
export class TransfersComponent {
  readonly hasDraft = signal(false);
}
```

### Langkah 5 · Menguji routing dengan `RouterTestingHarness` di Vitest 5

Menguji routing tidak lagi membutuhkan setup `RouterTestingModule` lawas. Angular menyediakan `RouterTestingHarness` yang benar-benar menjalankan siklus hidup router penuh—termasuk `CanMatchFn`, dynamic import `loadComponent`, `ResolveFn`, dan pengikatan input komponen—di dalam lingkungan test Zoneless.

```ts
// File: src/app/app.component.spec.ts
import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import {
  provideRouter,
  withComponentInputBinding,
} from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { describe, expect, it } from 'vitest';
import { routes } from './app.routes';
import { PortalRoleService } from './portal-role.service';

describe('Modul 05 — Functional Guards, ResolveFn & ComponentInputBinding', () => {
  it('mengikat :cif + resolved tier ke input komponen dan menegakkan CanMatchFn role guard', async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter(routes, withComponentInputBinding()),
      ],
    }).compileComponents();

    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/customers/CIF-1001');

    expect(
      harness.routeNativeElement?.querySelector('[data-testid="cif-heading"]')?.textContent
    ).toContain('CIF-1001');
    expect(
      harness.routeNativeElement?.querySelector('[data-testid="resolved-tier"]')?.textContent
    ).toContain('PRIORITAS');

    const roleSvc = TestBed.inject(PortalRoleService);
    roleSvc.currentRole.set('AUDITOR_READONLY');
    await expect(harness.navigateByUrl('/transfers')).rejects.toThrow(
      /NG04002|Cannot match/
    );
  });
});
```

### Menjalankan dan menguji

Buka terminal PowerShell dari root repository atau langsung dari folder `kode/` modul ini, lalu jalankan perintah berikut:

```powershell
cd 03-angular/bagian-1-fondasi-framework/05-routing-dan-navigasi/kode
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Skrip `uji.ps1` memverifikasi versi Node.js (`>= 26`) dan pnpm (`>= 10`), menjalankan build production (`ng build`), typecheck ketat (`tsc --noEmit`), test `RouterTestingHarness` di Vitest 5, seluruh test `solusi/latihan-1..4`, header `// File:` di setiap berkas, encoding bebas UTF-8 BOM, kelengkapan `pnpm-lock.yaml`, serta keberadaan `loadComponent`, `CanMatchFn`, dan `withComponentInputBinding`. Keluaran yang diharapkan kurang lebih sebagai berikut:

```text
=== Menguji Modul 05 Angular 22 · Routing & Navigasi ===
LULUS  [1/7] Node.js v26.x dan pnpm 10.x
LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] provideRouter, loadComponent, CanMatchFn & ResolveFn terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 05 Angular).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Gunakan `CanMatchFn` untuk rute berbasis role (`SUPERVISOR_CHECKER` vs `TELLER_MAKER`) agar kode modul sensitif tidak pernah dimuat oleh role yang tidak berhak, dan selalu lengkapi dengan validasi ulang otorisasi serta aturan maker-checker (`BR-01`) di backend pada setiap API request.

Beberapa konvensi operasional yang menjaga arsitektur routing tetap aman, cepat, dan mudah dipelihara saat tim berkembang:

- **Dilarang menaruh PII di URL path maupun query string (`BR-04` / [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp)):** Jangan pernah merancang rute seperti `/customers?nik=3201...&name=Budi`. URL tersimpan di riwayat browser, proxy reverse log, server access log, dan header `Referer`. Gunakan identifier buram seperti `CIF-1001` atau UUID acak, lalu ambil atribut sensitif dari backend terautentikasi dengan masking tampilan.
- **Gunakan `import type` saat merujuk tipe komponen di file rute:** Seperti yang diterapkan di `src/app/app.routes.ts` untuk `CanDeactivateFn<TransfersComponent>`, impor nilai biasa akan merusak code splitting karena bundler menganggap komponen tujuan sudah terpakai secara statis oleh bundle utama.
- **Jaga konsistensi `title` rute untuk tab browser dan screen reader:** Manfaatkan properti `title` bawaan `Route` (atau `TitleStrategy` kustom) agar setiap layar FinCore menampilkan judul deskriptif seperti `Detail Nasabah | FinCore Portal`, bukan judul statis yang sama di semua tab.
- **Tegakkan `budgets` di `angular.json` sebagai gerbang CI:** Pantau ukuran chunk `initial` (target di bawah `500kB`) dan `anyComponentStyle` agar penambahan dependency besar di root component atau rute eager segera tertangkap sebelum masuk rilis production.
- **Pisahkan file `.routes.ts` per domain fitur:** Begitu aplikasi tumbuh melewati 10–15 rute, pecah `app.routes.ts` menjadi `customers.routes.ts`, `transfers.routes.ts`, dan `approvals.routes.ts` yang dihubungkan melalui `loadChildren`. Setiap file rute tetap pendek, fokus, dan mudah ditinjau oleh pemilik domainnya.
- **Berikan fallback rute wildcard dan error handler navigasi:** Pastikan selalu ada rute `path: '**'` yang me-render halaman "Halaman tidak ditemukan" yang ramah dan tautan kembali ke rute beranda sesuai peran pengguna, bukan membiarkan navigasi berhenti di layar kosong dengan error konsol `NG04002`.
- **Tangani perubahan chunk setelah deploy baru:** Ketika rilis baru di-deploy ke server, pengguna yang masih membuka tab lama bisa gagal mengunduh hash chunk sebelumnya (`ChunkLoadError`). Pasangkan `withNavigationErrorHandler()` untuk mendeteksi kegagalan pemuatan chunk dan menawarkan reload aman satu kali.
- **Lengkapi link navigasi aktif dengan atribut aksesibilitas:** Gunakan `routerLinkActive="is-active"` bersama `ariaCurrentWhenActive="page"` pada `<nav>` agar status halaman aktif bukan hanya dibedakan lewat warna visual semata, tetapi juga terdeteksi oleh screen reader sesuai standar WCAG AA.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Mengimpor komponen tujuan langsung di array `routes` (`component: TransfersComponent`) alih-alih memakai `loadComponent: () => import(...)` membuat seluruh layar portal ikut terbungkus ke dalam `main.js` awal, merusak [bundle budget](../../../05-lampiran/glosarium.md#bundle-budget) dan memperlambat waktu muat pertama seluruh operator cabang.

Berikut empat kesalahan nyata yang paling sering terjadi saat membangun dan men-debug Angular Router di tim frontend:

### 1. Impor komponen fitur secara eager di `app.routes.ts`

**Kode salah:**
```ts
import { TransfersComponent } from './transfers.component';

export const routes: Routes = [
  { path: 'transfers', component: TransfersComponent },
];
```

**Akibatnya:** Seluruh template, logika validasi, dan library pihak ketiga yang hanya dipakai di layar transfer langsung membebani bundle awal `main.js`. Auditor yang hanya membaca daftar nasabah tetap harus mengunduh kode halaman transfer, dan batas budget CI mudah jebol saat jumlah fitur bertambah.

**Kode benar:**
```ts
export const routes: Routes = [
  {
    path: 'transfers',
    loadComponent: () =>
      import('./transfers.component').then((m) => m.TransfersComponent),
  },
];
```

### 2. Menggunakan `CanActivateFn` untuk membatasi role dan menganggapnya sebagai keamanan penuh

**Kode salah:**
```ts
// File rute: memakai canActivate sehingga chunk tetap diunduh oleh AUDITOR_READONLY
{
  path: 'approvals',
  canActivate: [checkerOnlyGuard],
  loadComponent: () =>
    import('./approvals.component').then((m) => m.ApprovalsComponent),
}
```

**Akibatnya:** Ketika pengguna ber-role `AUDITOR_READONLY` membuka `/approvals`, browser tetap mengunduh chunk `approvals.component.js` berisi teks label internal dan struktur endpoint UI sebelum guard menolak aktivasi. Lebih berbahaya lagi bila developer melupakan validasi role yang sama di sisi backend karena merasa sudah ada guard di Angular.

**Kode benar:**
```ts
{
  path: 'approvals',
  canMatch: [checkerOnlyGuard],
  loadComponent: () =>
    import('./approvals.component').then((m) => m.ApprovalsComponent),
}
```

Tetap wajibkan server memvalidasi ulang sesi dan role pada setiap pemanggilan API di balik halaman persetujuan tersebut.

### 3. Mengambil data API lambat atau melempar error mentah tanpa penanganan di `ResolveFn`

**Kode salah:**
```ts
export const historyResolver: ResolveFn<Mutation[]> = async (route) => {
  const cif = route.paramMap.get('cif') ?? '';
  // Jika API butuh 3 detik atau melempar HTTP 500, UI seolah membeku lalu gagal navigasi
  return await fetch(`https://api.fincore.test/customers/${cif}/mutations`).then((r) =>
    r.json()
  );
};
```

**Akibatnya:** Selama request belum selesai, pengguna melihat tombol yang diklik seolah tidak merespons apa pun. Ketika parameter CIF tidak valid atau API mengembalikan error, navigasi gagal tanpa tujuan fallback yang jelas dan tidak ada loading state lokal yang memberi umpan balik.

**Kode benar:**
```ts
export const cifSummaryResolver: ResolveFn<{ cif: string; tier: 'PRIORITAS' | 'REGULER' }> = (
  route
) => {
  const router = inject(Router);
  const cif = route.paramMap.get('cif') ?? '';
  if (!/^CIF-\d{4,}$/.test(cif)) {
    return new RedirectCommand(router.parseUrl('/customers'));
  }
  return { cif, tier: cif.endsWith('1') ? 'PRIORITAS' : 'REGULER' };
};
```

Gunakan resolver untuk validasi dan metadata ringan yang cepat; muat daftar mutasi besar secara asinkron di dalam komponen dengan indikator loading yang jelas.

### 4. Membaca `route.snapshot.paramMap` sekali saja di komponen yang di-reuse

**Kode salah:**
```ts
export class CustomerDetailComponent {
  private readonly route = inject(ActivatedRoute);
  // Hanya dievaluasi sekali saat instance komponen dibuat!
  readonly cif = this.route.snapshot.paramMap.get('cif') ?? '';
}
```

**Akibatnya:** Saat teller berpindah dari `/customers/CIF-1001` langsung ke `/customers/CIF-1002` melalui tautan sidebar "Nasabah Terkait", Angular Router menggunakan ulang instance `CustomerDetailComponent` yang sama. Properti `cif` tetap menampilkan `CIF-1001` (stale data)—risiko operasional fatal pada aplikasi perbankan karena teller bisa membaca atau mengajukan tindakan pada nasabah yang keliru!

**Kode benar:**
```ts
export class CustomerDetailComponent {
  // Otomatis reaktif saat :cif berubah karena withComponentInputBinding() aktif
  readonly cif = input.required<string>();
}
```

Selain menghilangkan bug stale data, pola ini juga kompatibel langsung dengan change detection `OnPush` dan eksekusi Zoneless.

---

## Di dunia nyata

Pada sistem operasional perbankan dan ERP internal seperti FinCore Portal (`portal.fincore.test`), routing bukan sekadar urusan mengganti tampilan layar, melainkan bagian langsung dari tata kelola risiko dan efisiensi operasional cabang:

- **Pemisahan tegas tugas maker-checker (`BR-01`):** Tim operasional cabang dibagi menjadi `TELLER_MAKER` (yang menyusun instruksi transfer hingga batas nominal harian misalnya `Rp 500.000.000` untuk nasabah prioritas), `SUPERVISOR_CHECKER` (yang meninjau dan menyetujui instruksi tersebut tanpa pernah bisa menyetujui buatannya sendiri), dan `AUDITOR_READONLY` (yang menelusuri jejak audit tanpa akses mutasi). Memasang `CanMatchFn` pada rute `/transfers` dan `/approvals` memastikan browser setiap peran hanya memuat chunk fitur relevan, mengurangi permukaan informasi yang terekspos sekaligus menekan ukuran cache browser di komputer cabang berspesifikasi terbatas.
- **Perlindungan draf formulir transaksi panjang:** Seorang teller yang tengah merekonsiliasi koreksi jurnal dengan 15 baris akun sangat rentan kehilangan seluruh ketikan akibat klik tidak sengaja pada tautan sidebar atau pintasan keyboard. `CanDeactivateFn` bertindak sebagai sabuk pengaman otomatis yang memeriksa `hasDraft()` sebelum mengizinkan transisi rute keluar dari halaman formulir.
- **Kepatuhan audit trail dan larangan PII di URL (`BR-04`):** Sesuai prinsip perlindungan data pribadi, rute detail nasabah selalu memakai kode opaque seperti `/customers/CIF-1001` alih-alih NIK 16 digit atau nomor rekening penuh. Dengan demikian, catatan URL di access log gateway `portal.fincore.test` maupun telemetry observabilitas tetap berguna untuk pelacakan insiden tanpa membocorkan data pribadi sensitif.
- **Stabilitas nominal dan performa jaringan cabang:** Di kantor cabang luar kota dengan latensi VPN tinggi, code splitting lewat `loadComponent` menjaga shell awal tetap ringan saat pembukaan sesi pagi hari, sedangkan batas limit yang diformat dari integer Rupiah menggunakan `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` memastikan tidak ada anomali pembulatan desimal saat supervisor memeriksa rincian batas transaksi antar-halaman.

---

## Latihan

Seluruh latihan mandiri memiliki paket proyek terisolasi beserta kunci jawaban dan pengujian Vitest 5 di dalam subfolder [`./solusi/`](solusi/). Kerjakan logikanya terlebih dahulu sebelum membuka solusi pembanding.

1. **`[Dasar]` Latihan 1 — Functional Guard Role `CanMatchFn` (`solusi/latihan-1/`):**
   Implementasikan fungsi murni `canMatchRole(requiredRole, currentRole)` di `src/role-guard.ts` yang menjadi inti logika `CanMatchFn` untuk menyaring akses rute per role FinCore (`TELLER_MAKER`, `SUPERVISOR_CHECKER`, `AUDITOR_READONLY`).
   - *Kriteria selesai:* `pnpm run typecheck && pnpm test` di dalam `solusi/latihan-1/` lulus seluruhnya, mengembalikan `true` hanya ketika `requiredRole === currentRole` dan `false` untuk kombinasi role berbeda.

2. **`[Dasar]` Latihan 2 — Guard Draft Belum Tersimpan `CanDeactivateFn` (`solusi/latihan-2/`):**
   Implementasikan fungsi `confirmLeaveWithDraft(hasDraft, confirmFn)` di `src/draft-guard.ts` yang langsung mengizinkan keluar saat form bersih dan hanya memanggil `confirmFn` bila masih ada perubahan draf belum tersimpan.
   - *Kriteria selesai:* `pnpm run typecheck && pnpm test` di dalam `solusi/latihan-2/` lulus seluruhnya, memverifikasi tiga skenario (`hasDraft: false` langsung `true` tanpa menolak navigasi, `hasDraft: true` + `confirmFn: false` menghasilkan `false`, dan `hasDraft: true` + `confirmFn: true` menghasilkan `true`).

3. **`[Menengah]` Latihan 3 — Resolver Parameter CIF (`solusi/latihan-3/`):**
   Implementasikan `resolveCifSummary(cif)` di `src/cif-resolver.ts` yang memvalidasi format kode nasabah memakai pola `/^CIF-\d{4,}$/`, melempar error deskriptif bila format tidak valid, serta memetakan tier `'PRIORITAS'` untuk kode berakhiran `'1'` dan `'REGULER'` untuk lainnya.
   - *Kriteria selesai:* `pnpm run typecheck && pnpm test` di dalam `solusi/latihan-3/` lulus seluruhnya, mengembalikan `{ cif: 'CIF-1001', tier: 'PRIORITAS' }` untuk input valid dan melempar error berpesan `/Format CIF/` untuk input tidak valid seperti `'BAD'`.

4. **`[Tantangan]` Latihan 4 — Audit Lazy Loading Rute (`solusi/latihan-4/`):**
   Implementasikan fungsi pemeriksa arsitektur `auditLazyRoutes(routes)` di `src/lazy-audit.ts` yang menerima array objek bertipe `RouteLike` dan mengembalikan daftar `path` dari seluruh rute fitur (bukan `redirectTo`) yang tidak menggunakan `loadComponent` maupun `loadChildren`.
   - *Kriteria selesai:* `pnpm run typecheck && pnpm test` di dalam `solusi/latihan-4/` lulus seluruhnya, mengabaikan rute redirect (`redirectTo`) dan rute lazy (`loadComponent` / `loadChildren`), serta melaporkan tepat `['eager-page']` untuk rute yang diimpor statis.

---

## Ringkasan

- `provideRouter(routes, withComponentInputBinding(), withViewTransitions())` menggantikan `RouterModule.forRoot()` dengan konfigurasi berbasis fungsi yang tree-shakable dan selaras dengan mode Zoneless Angular 22.
- Pipeline navigasi berjalan berurutan: pencocokan URL & redirect → `CanMatchFn` → unduhan lazy chunk → `CanDeactivateFn` & `CanActivateFn` → `ResolveFn` → aktivasi komponen & input binding → view transition.
- `withComponentInputBinding()` mengikat parameter URL, query parameter, data statis, dan hasil resolver langsung ke `input()` / `input.required()`, menghilangkan ketergantungan wajib pada `ActivatedRoute` sekaligus mencegah bug stale data saat komponen di-reuse.
- Selalu prioritaskan `loadComponent` (atau `loadChildren` untuk sub-fitur besar) dan gunakan `import type` saat merujuk tipe komponen di file rute agar budget bundle awal tetap terjaga.
- Dahulukan `CanMatchFn` dibanding `CanActivateFn` untuk pemisahan rute berbasis role supaya chunk fitur terlarang tidak diunduh, dan ingat bahwa seluruh guard client wajib dilengkapi validasi ulang di backend.
- Jaga `ResolveFn` tetap ringan dan deterministik; pindahkan fetch API lambat ke dalam komponen dengan indikator loading lokal, serta jangan pernah meletakkan PII seperti NIK atau nomor rekening di URL.
- `RouterTestingHarness` di Vitest 5 memungkinkan Anda menguji navigasi, pengikatan input, resolver, dan penolakan guard secara utuh tanpa `RouterTestingModule` legacy.

---

## Referensi resmi

- [Angular Docs: Routing & Navigation Guide](https://angular.dev/guide/routing)
- [Angular Docs: Common Routing Tasks & Component Input Binding](https://angular.dev/guide/routing/common-router-tasks)
- [Angular Docs: Control Access to Routes with Guards](https://angular.dev/guide/routing/route-guards)
- [Angular Docs: Data Resolvers](https://angular.dev/guide/routing/data-resolvers)
- [MDN Web Docs: View Transitions API](https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API)
- [Vitest Documentation](https://vitest.dev/guide/)

---

## Checkpoint capstone

- [x] Portal FinCore memakai `provideRouter` dengan lazy routing `loadComponent`, `withComponentInputBinding()`, dan `CanDeactivateFn` pada [Capstone FinCore Portal Milestone M1](../../capstone-fincore-portal/README.md).
- [x] Pemisahan role `TELLER_MAKER` vs `AUDITOR_READONLY` pada rute `/transfers` sudah ditegakkan dengan `CanMatchFn` dan teruji di `RouterTestingHarness` (Vitest 5).
- [ ] Integrasi rute wildcard `path: '**'`, `TitleStrategy` dinamis, serta dialog konfirmasi draf kustom tanpa blocking browser siap dilanjutkan pada milestone berikutnya di [Capstone FinCore Portal](../../capstone-fincore-portal/README.md).

---

**Navigasi:** [← Modul 04: Dependency Sharing & Code Reuse](../04-dependency-sharing-dan-code-reuse/README.md) · [Modul 06: Forms & Validasi Kompleks →](../06-forms-dan-validasi-kompleks/README.md) · [Silabus](../../../SILABUS.md)
