# Solusi Latihan 4 · Auditor Critical Rendering Path

Solusi untuk **Latihan 4 · [Tantangan]** pada [materi modul F01](../../README.md).

## Kenapa solusinya begini

HTML parser berhenti saat bertemu `<script src="...">` sinkron karena script tersebut bisa mengubah DOM (`document.write`). Selain itu, apabila `<link rel="stylesheet">` diletakkan sebelum inline `<script>`, JavaScript parser tetap harus menunggu CSSOM selesai dibangun karena script boleh membaca gaya terhitung (`getComputedStyle`). Memakai `<script type="module">` atau atribut `defer` menjaga parsing HTML tetap lancar tanpa menunda First Paint.

## Menguji

```powershell
npm test
```
