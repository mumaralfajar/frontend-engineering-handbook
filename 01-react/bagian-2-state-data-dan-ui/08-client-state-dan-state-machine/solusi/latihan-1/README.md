<!-- File: README.md -->
# Solusi Latihan 1 · Pure Discriminated Union FSM Reducer

Menunjukkan reducer murni Finite State Machine (`idle | editing | saving | saved | error`) yang menolak transisi ilegal dan mencegah double-submit.


Mengapa pola ini dipakai: memisahkan transisi state ke reducer murni mencegah impossible state dan memungkinkan pengujian unit cepat tanpa me-render komponen React.
```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
```
