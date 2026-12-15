# DesainKu — Kotak Alat Desain

Website/PWA alat bantu desain untuk Muhammad. Bisa dipasang sebagai pintasan di layar utama HP setelah di-deploy lewat HTTPS (misalnya Vercel).

## Fitur

- Palet warna dari foto: warna dominan diambil otomatis, tap untuk copy kode hex.
- Generator palet warna harmonis + simpan palet favorit (localStorage).
- Ukuran siap pakai sosmed/cetak + konversi cm ke pixel berdasarkan DPI.
- Kompres & resize gambar langsung di browser, lalu unduh.
- Watermark teks pada gambar dengan pilihan posisi dan transparansi.

Semua pengolahan gambar terjadi di perangkat pengguna; tidak ada gambar yang di-upload ke server. Tidak ada database dan tidak ada login.

- Hapus background AI: model MODNet (Xenova/modnet, Apache-2.0) dijalankan di browser lewat Transformers.js, model terkuantisasi sekitar 7 MB diunduh sekali lalu tersimpan di cache browser; foto tidak di-upload. Paling bagus untuk foto orang.
