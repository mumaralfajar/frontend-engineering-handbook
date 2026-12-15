# Solusi Latihan 3 — Supply Chain Policy Gate & Audit Lisensi SBOM

## Mengapa Pendekatan Ini Dipilih

Keamanan rantai pasok bukan hanya soal CVE, tetapi juga determinisme lockfile (`--frozen-lockfile`) dan kepatuhan lisensi dependensi transitif melalui [SBOM](../../../../../05-lampiran/glosarium.md#sbom). Menjadikan pemeriksaan ini gate otomatis di CI mencegah paket berisiko lolos ke artefak rilis produksi.
