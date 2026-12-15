# Solusi Latihan 3 — Sanitasi Output Markdown/HTML LLM dengan DOMPurify

## Mengapa Pendekatan Ini Dipilih

Dokumen RAG atau prompt user dapat menyisipkan payload XSS ke dalam respons Markdown model bahasa. Menggunakan allowlist tag ketat pada `DOMPurify.sanitize` menyingkirkan tag berbahaya serta skema `javascript:` sebelum dimasukkan ke DOM.
