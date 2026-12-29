# MineLess

Game voxel sandbox berbasis browser menggunakan Three.js.

## Main menu dan versi terbaru
- GitHub Pages: https://danishgisam61-cmyk.github.io/MineLess/
- Versi terbaru: [MineLess V1.4 — Landscape Survival](./versions/v1.4.html)
- V1.4 memakai world berukuran 80×80 blok, landscape HUD, joystick sentuh, kontrol PC, hotbar 5 blok, dan penempatan blok berbasis grid.

## Kontrol
- **PC:** W/A/S/D untuk bergerak, mouse untuk melihat, Space untuk melompat, klik kiri untuk menghancurkan, klik kanan untuk memasang, tombol 1–5 memilih blok.
- **HP/tablet:** gunakan posisi landscape; joystick kiri untuk bergerak, geser area kanan untuk melihat, dan tombol aksi di kanan.
- Perangkat harus memiliki koneksi internet untuk memuat Three.js dari CDN.

## Struktur
- `index.html` — main menu MineLess.
- `versions/v1.1.html` — fondasi dunia awal.
- `versions/v1.2.html` — interaksi blok awal.
- `versions/v1.3.html` — inventory/hotbar prototype.
- `versions/v1.4.html` — landscape survival, world lebih luas, kontrol dan sistem blok yang diperbarui.
- `tests/smoke.mjs` — uji browser otomatis untuk V1.4.

MineLess masih dalam tahap pengembangan. Multiplayer dan penyimpanan dunia belum tersedia.
