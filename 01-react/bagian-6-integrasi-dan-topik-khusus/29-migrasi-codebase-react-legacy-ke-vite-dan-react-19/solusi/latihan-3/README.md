# Solusi Latihan 3 — Adapter Inkremental Axios / Redux ke TanStack Query

## Mengapa Pendekatan Ini Dipilih

Mengganti seluruh Redux thunk dan instance Axios dalam satu pull request berisiko besar. Adapter `adaptAxiosToFetchJson` membungkus pemanggil lama menjadi `queryFn` standar agar fitur bisa bermigrasi ke TanStack Query satu per satu.
