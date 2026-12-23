# Modul 29 · Migrasi Angular Klasik (NgModules / Zone.js → Standalone / Signals / Zoneless)

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian VI:** Integrasi & topik khusus · **Level:** Lanjut · **Estimasi:** ±4 jam
>
> **Prasyarat:** Menguasai [Standalone component](../../../05-lampiran/glosarium.md#standalone-component), [Signal](../../../05-lampiran/glosarium.md#signal), dan mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless) dari Modul 01–04.

Modul ini memandu Anda merancang dan mengeksekusi migrasi inkremental aplikasi Angular klasik berbasis `NgModule` dan [NgZone / Zone.js](../../../05-lampiran/glosarium.md#ngzone) menuju arsitektur Angular 22 berbasis [Standalone component](../../../05-lampiran/glosarium.md#standalone-component), [Signal input](../../../05-lampiran/glosarium.md#signal-input), control flow `@if`/`@for`, TypeScript 6.0 strict, serta [Zoneless](../../../05-lampiran/glosarium.md#zoneless). Pendekatan yang dipakai menjaga operasional portal back-office seperti **FinCore Portal** tetap dapat merilis fitur bisnis setiap sprint tanpa mengambil risiko big-bang rewrite yang berpotensi menghentikan layanan operasional.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Menjelaskan perubahan arsitektural dari [change detection](../../../05-lampiran/glosarium.md#change-detection) global berbasis [NgZone / Zone.js](../../../05-lampiran/glosarium.md#ngzone) menuju penjadwalan perubahan lokal berbasis [Signal](../../../05-lampiran/glosarium.md#signal) dan `provideZonelessChangeDetection()`.
2. Merancang peta peningkatan versi mayor bertahap dari Angular v16–v18 menuju Angular v22 beserta strategi koeksistensi hibrid antara `NgModule` lama dan arsitektur Standalone baru.
3. Menjalankan urutan schematic migrasi resmi Angular CLI (`standalone`, `control-flow`, `inject`, dan `signal-input-migration`) secara disiplin per domain fitur dan per pull request.
4. Mengubah pola legacy di codebase enterprise—meliputi `*ngIf`/`*ngFor`, nested `subscribe()` RxJS, untyped `FormGroup`, serta komponen Angular Material/CDK v14 legacy—menjadi pola Angular 22 yang aman tipe dan deterministik.
5. Mengonfigurasi dan menguji aplikasi Zoneless menggunakan [Vitest](../../../05-lampiran/glosarium.md#vitest) 5, `TestBed`, serta skrip verifikasi otomatis guna menjaga keutuhan aturan maker-checker (`BR-01`) dan perlindungan data pribadi (`BR-04`).
6. Men-debug gejala klasik pasca-penghapusan `zone.js`, seperti tampilan DOM yang tidak ikut terbarui setelah callback asinkron eksternal, serta menegakkan gerbang mutu migrasi di pipeline CI.

## Konsep

### Masalah yang diselesaikan

Portal operasional perbankan internal seperti FinCore Portal (berjalan di ekosistem `*.fincore.test`) jarang lahir sebagai proyek baru. Dalam praktik industri, aplikasi enterprise tersebut biasanya telah beroperasi lima hingga delapan tahun, tumbuh melintasi beberapa generasi Angular—mulai dari era v12–v15 yang bertumpu pada `NgModule` raksasa, `Zone.js`, `*ngIf`/`*ngFor`, nested `subscribe()` RxJS, `FormGroup` tidak bertipe, hingga Angular Material/CDK v14 legacy. Sementara itu, tim tetap harus merilis perubahan kepatuhan regulasi, alur persetujuan maker-checker (`BR-01`), dan pencatatan audit trail PII (`BR-04`) sesuai jadwal kuartalan.

Ketika tim dihadapkan pada kesenjangan antara codebase lama dan standar modern Angular 22, godaan terbesar adalah mengumumkan proyek rewrite total selama enam bulan dengan membekukan pengembangan fitur baru. Pengalaman industri menunjukkan pola tersebut hampir selalu tersandung masalah yang sama: pengetahuan bisnis implisit yang tersembunyi di dalam validator, guard, atau interceptor lama hilang saat ditulis ulang; perubahan kebutuhan bisnis memaksa tim memelihara dua aplikasi sekaligus; dan tanggal cutover terus bergeser karena pengujian regresi membesar secara eksponensial.

Di sisi lain, mempertahankan arsitektur klasik tanpa rencana keluar juga menyimpan biaya tersembunyi yang makin mahal setiap tahun:

- **Ukuran bundle awal membengkak** karena `NgModule` besar menyatukan puluhan komponen dan pipe yang tidak selalu dibutuhkan rute pertama, sekaligus menyeret `zone.js` ke jalur kritis eksekusi browser.
- **Performa UI sulit diprediksi** karena monkey-patching `Zone.js` memicu siklus pemeriksaan pohon komponen secara global setiap kali terjadi timer, promise, atau listener event, bahkan ketika data bisnis tidak berubah sama sekali.
- **Stack trace error produksi menjadi kotor** karena frame internal `Zone.js` menutupi asal error sebenarnya di log observability dan [source map](../../../05-lampiran/glosarium.md#source-map).
- **Risiko bug tipe meningkat** akibat untyped `FormGroup` yang mengembalikan tipe `any` sehingga kesalahan pengolahan nominal rupiah integer atau tanggal UTC mudah lolos ke runtime.

Migrasi inkremental menyelesaikan dilema ini dengan memperlakukan modernisasi sebagai rangkaian perubahan kecil, terukur, dapat di-review dalam satu pull request, dan selalu dapat di-rollback secara aman tanpa menghentikan rilis harian.

### Mental model change detection: dari Zone.js global ke Zoneless lokal

Untuk menghapus `zone.js` dengan aman, kita perlu terlebih dahulu memahami *kenapa* `zone.js` pernah menjadi fondasi Angular dan *apa* yang menggantikannya di Angular 22.

Pada Angular klasik, framework tidak tahu kapan tepatnya developer mengubah properti biasa di dalam class komponen (misalnya `this.status = 'APPROVED'`). Agar template tetap sinkron dengan state di memori, Angular menyertakan `Zone.js` yang melakukan monkey-patching terhadap API asinkron browser di [event loop](../../../05-lampiran/glosarium.md#event-loop): `setTimeout`, `setInterval`, `Promise.then` di [microtask queue](../../../05-lampiran/glosarium.md#microtask-queue), `addEventListener`, `XMLHttpRequest`, hingga `fetch`. Setiap kali tugas asinkron selesai dijalankan di dalam Angular zone, `NgZone` memancarkan sinyal `onMicrotaskEmpty`, lalu Angular menjalankan pemeriksaan kotor (dirty checking) dari root component menuruni seluruh pohon komponen bertipe `Default`.

Mekanisme itu memang terasa nyaman bagi pemula karena mutasi apa pun di dalam callback asinkron tampak otomatis tercermin di layar. Namun biaya mental dan komputasinya tinggi. Sebuah `setInterval` detak waktu atau listener `mousemove` dari library pihak ketiga cukup untuk membangunkan siklus [change detection](../../../05-lampiran/glosarium.md#change-detection) global berulang kali. Bahkan dengan `ChangeDetectionStrategy.OnPush`, `Zone.js` tetap wajib di-bundle, di-bootstrap, dan membungkus seluruh API asinkron di browser—menambah overhead CPU, memori, serta memperumit pembacaan stack trace ketika exception terjadi di proses persetujuan transaksi.

Sebaliknya, mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless) (`provideZonelessChangeDetection()`, yang menjadi arah default di Angular 22) membalik kontrak tersebut. Angular tidak lagi menebak-nebak apakah state berubah dengan mencegat API browser global. Sebagai gantinya, komponen dan service **memberi tahu scheduler Angular secara eksplisit** melalui salah satu sinyal berikut:

- **Pembaruan nilai [Signal](../../../05-lampiran/glosarium.md#signal)** (`signal.set()`, `signal.update()`) yang dibaca langsung di dalam template atau melalui `computed()`.
- **Event template yang diikat oleh Angular**, misalnya `(click)`, `(input)`, atau `(ngSubmit)` yang memanggil handler komponen.
- **Perubahan [Signal input](../../../05-lampiran/glosarium.md#signal-input)** atau `ComponentRef.setInput()` dari parent maupun dari pengujian dinamis.
- **Emisi Observable pada `async` pipe**, karena pipe tersebut secara internal menandai view sebagai dirty ketika nilai baru masuk.
- **Pemanggilan eksplisit `ChangeDetectorRef.markForCheck()`** saat berintegrasi dengan callback eksternal non-Angular yang belum memakai Signal.
- **Penempelan atau penghapusan view** melalui router, `@if`, `@for`, atau `ViewContainerRef`.

Ketika salah satu notifikasi tersebut muncul, scheduler Angular menggabungkan (coalesce) permintaan render dan hanya memeriksa jalur serta komponen yang benar-benar terdampak, alih-alih menyapu seluruh pohon dari root. Perubahan mental model ini sangat selaras dengan prinsip [derived state](../../../05-lampiran/glosarium.md#derived-state): state turunan dihitung lewat `computed()` secara murni dan malas (lazy), bukan disalin ulang di dalam `ngOnChanges` atau [effect](../../../05-lampiran/glosarium.md#effect).

Sebagai perbandingan langsung, berikut adalah komponen ringkasan saldo nasabah klasik yang bergantung pada `@Input()` dan `Zone.js`, dibandingkan versi Signal Zoneless:

```typescript
// File: contoh-konsep/account-summary-legacy.component.ts (ilustrasi klasik)
@Component({
  selector: 'fc-account-summary-legacy',
  template: `<span *ngIf="isPriority">Nasabah Prioritas</span>`,
})
export class AccountSummaryLegacyComponent implements OnChanges {
  @Input() balanceIdr = 0;
  isPriority = false;

  ngOnChanges(): void {
    this.isPriority = this.balanceIdr >= 100_000_000;
  }
}
```

```typescript
// File: contoh-konsep/account-summary-modern.component.ts (ilustrasi Zoneless)
@Component({
  selector: 'fc-account-summary-modern',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (isPriority()) {
      <span>Nasabah Prioritas</span>
    }
  `,
})
export class AccountSummaryModernComponent {
  readonly balanceIdr = input.required<number>();
  readonly isPriority = computed(() => this.balanceIdr() >= 100_000_000);
}
```

Pada versi modern, `isPriority` tidak pernah dapat berada dalam kondisi tidak sinkron dengan `balanceIdr`. Tidak ada lifecycle hook `ngOnChanges` yang rawan terlewat, tidak ada `CommonModule` yang harus di-import hanya demi `*ngIf`, dan ketika `balanceIdr` berubah di bawah mode Zoneless, Angular langsung mengetahui view mana yang membaca signal tersebut sehingga DOM diperbarui secara akurat dan murah.

### Urutan schematic resmi Angular CLI dan peta upgrade bertahap

Kesalahan paling sering pada migrasi Angular berskala besar adalah melompat beberapa versi mayor sekaligus sambil menjalankan seluruh alat transformasi otomatis dalam satu branch raksasa. Angular menyediakan rangkaian *schematic* migrasi resmi yang dirancang untuk dieksekusi **secara berurutan**, karena masing-masing tahap menyederhanakan asumsi AST (Abstract Syntax Tree) untuk tahap berikutnya.

Diagram alur berikut menggambarkan jalur peningkatan versi dan urutan schematic yang aman untuk repository enterprise:

```mermaid
flowchart LR
    A["v16-v18 (NgModule + Zone.js)"] --> B["ng update per versi mayor"]
    B --> C["@angular/core:standalone"]
    C --> D["@angular/core:control-flow"]
    D --> E["@angular/core:inject"]
    E --> F["@angular/core:signal-input-migration"]
    F --> G["v22 Zoneless + OnPush + Signals"]
```

Setiap tahap memiliki alasan teknis mengapa ia berada di posisi tersebut:

1. **`ng update` satu versi mayor per iterasi (`v18 → v19 → v20 → v21 → v22`).** Melompat langsung dari v16 ke v22 menonaktifkan automated migration schematic perantara yang seharusnya menambal perubahan API, mengubah builder ke `@angular/build:application`, atau menyesuaikan versi TypeScript. Dengan bergerak satu hop demi satu hop, setiap pull request upgrade memiliki ruang lingkup yang kecil, changelog yang dapat di-audit, dan kegagalan compiler yang langsung menunjuk ke satu perubahan rilis spesifik.
2. **`ng generate @angular/core:standalone`.** Tahap ini dijalankan lebih dulu karena ia menghapus ketergantungan deklaratif terhadap `NgModule` secara tiga sub-langkah (konversi komponen/directive/pipe ke standalone, penghapusan `NgModule` yang tidak diperlukan, lalu migrasi bootstrap ke `bootstrapApplication`). Setelah semua komponen memiliki daftar `imports` lokal sendiri, struktur ketergantungan template menjadi transparan bagi compiler maupun reviewer. Perlu dicatat bahwa di Angular v19 ke atas, `standalone: true` sudah menjadi default, sehingga flag eksplisit boleh tetap ditulis sementara demi kejelasan saat tim masih berada dalam masa transisi atau saat audit statis seperti `MigrationReadinessService` mencarinya.
3. **`ng generate @angular/core:control-flow`.** Tahap ini mengonversi `*ngIf`, `*ngFor`, dan `*ngSwitch` menjadi sintaks bawaan `@if`, `@for` (dengan kewajiban `track`), dan `@switch`. Selain memangkas ketergantungan pada `CommonModule` (`NgIf`, `NgForOf`), control flow baru juga memperkuat type narrowing TypeScript di dalam template ketika dipadukan dengan `strictTemplates: true`.
4. **`ng generate @angular/core:inject`.** Tahap ini mengganti constructor [dependency injection](../../../05-lampiran/glosarium.md#dependency-injection) tradisional menjadi pemanggilan fungsi `inject()`. Selain merapikan sintaks pewarisan class (subclass tidak lagi wajib meneruskan parameter `super(...)` yang panjang), `inject()` menjadi prasyarat alami bagi komposisi helper reaktif, SignalStore (`@ngrx/signals`), serta kompatibilitas `erasableSyntaxOnly` di TypeScript 6.0 karena constructor parameter properties (`constructor(private api: ApiService)`) tidak termasuk sintaks erasable.
5. **`ng generate @angular/core:signal-input-migration`.** Tahap ini mengubah `@Input()` menjadi `input()` dan `input.required()`. Karena sifat Signal input adalah read-only, schematic ini dengan cerdas menandai properti yang sebelumnya dimutasi dari dalam komponen sendiri sebagai temuan manual. Oleh sebab itu, tahap ini ideal dijalankan paling akhir setelah template dan DI sudah rapi agar jumlah konflik review seminimal mungkin.

Pemisahan satu tahap per pull request juga memberi manfaat operasional yang sering diremehkan: review diff dari `git diff` tetap manusiawi. Jika schematic `standalone` dan `control-flow` dicampur dalam satu PR yang menyentuh 400 file, reviewer cenderung menekan tombol approve tanpa memeriksa logika penting seperti ekspresi `track` pada `@for` atau hilangnya `Optional` pada DI. Memecahnya per domain fitur (misalnya `cif-search`, lalu `approval-queue`, lalu `audit-log`) menjaga sinyal review tetap tajam.

### Koeksistensi hibrid: NgModule lama dan Standalone baru dengan Strangler Fig

Di dunia nyata, kita tidak pernah bisa menghentikan seluruh aplikasi sampai 100% file bebas dari `NgModule`. Sebuah repository FinCore Portal biasanya tetap memiliki beberapa modul pihak ketiga lawas (misalnya modul otentikasi internal lama atau wrapper pelaporan lama) yang masih diekspor sebagai `@NgModule`. Untungnya, arsitektur Angular dirancang untuk koeksistensi hibrid menggunakan pola [Strangler Fig](../../../05-lampiran/glosarium.md#strangler-fig) langsung di dalam satu repository.

```mermaid
flowchart TD
    Boot["bootstrapApplication(AppComponent, appConfig)"] --> Zoneless["provideZonelessChangeDetection()"]
    Boot --> Bridge["importProvidersFrom(LegacyAuthModule)"]
    Boot --> Router["provideRouter(routes)"]
    Router --> Modern["loadComponent (Fitur Baru: Signals + OnPush)"]
    Router --> Legacy["loadChildren (Rute Lama: NgModule)"]
    Modern --> Shared["Komponen Standalone (@if, input.required)"]
    Legacy --> Shared
```

Ada tiga mekanisme jembatan resmi yang memungkinkan transisi mulus ini:

- **`importProvidersFrom()` pada `appConfig.providers`.** Fungsi ini membungkus provider dari `NgModule` lama (misalnya konfigurasi `InjectionToken`, interceptor legacy berbasis class, atau modul utilitas eksternal) sehingga aplikasi yang di-bootstrap lewat `bootstrapApplication()` tetap dapat mengonsumsinya tanpa harus menulis ulang modul tersebut pada hari pertama.
- **Rute hibrid lewat `loadComponent` dan `loadChildren`.** Fitur baru dan fitur yang sudah di-migrate menggunakan `loadComponent: () => import('./...').then((m) => m.FeatureComponent)` sehingga memperoleh keuntungan [code splitting](../../../05-lampiran/glosarium.md#code-splitting) dan [tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking) maksimal. Sementara itu, domain lama yang belum disentuh masih dapat dimuat melalui `loadChildren` menuju file `*.module.ts` atau `*.routes.ts` sampai gilirannya tiba di kuartal berikutnya.
- **Arah ketergantungan searah.** Komponen Standalone yang telah di-migrate boleh di-import oleh `NgModule` lama (dimasukkan ke array `imports` milik `NgModule`, bukan `declarations`). Dengan demikian, modul shared seperti `MigratedAccountCardComponent` hanya perlu ditulis ulang satu kali, lalu langsung dapat dipakai oleh halaman lama maupun halaman baru sekaligus.

Untuk membantu tim mengambil keputusan arsitektur dan mendokumentasikannya sebagai [ADR](../../../05-lampiran/glosarium.md#adr), tabel berikut membandingkan tiga strategi migrasi yang paling umum:

| Dimensi evaluasi | Big-bang rewrite | Strangler Fig dalam satu repo | Micro-frontend multi-repo |
|---|---|---|---|
| Risiko gangguan operasional | Sangat tinggi (cutover serentak) | Rendah (bertahap per rute/domain) | Sedang (koordinasi kontrak shell) |
| Kecepatan rilis fitur bisnis | Terhenti sementara (feature freeze) | Tetap berjalan paralel | Tetap berjalan paralel |
| Beban orkestrasi CI/CD & infra | Rendah di awal, lonjakan di akhir | Rendah (satu pipeline build) | Tinggi (federation, versi singleton) |
| Kemudahan berbagi state & auth | Mudah setelah selesai | Sangat mudah (`inject()`, SignalStore) | Kompleks (sinkronisasi sesi & token) |
| Cocok untuk | Aplikasi kecil (< 15 rute) | Portal enterprise FinCore (50–300+ rute) | Organisasi multi-tim otonom besar |

Pada sebagian besar portal perbankan internal dengan satu hingga tiga squad, Strangler Fig di dalam satu repository memberikan rasio risiko terhadap hasil terbaik. Kita hanya perlu beralih ke arsitektur micro-frontend apabila kendala utamanya adalah otonomi deployment antar-divisi yang benar-benar berbeda, bukan semata-mata untuk menghindari migrasi `NgModule`.

### Modernisasi reaktivitas: *ngIf/*ngFor, nested subscribe(), dan untyped FormGroup

Selain `NgModule` dan `Zone.js`, ada empat pola legacy lain yang paling sering menyertai aplikasi Angular lama dan wajib dibereskan seiring migrasi ke Zoneless: `*ngIf`/`*ngFor`, nested `subscribe()` pada RxJS, `FormGroup` tidak bertipe, serta komponen Angular Material/CDK v14 legacy.

Pertama, pada migrasi **`*ngIf`/`*ngFor` menuju `@if`/`@for`**, manfaat terbesar bukan hanya tampilan template yang lebih bersih, melainkan kewajiban `track` di setiap blok `@for`. Pada aplikasi FinCore Portal yang menampilkan ribuan baris mutasi rekening atau antrean persetujuan maker-checker, kelalaian menambahkan `trackBy` di `*ngFor` klasik membuat Angular menghancurkan lalu me-render ulang seluruh node DOM setiap kali satu status transaksi berubah—mematikan fokus keyboard pengguna dan mengacaukan scroll posisi tabel. Pada `@for (tx of transactions(); track tx.id)`, kunci stabil `tx.id` diwajibkan oleh compiler sejak awal. Selain itu, kita dapat menggabungkan blok `@empty` untuk menangani tampilan kosong tanpa memerlukan `<ng-container>` tambahan.

Kedua, pada migrasi **RxJS nested `subscribe()`**, codebase klasik kerap menumpuk langganan asinkron di dalam callback langganan lain—misalnya men-subscribe perubahan input pencarian CIF, lalu di dalamnya men-subscribe `http.get()` detail nasabah, lalu di dalamnya lagi men-subscribe riwayat mutasi. Pola ini menghasilkan tiga bahaya sekaligus: kebocoran memori karena inner subscription tidak pernah di-unsubscribe, *race condition* ketika respons nasabah lama datang terlambat lalu menimpa nasabah baru di layar, serta kegagalan pembaruan view di mode Zoneless jika hasil callback ditulis ke properti class biasa.

```typescript
// File: contoh-konsep/cif-lookup-migration.ts (perbandingan nested subscribe vs declarative)
// Pola lama (salah: rawan memory leak & race condition)
this.searchControl.valueChanges.subscribe((cif) => {
  this.http.get<CustomerDto>(`/api/customers/${cif}`).subscribe((customer) => {
    this.selectedCustomer = customer; // tidak aman di Zoneless tanpa Signal / markForCheck
  });
});

// Pola modern (benar: switchMap + takeUntilDestroyed + Signal)
readonly selectedCustomer = toSignal(
  this.searchControl.valueChanges.pipe(
    debounceTime(250),
    distinctUntilChanged(),
    switchMap((cif) => this.http.get<CustomerDto>(`/api/customers/${cif}`)),
    takeUntilDestroyed(),
  ),
  { initialValue: null },
);
```

Dengan mengganti nested `subscribe()` memakai [RxJS flattening operators](../../../05-lampiran/glosarium.md#rxjs-flattening-operators) (`switchMap` untuk pencarian yang boleh dibatalkan, `exhaustMap` untuk aksi submit persetujuan agar tidak double-submit) lalu menjembataninya ke Signal via `toSignal()`, seluruh langganan dibersihkan otomatis saat komponen hancur dan pembaruan view langsung kompatibel dengan Zoneless.

Ketiga, pada migrasi **untyped `FormGroup` menuju Typed Reactive Forms atau Signal Forms**, Angular klasik (sebelum v14) memperlakukan setiap `FormControl.value` sebagai `any`. Di sistem finansial, hal ini sangat berbahaya: seorang developer dapat secara tidak sengaja mengirim string `"150.000"` alih-alih integer rupiah `150000` ke backend, sehingga kalkulasi saldo gagal atau meleset. Saat memigrasikan `FormGroup` klasik, gantilah `UntypedFormGroup` yang muncul otomatis saat upgrade dari v13→v14 menjadi `FormGroup` bertipe ketat dengan `NonNullableFormBuilder`, sekaligus pastikan nilai nominal selalu disimpan sebagai integer rupiah lalu di-format hanya pada lapisan tampilan memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`. Untuk tanggal bisnis seperti `businessDate` atau `approvedAt`, pertahankan format UTC ISO-8601 (`2026-12-23T04:58:41Z`) di model maupun state, dan konversi ke zona waktu cabang (`Asia/Jakarta`, `Asia/Makassar`, atau `Asia/Jayapura`) memakai `Intl.DateTimeFormat('id-ID', { timeZone })` hanya ketika di-render di template.

Keempat, pada migrasi **Angular Material/CDK v14 legacy**, tim yang melompat dari v14 sering berhadapan dengan kelas kompatibilitas `MatLegacyButtonModule`, `MatLegacyDialogModule`, atau `MatLegacyTableModule`. Komponen berbasis MDC (Material Design Components) dan sistem tema M3 mengubah struktur DOM internal serta token CSS-nya. Strategi migrasi yang aman adalah mengonversi satu jenis komponen per iterasi (mulai dari button/card sederhana, baru form field, dialog, dan table yang kompleks), serta mengganti selector CSS rapuh di file test lama dengan `ComponentHarness` resmi dari `@angular/cdk/testing` agar pengujian tetap tahan terhadap perubahan struktur DOM.

### Memahami risiko migrasi pada alur maker-checker (BR-01) dan audit trail PII (BR-04)

Di aplikasi perbankan internal, risiko terbesar ketika memutus ketergantungan `Zone.js` bukanlah crash total yang terlihat jelas saat pengembangan, melainkan **UI yang tampak normal tetapi menampilkan state usang (stale UI)** selama beberapa detik setelah event asinkron selesai.

Pertimbangkan dua skenario kepatuhan utama di FinCore Portal:

- **Persetujuan maker-checker (`BR-01`).** Aturan bisnis mewajibkan pengguna dengan peran `MAKER` tidak dapat menyetujui transaksi yang dibuatnya sendiri. Jika modul antrean persetujuan masih memutasi properti biasa seperti `this.canApprove = currentUser.id !== tx.makerId` di dalam callback `Promise` atau respons WebSocket di luar Angular Signal, mode Zoneless tidak akan langsung me-render ulang status tombol `Setujui`. Tombol tersebut bisa tetap aktif selama beberapa frame atau terlihat tidak aktif pada kasus sebaliknya hingga pengguna mengklik area lain di halaman. Solusi strukturalnya adalah memodelkan `canApprove` sebagai `computed()` dari signal `currentUser()` dan `selectedTransaction()` sehingga status tombol tidak mungkin tertinggal dari data sebenarnya.
- **Masking PII dan audit trail (`BR-04`).** Sesuai [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp), nomor identitas nasabah seperti NIK (`3171********0001`) di-mask secara default. Saat petugas CS menekan tombol ungkap penuh yang memicu request audit beralasan, nilai NIK asli hanya boleh tampil selama jendela waktu terbatas (misalnya 30 detik sebelum otomatis tertutup kembali). Jika timer penutupan otomatis memakai `setTimeout(() => { this.revealedNik = null; }, 30_000)` tanpa Signal atau `ChangeDetectorRef.markForCheck()`, pada aplikasi Zoneless timer memang sudah berjalan, tetapi **NIK asli tetap terpampang di DOM** hingga terjadi interaksi pengguna berikutnya! Mengubah `revealedNik` menjadi `signal<string | null>(null)` menjamin penghapusan PII dari layar terjadi tepat pada detik ke-30.

Kedua contoh ini menegaskan prinsip penting: kesiapan Zoneless bukan sekadar menghapus satu baris di `angular.json` atau `polyfills.ts`, melainkan memastikan setiap sumber perubahan state (timer, stream, callback SDK pihak ketiga, event jaringan) masuk ke grafik reaktivitas Angular melalui Signal atau `markForCheck()`.

### Legacy Bridge Note

Dalam praktiknya, developer senior yang bergabung ke proyek enterprise sering kali harus membaca dan merawat kode transisional selama 12 hingga 24 bulan sebelum seluruh modul mencapai arsitektur Angular 22 murni. Berikut adalah peta mental singkat untuk mengenali elemen legacy dan jembatan modernnya di codebase FinCore Portal:

| Pola legacy di codebase lama | Padanan Angular 22 (Signals/Zoneless) | Jembatan koeksistensi aman |
|---|---|---|
| `@NgModule({ declarations, imports, providers })` | `standalone: true` + `imports` langsung di `@Component` | `importProvidersFrom(LegacyModule)` di `appConfig.providers` |
| `Zone.js` / `NgZone.run()` | `provideZonelessChangeDetection()` + Signals | Audit `Mutation` liar; pakai `markForCheck()` di batas SDK eksternal |
| `*ngIf`, `*ngFor`, `*ngSwitch` | `@if`, `@for (...; track ...)`, `@switch` | Schematic `@angular/core:control-flow` per domain fitur |
| `@Input()` / `ngOnChanges` | `input()`, `input.required()`, `computed()` | Schematic `@angular/core:signal-input-migration` bertahap |
| RxJS nested `subscribe()` | `switchMap`/`exhaustMap` + `toSignal()` + `takeUntilDestroyed()` | Refactor bertahap per service facade |
| Untyped `FormGroup` (`any`) | Typed `FormGroup` (`NonNullableFormBuilder`) / Signal Forms | Pisahkan `UntypedFormGroup` sebagai penanda backlog migrasi |
| Angular Material/CDK v14 legacy (`MatLegacy*`) | Angular Material M3 + CDK `ComponentHarness` | Ganti per komponen, hindari override DOM privat (`.mat-*`) |

Jangan langsung menganggap `NgZone` sebagai dosa besar jika ia berada di dalam library pihak ketiga yang tidak dapat Anda ubah. Isolasi library tersebut di dalam adapter/wrapper tipis yang menerima callback eksternal lalu menuliskan hasilnya ke sebuah `signal()`, atau memanggil `ChangeDetectorRef.markForCheck()`. Dengan batas isolasi yang jelas, sisa codebase aplikasi tetap bersih dan siap Zoneless.

## Praktik

Pada bagian praktik ini, kita membedah implementasi nyata Modul 29 di dalam folder `./kode/`. Aplikasi contoh bernama `fincore-m29-migration-zoneless` mendemonstrasikan dua hal inti:

1. `MigrationReadinessService` — service audit ringan yang memindai potongan kode untuk mendeteksi pola Angular klasik (`@NgModule`, `*ngIf`/`*ngFor`, `@Input()`, dan `NgZone`) serta menghitung skor kesiapan Zoneless.
2. `MigratedAccountCardComponent` dan `AppComponent` — komponen hasil migrasi yang sudah memakai `standalone: true`, `ChangeDetectionStrategy.OnPush`, `input.required()`, `computed()`, control flow `@if`/`@else`, `inject()`, dan `provideZonelessChangeDetection()` tanpa `zone.js`.

Semua potongan kode di bawah diambil langsung secara verbatim dari `./kode/` dan telah lulus verifikasi build, typecheck, serta pengujian Vitest 5.

### Langkah 1 · Menyiapkan struktur proyek dan konfigurasi Zoneless

Perhatikan bahwa di `package.json` tidak ada lagi dependensi `zone.js`. Seluruh toolchain bertumpu pada Angular `22.3.3`, TypeScript `6.0.3`, dan Vitest `5.1.2`.

```jsonc
// File: package.json
{
  "name": "fincore-m29-migration-zoneless",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "start": "ng serve",
    "build": "ng build",
    "typecheck": "tsc --noEmit",
    "test": "ng test --no-watch --no-progress"
  },
  "dependencies": {
    "@angular/common": "22.3.3",
    "@angular/compiler": "22.3.3",
    "@angular/core": "22.3.3",
    "@angular/forms": "22.3.3",
    "@angular/platform-browser": "22.3.3",
    "@angular/router": "22.3.3",
    "rxjs": "7.8.2",
    "tslib": "2.8.1"
  },
  "devDependencies": {
    "@angular/build": "22.3.1",
    "@angular/cli": "22.3.1",
    "@angular/compiler-cli": "22.3.3",
    "@types/node": "22.15.3",
    "jsdom": "26.1.0",
    "typescript": "6.0.3",
    "vitest": "5.1.2"
  }
}
```

Selanjutnya, periksa konfigurasi build dan unit test di `angular.json`. Builder build sudah memakai `@angular/build:application` tanpa opsi `polyfills: ["zone.js"]`, memiliki [bundle budget](../../../05-lampiran/glosarium.md#bundle-budget) produksi (`maximumWarning: "500kB"`, `maximumError: "1MB"`), dan target `test` menggunakan builder `@angular/build:unit-test` bawaan Angular 22 yang menjalankan Vitest.

```jsonc
// File: angular.json
{
  "$schema": "./node_modules/@angular/cli/lib/config/schema.json",
  "version": 1,
  "cli": {
    "analytics": false,
    "packageManager": "pnpm"
  },
  "newProjectRoot": "projects",
  "projects": {
    "fincore-m29": {
      "projectType": "application",
      "root": "",
      "sourceRoot": "src",
      "prefix": "fc",
      "architect": {
        "build": {
          "builder": "@angular/build:application",
          "options": {
            "browser": "src/main.ts",
            "tsConfig": "tsconfig.app.json",
            "assets": [],
            "styles": ["src/styles.css"]
          },
          "configurations": {
            "production": {
              "budgets": [
                {
                  "type": "initial",
                  "maximumWarning": "500kB",
                  "maximumError": "1MB"
                }
              ],
              "outputHashing": "all"
            },
            "development": {
              "optimization": false,
              "extractLicenses": false,
              "sourceMap": true
            }
          },
          "defaultConfiguration": "production"
        },
        "serve": {
          "builder": "@angular/build:dev-server",
          "configurations": {
            "production": {
              "buildTarget": "fincore-m29:build:production"
            },
            "development": {
              "buildTarget": "fincore-m29:build:development"
            }
          },
          "defaultConfiguration": "development"
        },
        "test": {
          "builder": "@angular/build:unit-test",
          "options": {
            "tsConfig": "tsconfig.spec.json"
          }
        }
      }
    }
  }
}
```

Konfigurasi TypeScript di `tsconfig.json` mengaktifkan mode ketat baik pada kode TypeScript maupun compiler Angular (`strictTemplates`, `strictInputAccessModifiers`, dan `strictInjectionParameters`) agar bug template terdeteksi sebelum kode di-deploy.

```jsonc
// File: tsconfig.json
{
  "compileOnSave": false,
  "compilerOptions": {
    "strict": true,
    "noImplicitOverride": true,
    "noPropertyAccessFromIndexSignature": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "skipLibCheck": true,
    "isolatedModules": true,
    "experimentalDecorators": true,
    "importHelpers": true,
    "target": "ES2023",
    "module": "preserve",
    "noEmit": true
  },
  "angularCompilerOptions": {
    "enableI18nLegacyMessageIdFormat": false,
    "strictInjectionParameters": true,
    "strictInputAccessModifiers": true,
    "strictTemplates": true
  },
  "include": ["src/**/*.ts"]
}
```

Dua berkas konfigurasi turunan (`tsconfig.app.json` dan `tsconfig.spec.json`) memisahkan cakupan kompilasi aplikasi dan tipe pengujian Vitest agar globals test tidak bocor ke bundle produksi.

```jsonc
// File: tsconfig.app.json
{
  "extends": "./tsconfig.json",
  "compilerOptions": {
    "outDir": "./out-tsc/app",
    "types": []
  },
  "include": ["src/**/*.ts"],
  "exclude": ["src/**/*.spec.ts"]
}
```

```jsonc
// File: tsconfig.spec.json
{
  "extends": "./tsconfig.json",
  "compilerOptions": {
    "outDir": "./out-tsc/spec",
    "types": ["vitest/globals"]
  },
  "include": ["src/**/*.spec.ts", "src/**/*.d.ts"]
}
```

Terakhir, dua aset dasar di `src/` menyediakan shell HTML berbahasa Indonesia (`lang="id"`) dengan selector root `fc-root` serta styling sistem ringan.

```html
<!-- File: src/index.html -->
<!doctype html>
<html lang="id">
  <head>
    <meta charset="utf-8" />
    <title>FinCore M29 · Migrasi Standalone &amp; Zoneless</title>
    <base href="/" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
  </head>
  <body>
    <fc-root></fc-root>
  </body>
</html>
```

```css
/* File: src/styles.css */
body {
  font-family: system-ui, sans-serif;
  margin: 1.5rem;
}
```

### Langkah 2 · Bootstrap aplikasi tanpa NgModule dan tanpa Zone.js

Pada aplikasi klasik, `src/main.ts` memanggil `platformBrowserDynamic().bootstrapModule(AppModule)`. Di aplikasi Zoneless, kita memakai `bootstrapApplication()` dengan `appConfig` yang hanya mendaftarkan `provideZonelessChangeDetection()`. Jika suatu hari Anda masih membutuhkan provider dari `NgModule` lama selama transisi, di array `providers` inilah tempat Anda menaruh `importProvidersFrom(LegacyAuthModule)`.

```typescript
// File: src/app/app.config.ts
import { type ApplicationConfig, provideZonelessChangeDetection } from '@angular/core';

export const appConfig: ApplicationConfig = {
  providers: [provideZonelessChangeDetection()],
};
```

```typescript
// File: src/main.ts
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

bootstrapApplication(AppComponent, appConfig).catch((err) => console.error(err));
```

Pemisahan `appConfig` ke berkas tersendiri sengaja dilakukan agar konfigurasi provider yang sama persis dapat di-import ulang di pengujian unit `app.component.spec.ts`. Dengan cara itu, environment test mereplikasi mode Zoneless produksi secara setia.

### Langkah 3 · Membuat service audit kesiapan migrasi

Service `MigrationReadinessService` bertugas memindai teks source code guna mendeteksi empat indikator klasik utama (`NgModule`, `StructuralDirectiveLegacy`, `DecoratorInput`, dan `NgZoneDependency`), lalu menghasilkan laporan terstruktur `MigrationAuditReport` berisi daftar temuan, flag `zonelessReady`, dan persentase skor kesiapan.

```typescript
// File: src/app/core/migration-readiness.service.ts
import { Injectable } from '@angular/core';

export interface MigrationAuditReport {
  readonly legacyPatterns: readonly string[];
  readonly zonelessReady: boolean;
  readonly scorePercent: number;
}

const CHECKS: readonly { readonly label: string; readonly pattern: RegExp }[] = [
  { label: 'NgModule', pattern: /@NgModule\b/ },
  { label: 'StructuralDirectiveLegacy', pattern: /\*ngIf|\*ngFor/ },
  { label: 'DecoratorInput', pattern: /@Input\s*\(/ },
  { label: 'NgZoneDependency', pattern: /\bNgZone\b/ },
];

@Injectable({ providedIn: 'root' })
export class MigrationReadinessService {
  auditMigrationSource(source: string): MigrationAuditReport {
    const found = CHECKS.filter((c) => c.pattern.test(source)).map((c) => c.label);
    const scorePercent = Math.round(((CHECKS.length - found.length) / CHECKS.length) * 100);
    return {
      legacyPatterns: found,
      zonelessReady: found.length === 0,
      scorePercent,
    };
  }
}
```

Perhatikan beberapa keputusan desain di sini:

- `@Injectable({ providedIn: 'root' })` membuat service langsung tree-shakeable tanpa perlu didaftarkan di array `providers` mana pun.
- Seluruh properti `MigrationAuditReport` dan array `CHECKS` ditandai `readonly` agar tidak dapat dimutasi secara tidak sengaja oleh pemanggil.
- Karena `auditMigrationSource` adalah fungsi murni terhadap string masukan, ia mudah di-reuse baik di komponen UI maupun di pipeline audit statis otomatis sebelum merge.

### Langkah 4 · Membangun komponen kartu nasabah hasil migrasi dengan Signals dan @if

Komponen `MigratedAccountCardComponent` menunjukkan bentuk akhir sebuah komponen presentational pasca-migrasi penuh:

- Tidak bergantung pada `CommonModule` karena menggunakan control flow bawaan `@if` / `@else`.
- Menggunakan `ChangeDetectionStrategy.OnPush` secara eksplisit bersama `standalone: true`.
- Memakai `input.required<T>()` sehingga compiler menjamin parent wajib memasok `accountName` dan `balanceIdr` bertipe tepat.
- Menghitung status `isPriority` melalui `computed()` berbasis integer rupiah (`100_000_000`), bukan floating-point maupun lifecycle hook `ngOnChanges`.

```typescript
// File: src/app/shared/migrated-account-card.component.ts
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';

@Component({
  selector: 'fc-migrated-account-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section>
      <h2>{{ accountName() }}</h2>
      @if (isPriority()) {
        <span data-testid="tier">Nasabah Prioritas</span>
      } @else {
        <span data-testid="tier">Reguler</span>
      }
    </section>
  `,
})
export class MigratedAccountCardComponent {
  readonly accountName = input.required<string>();
  readonly balanceIdr = input.required<number>();
  readonly isPriority = computed(() => this.balanceIdr() >= 100_000_000);
}
```

### Langkah 5 · Merangkai komponen root dan mengintegrasikan audit

`AppComponent` meng-inject `MigrationReadinessService` dengan fungsi `inject()` alih-alih parameter constructor, meng-import `MigratedAccountCardComponent` langsung di array `imports`, menyimpan nama nasabah di dalam `signal()`, lalu meneruskan nilai `balanceIdr` integer rupiah (`150000000`) ke komponen kartu.

```typescript
// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MigrationReadinessService } from './core/migration-readiness.service';
import { MigratedAccountCardComponent } from './shared/migrated-account-card.component';

@Component({
  selector: 'fc-root',
  standalone: true,
  imports: [MigratedAccountCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore · Migrasi Standalone, Signals &amp; Zoneless</h1>
      <fc-migrated-account-card [accountName]="accountName()" [balanceIdr]="150000000" />
      <p data-testid="score">Skor Kesiapan: {{ report.scorePercent }}%</p>
    </main>
  `,
})
export class AppComponent {
  private readonly auditor = inject(MigrationReadinessService);
  readonly accountName = signal('PT Maju Jaya');
  readonly report = this.auditor.auditMigrationSource(
    'standalone: true, changeDetection: ChangeDetectionStrategy.OnPush'
  );
}
```

Dalam aplikasi nyata yang menampilkan nilai rupiah ke layar, Anda dapat memformat `150000000` dengan `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` di lapisan template atau `computed()`, sementara sumber kebenaran model tetap angka bulat `150000000`.

### Langkah 6 · Menulis pengujian unit berbasis Vitest 5 untuk kode Zoneless

Berkas `app.component.spec.ts` menggunakan Vitest 5 (`afterEach`, `describe`, `expect`, `it`) dan memasok `providers: [...appConfig.providers]` ke `TestBed.configureTestingModule`. Pengujian pertama memvalidasi kontrak `MigrationReadinessService` terhadap sampel kode klasik (skor `0%`) dan sampel modern (skor `100%`). Pengujian kedua memastikan `AppComponent` me-render `MigratedAccountCardComponent` sehingga label `Nasabah Prioritas` muncul untuk saldo `150000000`.

```typescript
// File: src/app/app.component.spec.ts
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import { appConfig } from './app.config';
import { MigrationReadinessService } from './core/migration-readiness.service';

describe('Modul 29 · Migrasi Standalone, Signals & Zoneless', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('mendeteksi pola Angular klasik dan memberi skor 100% untuk kode Zoneless modern', () => {
    TestBed.configureTestingModule({ providers: [...appConfig.providers] });
    const auditor = TestBed.inject(MigrationReadinessService);

    const legacy = auditor.auditMigrationSource(
      '@NgModule({}) export class OldModule { @Input() id = ""; constructor(z: NgZone) {} /* *ngIf */ }'
    );
    expect(legacy.zonelessReady).toBe(false);
    expect(legacy.legacyPatterns).toContain('NgModule');
    expect(legacy.legacyPatterns).toContain('NgZoneDependency');
    expect(legacy.scorePercent).toBe(0);

    const modern = auditor.auditMigrationSource(
      'export class NewCard { readonly id = input.required<string>(); }'
    );
    expect(modern.zonelessReady).toBe(true);
    expect(modern.scorePercent).toBe(100);
  });

  it('merender MigratedAccountCardComponent berbasis signal input dan @if', async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [...appConfig.providers],
    }).compileComponents();

    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const tier = fixture.nativeElement.querySelector('[data-testid="tier"]') as HTMLElement;
    expect(tier.textContent?.trim()).toBe('Nasabah Prioritas');
  });
});
```

### Langkah 7 · Mengamati skrip gerbang mutu uji.ps1

Di lingkungan enterprise, verifikasi tidak berhenti pada satu kali `ng build`. Skrip `kode/uji.ps1` merangkum tujuh pemeriksaan berurutan yang memastikan seluruh proyek, seluruh solusi latihan, konvensi header berkas, encoding UTF-8 bebas BOM/NUL, kelengkapan berkas wajib, serta pemakaian `input.required` dan `OnPush` pada komponen kartu tetap terpenuhi.

```powershell
# File: uji.ps1 (cuplikan pemeriksaan utama [7/7])
$required = @(
  "pnpm-lock.yaml",
  "angular.json",
  "tsconfig.json",
  "src\app\core\migration-readiness.service.ts",
  "src\app\shared\migrated-account-card.component.ts",
  "src\app\app.config.ts",
  "src\app\app.component.spec.ts"
)
foreach ($r in $required) {
  if (-not (Test-Path (Join-Path $PSScriptRoot $r))) {
    throw "Berkas wajib hilang: $r"
  }
}
Write-Host "LULUS  [6/7] Struktur kode/ & pnpm-lock.yaml lengkap" -ForegroundColor Green

$cardSrc = Get-Content -Path (Join-Path $PSScriptRoot "src\app\shared\migrated-account-card.component.ts") -Raw
if ($cardSrc -notmatch "input\.required" -or $cardSrc -notmatch "OnPush") {
  throw "MigratedAccountCardComponent wajib memakai input.required dan OnPush"
}
Write-Host "LULUS  [7/7] Audit migrasi & komponen Standalone/Signals/Zoneless terverifikasi" -ForegroundColor Green
Write-Host "SEMUA LULUS (7/7 pemeriksaan Modul 29 Angular)." -ForegroundColor Cyan
```

### Menjalankan dan menguji

Buka terminal PowerShell di dalam folder `kode/` modul ini, lalu jalankan perintah berikut:

```powershell
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan dari `pwsh -NoProfile -File .\uji.ps1`:

```text
=== Menguji Modul 29 Angular (Migrasi Standalone, Signals & Zoneless) ===
LULUS  [1/7] Node.js v26.13.0 dan pnpm 10.15.0
Initial chunk files | Names         |  Raw size | Estimated transfer size
main-RJX6PLXB.js    | main          | 105.96 kB |                31.84 kB
styles-WFPIICGJ.css | styles        |  53 bytes |                53 bytes

                    | Initial total | 106.01 kB |                31.90 kB

Application bundle generation complete. [3.523 seconds]

 RUN  v5.1.2 .../kode

 ✓  fincore-m29  src/app/app.component.spec.ts (2 tests) 49ms

 Test Files  1 passed (1)
      Tests  2 passed (2)
LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest)
...
 ✓ test/legacy-detector.test.ts (1 test) 4ms
 ✓ test/upgrade-planner.test.ts (1 test) 4ms
 ✓ test/zoneless-compat.test.ts (1 test) 3ms
 ✓ test/cli-migrations.test.ts (1 test) 3ms
LULUS  [3/7] solusi/latihan-1..4 (typecheck & Vitest)
LULUS  [4/7] Header File: di semua berkas kode
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/ & pnpm-lock.yaml lengkap
LULUS  [7/7] Audit migrasi & komponen Standalone/Signals/Zoneless terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 29 Angular).
```

Perhatikan ukuran bundel awal yang ramping (`106.01 kB` mentah, `31.90 kB` terkompresi) tanpa `zone.js`. Jarak ke batas warning `500kB` di `angular.json` masih sangat lapang bagi fitur bisnis lanjutan.

## Konvensi & best practice production

Tim engineering Angular profesional menerapkan aturan ketat agar migrasi jangka panjang tidak justru menciptakan utang teknis baru berupa campuran pola yang membingungkan:

1. **Ratchet rule di CI (dilarang mundur).** Pasang pemeriksaan otomatis yang menolak pull request baru jika menambahkan `@NgModule`, `*ngIf`, `@Input()`, `NgZone`, atau `UntypedFormGroup` pada folder yang sudah selesai di-migrate. Kode lama boleh menunggu antrean refactor, tetapi kode yang baru disentuh wajib memenuhi skor 100%.
2. **Satu jenis schematic per pull request.** Pisahkan commit perubahan mekanis (hasil `ng generate`) dari commit perubahan logika bisnis. Ketika sebuah regression ditemukan setelah rilis, `git revert` hanya membatalkan satu lapisan kecil tanpa menyeret perubahan fitur operasional.
3. **Verifikasi Zoneless pada pengujian komponen dan E2E.** Pada unit test di [Vitest](../../../05-lampiran/glosarium.md#vitest) maupun pengujian [Playwright](../../../05-lampiran/glosarium.md#playwright), jalankan konfigurasi yang persis memakai `provideZonelessChangeDetection()`. Jika Anda masih bergantung pada `fixture.detectChanges()` berulang kali secara manual untuk menyamarkan ketiadaan Signal, bug stale UI hanya akan muncul di tangan pengguna produksi.
4. **Karantina `importProvidersFrom()` di satu berkas konfigurasi.** Pastikan `importProvidersFrom()` hanya muncul di `app.config.ts` atau rute boundary legacy, lengkap dengan komentar tiket migrasi dan batas waktu penghapusannya. Jangan sampai developer memanggil `importProvidersFrom()` di tingkat komponen karena dapat membuat duplikasi singleton service yang sulit di-debug.
5. **Enforce strict TypeScript 6 dan strictTemplates.** Pertahankan `strict: true`, `strictTemplates: true`, `strictInputAccessModifiers: true`, serta `strictInjectionParameters: true` di seluruh workspace. Ini menjadi jaring pengaman paling murah saat merombak ribuan template dari `*ngIf` ke `@if` dan dari `@Input()` ke `input()`.
6. **Pantau metrik bundle budget dan source map tersembunyi.** Setelah menghapus `zone.js`, kunci kembali batas `budgets` di `angular.json` agar tidak ada yang mengembalikan `zone.js` lewat dependency transitif. Gunakan `sourceMap` mode `hidden` di build produksi agar error monitoring tetap memperoleh stack trace yang bersih tanpa mengekspos source code internal ke browser publik.
7. **Lengkapi pengujian migrasi Material/CDK dengan `ComponentHarness`.** Hindari query selector CSS privat milik Angular Material versi tertentu. Gunakan `ComponentHarness` sehingga transisi dari komponen legacy v14 ke MDC/M3 berjalan stabil tanpa memperbaiki ratusan test DOM rapuh.

> [!IMPORTANT]
> **Di production:** Jangan pernah menghapus `zone.js` dari konfigurasi `build` sebelum seluruh alur transaksi kritis—khususnya persetujuan maker-checker (`BR-01`), pengungkapan & penutupan otomatis PII (`BR-04`), dan integrasi SDK pihak ketiga (chart, PDF viewer, autentikasi)—lulus smoke test menyeluruh dan uji E2E Playwright dalam mode `provideZonelessChangeDetection()` di lingkungan staging yang identik dengan produksi. Selalu siapkan jalur rollback cepat berupa build artefak sebelumnya yang tersimpan di registry container/CDN sehingga pemulihan insiden dapat dilakukan dalam hitungan menit.

## Kesalahan umum (anti-pattern)

Migrasi ke Standalone, Signals, dan Zoneless memiliki beberapa jebakan klasik yang sering muncul bahkan di tim berpengalaman. Berikut empat pola kesalahan yang paling sering menyebabkan bug halus di produksi.

### 1. Memutasi properti biasa di callback asinkron eksternal tanpa Signal

```typescript
// File: src/app/approval/maker-checker-panel.component.ts (salah)
@Component({
  selector: 'fc-maker-checker-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<button [disabled]="!canApprove">Setujui</button>`,
})
export class MakerCheckerPanelComponent {
  canApprove = false;

  onExternalStatusEvent(makerId: string, currentUserId: string): void {
    // Dipanggil oleh WebSocket / timer di luar binding event Angular
    setTimeout(() => {
      this.canApprove = makerId !== currentUserId;
    }, 100);
  }
}
```

Akibatnya: Pada mode Zoneless (`provideZonelessChangeDetection()`), callback `setTimeout` berjalan tanpa memberi tahu scheduler Angular. Tombol `Setujui` tidak berubah statusnya di DOM sampai pengguna kebetulan mengklik bagian lain halaman—berisiko melanggar alur persetujuan maker-checker (`BR-01`) atau membingungkan petugas checker.

```typescript
// File: src/app/approval/maker-checker-panel.component.ts (benar)
@Component({
  selector: 'fc-maker-checker-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<button [disabled]="!canApprove()">Setujui</button>`,
})
export class MakerCheckerPanelComponent {
  readonly makerId = input.required<string>();
  readonly currentUserId = input.required<string>();
  readonly canApprove = computed(() => this.makerId() !== this.currentUserId());
}
```

### 2. Menggabungkan semua hop upgrade dan seluruh schematic dalam satu pull request

```powershell
# Salah: melompat versi mayor sekaligus mencampur semua migrasi otomatis
ng update @angular/core@22 @angular/cli@22 --force
ng generate @angular/core:standalone
ng generate @angular/core:control-flow
ng generate @angular/core:inject
ng generate @angular/core:signal-input-migration
git add . ; git commit -m "migrate everything to angular 22"
```

Akibatnya: Flag `--force` menutupi ketidakcocokan versi library pihak ketiga (seperti Angular Material atau CDK), sementara diff ratusan berkas membuat code review menjadi mustahil. Jika muncul error saat runtime produksi, tim kehilangan kemampuan mengisolasi apakah penyebabnya adalah upgrade versi, kesalahan `track` di `@for`, perubahan DI, atau konversi `input()`.

```powershell
# Benar: satu hop versi mayor dan satu tahap schematic per PR
ng update @angular/core@19 @angular/cli@19
# Verifikasi build, typecheck, test, lalu merge PR #1

# Setelah stabil di versi target, jalankan bertahap per domain fitur
ng generate @angular/core:standalone --path=src/app/features/cif-search
# Review & merge PR #2

ng generate @angular/core:control-flow --path=src/app/features/cif-search
# Review & merge PR #3
```

### 3. Menyisakan nested `subscribe()` dan menyalin derived state lewat `effect()`

```typescript
// File: src/app/accounts/balance-watcher.component.ts (salah)
export class BalanceWatcherComponent {
  readonly balanceIdr = signal(150_000_000);
  readonly isPriority = signal(false);

  constructor() {
    // Salah: memakai effect() hanya untuk menyalin derived state
    effect(() => {
      this.isPriority.set(this.balanceIdr() >= 100_000_000);
    });

    // Salah: nested subscribe tanpa pembatalan otomatis
    this.route.paramMap.subscribe((params) => {
      this.api.getAccount(params.get('id') ?? '').subscribe((acc) => {
        this.balanceIdr.set(acc.balanceIdr);
      });
    });
  }
}
```

Akibatnya: `effect()` menciptakan penjadwalan tambahan yang tidak perlu dan membuka celah glitch/infinite loop bila dua signal saling menulis. Sementara itu, nested `subscribe()` menimbulkan kebocoran memori dan race condition ketika pengguna berpindah detail rekening dengan cepat di portal back-office.

```typescript
// File: src/app/accounts/balance-watcher.component.ts (benar)
export class BalanceWatcherComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(AccountApiService);

  private readonly account = toSignal(
    this.route.paramMap.pipe(
      map((params) => params.get('id') ?? ''),
      switchMap((id) => this.api.getAccount(id)),
      takeUntilDestroyed(),
    ),
    { initialValue: null },
  );

  readonly balanceIdr = computed(() => this.account()?.balanceIdr ?? 0);
  readonly isPriority = computed(() => this.balanceIdr() >= 100_000_000);
}
```

### 4. Membiarkan untyped `FormGroup` dan salah menaruh `importProvidersFrom()`

```typescript
// File: src/app/transfer/transfer-form.component.ts (salah)
@Component({
  selector: 'fc-transfer-form',
  standalone: true,
  // Salah: membocorkan NgModule provider di tingkat komponen
  imports: [ReactiveFormsModule, importProvidersFrom(LegacyAuditModule)],
  template: `<form [formGroup]="form"></form>`,
})
export class TransferFormComponent {
  // Salah: untyped FormGroup menghasilkan value bertipe any
  form = new UntypedFormGroup({
    amountIdr: new UntypedFormControl('150000'),
  });
}
```

Akibatnya: `importProvidersFrom()` mengembalikan `EnvironmentProviders`, bukan tipe yang sah untuk array `imports` komponen standalone sehingga gagal kompilasi. Di sisi lain, `UntypedFormGroup` membiarkan `amountIdr` berisi string `'150000'` alih-alih integer rupiah `150000`, yang rawan menyebabkan penjumlahan string (`'150000' + '50000' === '15000050000'`) pada ringkasan transfer.

```typescript
// File: src/app/transfer/transfer-form.component.ts (benar)
// Letakkan importProvidersFrom(LegacyAuditModule) hanya di app.config.ts
@Component({
  selector: 'fc-transfer-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<form [formGroup]="form"></form>`,
})
export class TransferFormComponent {
  private readonly fb = inject(NonNullableFormBuilder);

  readonly form = this.fb.group({
    amountIdr: this.fb.control<number>(150_000, [Validators.required, Validators.min(1)]),
  });
}
```

> [!WARNING]
> **Jebakan:** Alat `ng generate @angular/core:standalone` dapat meluluskan kompilasi, tetapi tetap menyisakan `NgZone.run()` atau `setTimeout()` lama yang tidak terdeteksi compiler TypeScript. Hati-hati juga terhadap library eksternal lama yang secara diam-diam mengasumsikan `Zone.js` tersedia di `globalThis.Zone`—selalu jalankan audit runtime di browser staging tanpa `zone.js` dan pantau `window.addEventListener('unhandledrejection', ...)` serta console error.

## Di dunia nyata

Pada organisasi perbankan atau BUMN yang mengelola portal operasional seperti **FinCore Portal** (`portal.fincore.test`, terhubung ke API `api.fincore.test`), migrasi Angular klasik jarang dikerjakan sebagai proyek terisolasi di luar backlog bisnis. Pola industri yang terbukti berhasil adalah mengalokasikan sekitar 15–20% kapasitas setiap sprint untuk melunasi utang teknis migrasi berdasarkan urutan risiko operasional dan frekuensi perubahan file (*hotspots* di riwayat Git).

Pendekatan bertahap yang umum dijalankan di lingkungan berregulasi ketat mencakup enam fase terukur:

| Fase | Fokus utama | Gerbang keluar (exit criteria) | Mitigasi risiko |
|---|---|---|---|
| Fase 0 | Inventarisasi & baseline | Seluruh `@NgModule`, `*ngIf`, `@Input()`, `NgZone`, dan `MatLegacy*` terpetakan beserta pemilik modul | Laporan `MigrationReadinessService` & daftar ADR disetujui tech lead |
| Fase 1 | Upgrade hop-by-hop ke v22 | `ng build`, `tsc --noEmit`, unit test Vitest, dan E2E Playwright hijau di setiap hop mayor | Snapshot rilis & artefak rollback per hop |
| Fase 2 | `standalone` + `control-flow` | Tidak ada lagi komponen baru dengan `NgModule` atau `*ngIf`/`*ngFor`; `@for` memakai `track` stabil | Satu domain fitur per PR; ratchet rule di CI |
| Fase 3 | `inject()` + Typed Forms | Service baru/hasil refactor memakai `inject()`; seluruh form transaksi nominal rupiah bebas `UntypedFormGroup` | Pengujian validasi batas nominal `id-ID` dan timezone cabang |
| Fase 4 | `signal-input-migration` + Material M3 | Seluruh komponen shared memakai `input()`/`computed()` dan bebas `MatLegacy*` | Pengujian interaksi melalui CDK `ComponentHarness` |
| Fase 5 | Cutover Zoneless | `zone.js` dihapus dari `package.json` dan `angular.json`; `provideZonelessChangeDetection()` aktif penuh | Smoke test staging untuk `BR-01` (maker-checker) & `BR-04` (masking PII) |

Pada fase akhir di sebuah portal finansial internal, manfaat teknis dari penghapusan `zone.js` dan konsolidasi Standalone langsung terasa dalam angka yang relevan bagi tim SRE maupun auditor:

- **Bundle awal lebih ramping** sehingga workstation cabang di jaringan berlatensi tinggi memuat antarmuka pencarian CIF lebih cepat.
- **Stack trace observability lebih bersih** di OpenTelemetry dan Sentry karena error tidak lagi tenggelam di dalam belasan frame `ZoneDelegate.invokeTask`, mempercepat root-cause analysis ketika terjadi insiden `5xx` atau kegagalan validasi transaksi.
- **Kepatuhan format lokal konsisten** karena refactor komponen menjadi momen ideal untuk menstandarkan integer rupiah via `Intl.NumberFormat('id-ID', ...)` serta konversi timestamp UTC ISO-8601 ke zona waktu cabang (`Asia/Jakarta`, `Asia/Makassar`, atau `Asia/Jayapura`) tanpa mutasi state liar.
- **Pengujian jauh lebih cepat dan deterministik** karena seluruh pengujian unit berpindah ke Vitest 5 tanpa overhead patch Zone.js di setiap `beforeEach`/`it`.

Catatan penting untuk lingkungan teregulasi: seluruh bukti migrasi—mulai dari hasil `uji.ps1`, daftar PR schematic, hasil pengujian aksesibilitas, hingga tanda tangan uji regresi alur maker-checker—sebaiknya disimpan sebagai jejak perubahan di sistem tiket agar mudah ditelusuri saat audit internal maupun audit eksternal teknologi informasi.

## Latihan

Seluruh latihan berikut terhubung langsung ke solusi terverifikasi di subfolder `./solusi/latihan-1/` hingga `./solusi/latihan-4/`. Setiap folder memiliki `package.json`, `tsconfig.json`, implementasi di `src/`, serta pengujian Vitest 5 di `test/` yang dijalankan otomatis oleh `kode/uji.ps1`.

1. **[Dasar] Latihan 1 (`solusi/latihan-1/`) — Deteksi pola Angular klasik (`detectLegacyAngularPatterns`)**
   Buka `solusi/latihan-1/src/legacy-detector.ts` dan `solusi/latihan-1/test/legacy-detector.test.ts`. Implementasikan fungsi murni `detectLegacyAngularPatterns(source: string): string[]` yang memindai teks source code dan mengembalikan daftar label pola yang ditemukan: `'@NgModule'`, `'*ngIf'`, `'@Input()'`, dan `'NgZone'`. Sebagai pengayaan opsional di proyek pribadi Anda, Anda dapat memperluas pola tersebut untuk mendeteksi `*ngFor` atau `UntypedFormGroup`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di dalam `solusi/latihan-1/` lulus hijau dengan pengujian menemukan keempat pola (`['@NgModule', '*ngIf', '@Input()', 'NgZone']`).

2. **[Dasar] Latihan 2 (`solusi/latihan-2/`) — Perencana jalur upgrade bertahap (`planUpgradePath`)**
   Buka `solusi/latihan-2/src/upgrade-planner.ts` dan `solusi/latihan-2/test/upgrade-planner.test.ts`. Implementasikan fungsi `planUpgradePath(fromMajor: number, toMajor = 22): number[]` yang menghasilkan daftar hop versi mayor berurutan dari `fromMajor + 1` hingga `toMajor`, dan mengembalikan array kosong `[]` apabila `fromMajor >= toMajor`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di dalam `solusi/latihan-2/` lulus hijau (`planUpgradePath(18, 22)` menghasilkan `[19, 20, 21, 22]` dan `planUpgradePath(22, 22)` menghasilkan `[]`).

3. **[Menengah] Latihan 3 (`solusi/latihan-3/`) — Evaluator kompatibilitas Zoneless (`evaluateZonelessCompatibility`)**
   Buka `solusi/latihan-3/src/zoneless-compat.ts` dan `solusi/latihan-3/test/zoneless-compat.test.ts`. Definisikan interface `ComponentProfile` (`usesSignalsOrOnPush`, `mutatesStateOutsideZone`, `importsZoneJs`) lalu implementasikan fungsi `evaluateZonelessCompatibility(profile: ComponentProfile): boolean` yang hanya mengembalikan `true` bila komponen sudah memakai Signals/`OnPush`, tidak memutasi state di luar zone tanpa pemberitahuan, dan tidak meng-import `zone.js`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di dalam `solusi/latihan-3/` lulus hijau untuk skenario komponen siap Zoneless (`true`) maupun komponen yang masih melakukan mutasi liar (`false`).

4. **[Tantangan] Latihan 4 (`solusi/latihan-4/`) — Generator urutan perintah schematic CLI (`generateCliMigrationCommands`)**
   Buka `solusi/latihan-4/src/cli-migrations.ts` dan `solusi/latihan-4/test/cli-migrations.test.ts`. Implementasikan fungsi `generateCliMigrationCommands(): readonly string[]` yang mengembalikan keempat perintah schematic migrasi resmi Angular CLI dalam urutan yang benar: `standalone` → `control-flow` → `inject` → `signal-input-migration`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di dalam `solusi/latihan-4/` lulus hijau dengan panjang array tepat `4`, elemen pertama mengandung `standalone`, dan elemen terakhir mengandung `signal-input-migration`.

## Ringkasan

- Migrasi dari Angular klasik (`NgModule`, `Zone.js`, `*ngIf`/`*ngFor`, nested `subscribe()`, untyped `FormGroup`, Angular Material/CDK v14 legacy) paling aman dijalankan memakai pendekatan Strangler Fig bertahap di dalam satu repository, bukan big-bang rewrite.
- Pada mode Zoneless (`provideZonelessChangeDetection()`), Angular tidak lagi memantau API asinkron browser lewat monkey-patching `Zone.js`, melainkan bergantung pada notifikasi eksplisit dari Signal, binding event template, Signal input, `async` pipe, atau `ChangeDetectorRef.markForCheck()`.
- Urutan migrasi resmi yang mengurangi konflik AST dan menjaga kejelasan review PR adalah `ng update` satu hop per versi mayor → `@angular/core:standalone` → `@angular/core:control-flow` → `@angular/core:inject` → `@angular/core:signal-input-migration`.
- Selama masa transisi, `importProvidersFrom()` menjembatani provider dari `NgModule` lama ke `bootstrapApplication()`, tetapi wajib dikarantina di konfigurasi root/rute boundary dan tidak boleh bocor ke komponen Standalone.
- Refactoring ke Zoneless sangat krusial bagi aturan perbankan seperti persetujuan maker-checker (`BR-01`) dan penutupan otomatis PII sesuai UU PDP (`BR-04`), karena mutasi properti biasa di callback timer atau WebSocket dapat memicu stale UI.
- Kombinasi `MigrationReadinessService`, ratchet rule di CI, strict TypeScript 6 (`strictTemplates: true`), dan pengujian Vitest 5 dalam mode Zoneless menjaga kualitas kode dan mencegah regresi pola klasik masuk kembali.
- Menghapus `zone.js` menurunkan ukuran bundle awal (pada proyek contoh `./kode/` total awal hanya `106.01 kB` mentah / `31.90 kB` transfer) sekaligus membersihkan stack trace error produksi.

## Referensi resmi

- [Angular Docs: Standalone Migration Schematic](https://angular.dev/reference/migrations/standalone)
- [Angular Docs: Control Flow Migration](https://angular.dev/reference/migrations/control-flow)
- [Angular Docs: Inject Function Migration](https://angular.dev/reference/migrations/inject-function)
- [Angular Docs: Signal Inputs Migration](https://angular.dev/reference/migrations/signal-inputs)
- [Angular Docs: Zoneless Change Detection](https://angular.dev/guide/zoneless)
- [RxJS Docs: Flattening Operators (`switchMap` & `exhaustMap`)](https://rxjs.dev/api/operators/switchMap)
- [Vitest Documentation](https://vitest.dev/guide/)
- [Playwright Documentation](https://playwright.dev/docs/intro)
- [MDN Web Docs: `Intl.NumberFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat)

## Checkpoint capstone

- [x] Seluruh komponen dan service di [Capstone FinCore Portal Milestone M5](../../capstone-fincore-portal/README.md) menggunakan Standalone, Signals, `OnPush`, dan Zoneless tanpa ketergantungan `NgModule` atau `zone.js`.
- [x] Audit `MigrationReadinessService` dan rangkaian verifikasi `kode/uji.ps1` lulus 7/7 termasuk `ng build`, `tsc --noEmit`, dan pengujian Vitest 5 pada mode `provideZonelessChangeDetection()`.
- [ ] Seluruh alur bisnis kritis di FinCore Portal—khususnya validasi tombol persetujuan maker-checker (`BR-01`) dan penutupan otomatis tampilan NIK masked (`BR-04`)—telah Anda tinjau ulang agar bebas mutasi properti biasa di callback asinkron eksternal.
- [ ] Ratchet rule CI dan [ADR](../../../05-lampiran/glosarium.md#adr) jadwal penghapusan sisa `importProvidersFrom()` (bila mengintegrasikan library pihak ketiga lama) telah terdokumentasi di repository tim.

---

**Navigasi:** [← Modul 28: Dynamic Forms & Enterprise Data Grid](../28-dynamic-forms-approval-workflow-dan-enterprise-data-grid/README.md) · [Bagian VI: Integrasi & Topik Khusus](../README.md) · [Modul 30: CLI Schematics, Builders & CDK Overlay →](../30-angular-cli-schematics-custom-builders-dan-cdk-overlay/README.md) · [Silabus](../../../SILABUS.md)
