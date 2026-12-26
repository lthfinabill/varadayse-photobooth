# Panduan ukuran font (semua halaman selain Home)

Font: Sora. Class ada di `src/styles/index.css`; pakai class-nya, jangan menulis ukuran sendiri.

| Class | Dipakai untuk | HP | ≥640px | ≥768px | Tebal |
| --- | --- | --- | --- | --- | --- |
| `page-title` | Judul halaman (`h1`) | 25.6px | 36px | 60px | 600 |
| `page-desc` | Deskripsi di bawah judul, maks. lebar 440px | 11px | 11px | 12px | 400 |
| `section-title` | Judul bagian atau kartu | 14px | 14px | 16px | 600 |
| `body-text` | Isi paragraf | 12px | 12px | 14px | 400 |

Di HP dengan tinggi layar ≤600px, `page-title` menjadi 22.4px.

Posisi judul halaman: paling atas konten (`py-4 md:py-10`), rata tengah, isi halaman di bawahnya.

Panel admin tidak mengikuti skala ini.
