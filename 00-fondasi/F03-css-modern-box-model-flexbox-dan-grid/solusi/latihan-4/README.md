# Solusi Latihan 4 · Debugger Jebakan Stacking Context

Solusi untuk **Latihan 4 · [Tantangan]** pada [materi modul F03](../../README.md).

## Kenapa solusinya begini

Nilai `z-index` tidak bersifat global; browser membandingkannya hanya antar-saudara di dalam Stacking Context yang sama. Pemicu non-positioning seperti `transform`, `opacity < 1`, `filter`, atau `isolation: isolate` pada leluhur mengunci seluruh overlay anak di dalam urutan lapis leluhur terluar (atau membentuk containing block baru yang ikut menjebak `position: fixed`). Dengan memeriksa pemicu konteks pada rantai leluhur (terluar menuju terdekat), membandingkan potensi seri `z-index` bila kompetitor muncul lebih akhir di DOM, serta mengecek clipping `overflow`, `diagnoseTrappedOverlay()` langsung menentukan alasan kekalahan visual beserta solusi portal DOM.

## Menguji

```powershell
npm test
```
