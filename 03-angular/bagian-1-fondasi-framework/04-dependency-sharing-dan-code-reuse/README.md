# Modul 04 · Dependency Sharing & Code Reuse

**Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian I:** Fondasi Framework  
**Level:** Dasar  
**Estimasi:** ±4 jam  
**Prasyarat:** Memahami Signals, `DestroyRef`, dan komponen Standalone (Modul 01–03).

> **Ringkasan singkat:** Menguasai sistem [Dependency injection (DI)](../../../05-lampiran/glosarium.md#dependency-injection) hierarkis Angular 22 (`inject()`, `InjectionToken`, resolution modifiers `optional`/`self`/`skipSelf`/`host`), komposisi perilaku melalui `hostDirectives` serta `host` object, dan `Pipe` murni seperti `MaskNikPipe` (`BR-04` [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp)).

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Menyediakan dan mengonsumsi dependensi secara type-safe menggunakan `inject()` dan `InjectionToken` tanpa constructor boilerplate.
2. Memahami hierarki injector Angular (`root`, `EnvironmentInjector`, `providers`/`viewProviders` komponen) serta resolution modifiers (`{ optional: true }`, `{ self: true }`, `{ skipSelf: true }`, `{ host: true }`).
3. Menyusun ulang perilaku UI secara komposisional memakai `host` object dan `hostDirectives` (Directive Composition API).
4. Membangun `Pipe` murni (`pure: true` default) untuk transformasi tampilan data sensitif seperti masking NIK (`BR-04`) tanpa memutasi nilai model.

---

## Konsep

### 1. Hierarchical Dependency Injection & `inject()`

Di Angular 22, fungsi `inject()` menggantikan constructor parameter injection yang panjang:
- **`providedIn: 'root'`:** Singleton global yang tree-shakeable (hanya masuk bundle jika benar-benar di-inject).
- **`InjectionToken<T>`:** Kunci bertipe aman untuk konfigurasi portal (`FINCORE_CONFIG`) atau interface abstrak.
- **Resolution Modifiers:** `{ optional: true }` mengembalikan `null` bila token opsional tidak tersedia, sedangkan `{ skipSelf: true }` mencari ke injector parent.

```mermaid
flowchart LR
    A["Root Injector: AuditLogService & FINCORE_CONFIG"] --> B["Component Injector: BranchOverride"]
    B --> C["AppComponent: inject()"]
    D["AuditHoverDirective"] -->|"hostDirectives"| C
    E["MaskNikPipe"] -->|"3171********0001"| C
```

### 2. Directive Composition (`hostDirectives`) & Pure Pipes

Daripada membuat class inheritance yang kaku, Anda dapat menempelkan directive reusable ke komponen lain melalui `hostDirectives: [AuditHoverDirective]`. Sementara itu, `MaskNikPipe` berjalan murni (`pure: true`) hanya ketika input string NIK berubah, menjaga kepatuhan [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp) (`BR-04`).

### Legacy Bridge Note

Codebase Angular klasik memakai `constructor(@Optional() @SkipSelf() private audit?: AuditService)` serta `NgModule.forRoot(config)` untuk menyediakan token konfigurasi. Dengan `inject(AuditService, { optional: true, skipSelf: true })` dan fungsi `provideFinCore(config)` berbasis `makeEnvironmentProviders`, kode jauh lebih ringkas dan ramah tree-shaking.

---

## Praktik

Kode lab lengkap tersedia di [`kode/`](kode/README.md):

- [`kode/src/app/fincore.tokens.ts`](kode/src/app/fincore.tokens.ts) — `FINCORE_CONFIG` `InjectionToken` dan `AuditLogService`.
- [`kode/src/app/mask-nik.pipe.ts`](kode/src/app/mask-nik.pipe.ts) — `MaskNikPipe` sesuai `BR-04` UU PDP (`3171000000000001` -> `3171********0001`).
- [`kode/src/app/audit-hover.directive.ts`](kode/src/app/audit-hover.directive.ts) — directive dengan `host` object untuk `hostDirectives`.
- [`kode/src/app/app.component.ts`](kode/src/app/app.component.ts) — memakai `inject()`, `hostDirectives`, dan `MaskNikPipe`.

```powershell
cd 03-angular/bagian-1-fondasi-framework/04-dependency-sharing-dan-code-reuse/kode
.\uji.ps1
```

Hasil yang diharapkan: `ng build`, `tsc --noEmit`, `ng test --no-watch --no-progress`, dan `solusi/latihan-1..4` lulus (`7/7`).

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Selalu gunakan `@Injectable({ providedIn: 'root' })` untuk service stateless agar tree-shaking berjalan optimal, dan simpan masking data pribadi (`MaskNikPipe`) sebagai tampilan default sebelum pengungkapan ber-alasan (`BR-04`).

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Memanggil `inject()` di dalam callback asinkron (`setTimeout`, `subscribe`, atau event handler klik) akan melempar runtime error `NG0203`. `inject()` hanya boleh dipanggil di dalam injection context (field initializer, `constructor`, atau factory provider).

---

## Latihan

Seluruh latihan berada di folder [`kode/`](kode/README.md) dan kunci jawabannya di [`solusi/`](solusi/).

1. **Latihan 1 — Masking NIK Sesuai UU PDP `BR-04` (`solusi/latihan-1/`):**
   Implementasikan `maskNik(nik)` yang menyembunyikan 8 digit tengah NIK (`3171000000000001` -> `3171********0001`).
2. **Latihan 2 — `InjectionToken` & Provider Factory (`solusi/latihan-2/`):**
   Buat fungsi `provideFinCoreConfig(config)` yang membungkus `InjectionToken` secara type-safe.
3. **Latihan 3 — Pencari Hierarki Injector dengan `optional` (`solusi/latihan-3/`):**
   Tulis utilitas pembaca konfigurasi opsional yang fallback ke nilai default bila token tidak terdaftar di injector.
4. **Latihan 4 — Validator Konteks `inject()` (`solusi/latihan-4/`):**
   Buat `auditInjectUsage(source)` untuk memastikan `inject()` tidak dipanggil di dalam method event handler.

---

## Di dunia nyata

Pada `fincore.test`, puluhan modul fitur berbagi `AuditLogService` dan `MaskNikPipe` yang sama. `hostDirectives` memungkinkan tim menempelkan pelacakan akses audit ke tombol persetujuan maker-checker tanpa duplikasi logika di tiap komponen.

---

## Ringkasan

- `inject()` dan `InjectionToken` menyederhanakan Dependency Injection di Angular 22 sekaligus tetap type-safe.
- `hostDirectives` menggantikan inheritance komponen untuk berbagi perilaku DOM/event.
- Pure `Pipe` (`MaskNikPipe`) menjaga masking data sensitif UU PDP (`BR-04`) secara efisien.

---

## Referensi resmi

- [Angular Docs: Dependency Injection (`inject()`)](https://angular.dev/guide/di)
- [Angular Docs: Directive Composition API](https://angular.dev/guide/directives/directive-composition-api)

---

## Checkpoint capstone

- [ ] Seluruh service menggunakan `inject()` DI modern dan masking NIK (`BR-04`) tersedia sebagai pure Pipe pada [Capstone FinCore Portal Milestone M1](../../capstone-fincore-portal/README.md).

---

**Navigasi:** [← Modul 03: Reactivity, Lifecycle & Side Effect](../03-reactivity-lifecycle-dan-side-effect/README.md) · [Modul 05: Routing & Navigasi →](../05-routing-dan-navigasi/README.md) · [Silabus](../../../SILABUS.md)
