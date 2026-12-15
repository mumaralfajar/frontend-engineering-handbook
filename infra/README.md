# Infrastruktur Lokal Opsional

Folder ini menyediakan [`docker-compose.yml`](docker-compose.yml) untuk service pendukung yang baru dipakai mulai **Bagian III (Modul 13 ke atas)**: autentikasi OIDC/PKCE (Keycloak), database Next.js BFF opsional (PostgreSQL + Redis), SMTP lokal (Mailpit), dan observability browser/SSR (Grafana + OpenTelemetry Collector).

**Anda tidak memerlukan Docker** untuk seluruh modul `00-fondasi`, Bagian I (`01–07`), maupun Bagian II (`08–12`) di ketiga track. Modul-modul awal berjalan 100% ringan menggunakan MSW 3 dan mock server Node lokal.

> [!CAUTION]
> **Keamanan:** konfigurasi ini **hanya untuk belajar di mesin lokal**. Kredensial default di [`.env.example`](.env.example) sengaja sederhana dan Keycloak berjalan dalam mode development HTTP tanpa TLS.

---

## Pemisahan port dengan `backend-engineering-handbook`

Nama project Compose adalah `belajar-frontend` dengan network `belajar-frontend-net` dan seluruh port host digeser agar bisa berjalan bersamaan dengan `infra/` milik [backend-engineering-handbook](https://github.com/mumaralfajar/backend-engineering-handbook) tanpa bentrok port maupun container:

| Service | Profile | Port host (`frontend`) | Port host (`backend`) | Kredensial default |
|---|---|---|---|---|
| PostgreSQL 19 | `postgres`, `nextjs` | `55433` | `5432` | `postgres` / `postgres` (DB `nusamarket`) |
| Redis 8 | `redis`, `nextjs` | `16379` | `6379` | password `redis` |
| Keycloak 26 | `keycloak`, `auth` | `18180` | `8180` | `admin` / `admin` |
| Mailpit SMTP / UI | `mail`, `auth` | `11025` / `18025` | `1025` / `8025` | tanpa login |
| Grafana / OTLP / Prometheus | `observability` | `13300` / `14317–14318` / `19090` | `3300` / `4317–4318` / `9090` | `admin` / `admin` |

> [!TIP]
> Bila Anda ingin menghubungkan **AntreRapi Console** (React) ke API **NestJS**, atau **FinCore Portal** (Angular) ke API **Spring Boot** milik `backend-engineering-handbook`, cukup nyalakan backend beserta Keycloak di repo backend dan arahkan base URL `.env` aplikasi frontend ke port API/Keycloak backend tersebut.

---

## Menjalankan dan menghentikan

Jalankan dari dalam folder `infra/`:

```powershell
Set-Location .\infra

# Contoh: nyalakan Keycloak dan Mailpit untuk modul Auth
docker compose --profile auth up -d --wait

# Contoh: nyalakan PostgreSQL dan Redis untuk modul Next.js BFF
docker compose --profile nextjs up -d --wait

# Contoh: nyalakan OpenTelemetry + Grafana
docker compose --profile observability up -d
```

Folder `keycloak/realms/` menyertakan [`antrerapi-realm.json`](keycloak/realms/antrerapi-realm.json) untuk latihan lokal Modul 13+ (`owner@salon-melati.test`, `admin@salon-melati.test`, `staff@salon-melati.test`).

```powershell
# Hentikan semua profile tanpa menghapus volume data
docker compose --profile "*" down
```

Menghapus data volume uji lokal:

```powershell
docker compose --profile "*" down -v
```

---

## Troubleshooting Windows

- **Rentang port terblokir WinNAT / Hyper-V:** bila `docker compose up` gagal bind port tertentu di Windows, periksa rentang port terpesan lewat `netsh interface ipv4 show excludedportrange protocol=tcp`, lalu override variabel `FE_*_PORT` di `infra/.env` (salin dari `.env.example`).
- **Docker tidak perlu menyala di Fase 1–3:** jika belum memasang atau menyalakan Docker Desktop, jalankan `pwsh -NoProfile -File .\scripts\cek-lingkungan.ps1 -TanpaOpsional` di root repository.
