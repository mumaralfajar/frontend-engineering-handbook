# Solusi Latihan 2 · Fake Timer & Spy untuk Controller Cooldown OTP

## Mengapa solusi ini dirancang demikian

Menggunakan jeda tunggu nyata (`setTimeout` 60 detik) di automated test membuat suite berjalan lambat dan rentan gagal (flaky). Dengan `vi.useFakeTimers()` bersama `vi.advanceTimersByTime()` di Vitest 5, kita dapat memajukan waktu simulasi 60 detik hanya dalam kurang dari 1 milidetik sekaligus memastikan `onTick` dipanggil lewat `vi.spyOn` tanpa membocorkan timer antar-test berkat `vi.useRealTimers()` di `afterEach`.

## Cara menguji

```powershell
pnpm install
pnpm run typecheck
pnpm test
```
