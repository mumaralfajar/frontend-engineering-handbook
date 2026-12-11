# Solusi Latihan 2 · Reproduksi & Perbaikan Stale Closure

Solusi untuk **Latihan 2 · [Menengah]** pada [materi modul F06](../../README.md).

## Kenapa solusinya begini

Bug stale closure di hook atau timer muncul karena callback membaca snapshot variabel primitif lama dari render sebelumnya. Memakai updater fungsional (`setState(prev => prev + 1)`) atau membaca dari kotak referensi mutable bersama (`stateRef.current`) membuat pembaruan selalu berhitung di atas nilai paling baru meskipun dijalankan berturut-turut dalam batch yang sama.

## Menguji

```powershell
npm test
```
