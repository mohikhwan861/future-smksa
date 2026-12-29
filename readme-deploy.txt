FUTURE SMKSA — WEBSITE UPDATE

Isi paket:
- index.html, style.css, app.js
- models/masterplan.glb (model 3D yang disertakan dalam ZIP asli)
- assets/ (visualisasi Gedung TU, denah lantai, dan PDF gambar kerja)

Pembaruan:
- Branding website diperbarui menjadi FUTURE SMKSA.
- Navigasi dan direktori enam tahap pengembangan dibuat lebih jelas.
- Ditambahkan direktori ruang lingkup untuk seluruh enam tahap.
- Tahap 01 terhubung ke halaman detail Gedung TU beserta dokumen yang tersedia.
- Tahap 02–06 menampilkan cakupan pekerjaan sesuai informasi yang tersedia dalam paket sumber.
- Viewer 3D tetap menggunakan Three.js dan model GLB asli.
- Landscape prosedural dengan koordinat perkiraan dinonaktifkan agar tidak menampilkan jalan/taman yang tidak tervalidasi oleh site plan.
- Model GLB sumber tidak diubah.

Catatan konten:
- Paket sumber ini berisi model `models/masterplan.glb`, bukan `masterplan-clean.glb`.
- Paket sumber berisi denah lantai 1 dan 2 Gedung TU, bukan site plan 2D keseluruhan kawasan.
- Dokumen teknis tambahan untuk Tahap 02–06 belum ada di paket ini. Direktori menandai keterbatasan tersebut secara transparan.
- Tidak ada progres pembangunan atau persentase penyelesaian yang ditampilkan karena datanya belum diberikan.

Deployment Netlify:
1. Ekstrak ZIP.
2. Pastikan `index.html` berada di root folder.
3. Upload folder hasil ekstraksi melalui Netlify > Deploys > Deploy manually.
4. Uji viewer 3D, navigasi, tautan dokumen, dan tampilan ponsel.

Optimasi kredit:
- Lakukan perubahan beberapa bagian sekaligus sebelum production deploy.
- Preview deploy dapat digunakan untuk pemeriksaan sebelum publikasi.
