CAMPUS DEVELOPMENT — PROTOTIPE WEBSITE

CARA MENJALANKAN
1. Ekstrak folder campus-presentation.
2. Buka index.html melalui browser modern. Untuk pemuat model GLB dan modul JavaScript, paling baik jalankan melalui server lokal (misalnya VS Code Live Server atau: python -m http.server 8000).
3. Buka http://localhost:8000.
4. Pada bagian 3D Explorer, pilih file .glb atau .gltf hasil konversi SketchUp.

ISI PROTOTIPE
- Halaman pembuka dan profil Gedung TU & Pimpinan.
- Informasi dimensi/elevasi dari gambar kerja.
- Denah lantai 1 dan 2 hasil render PDF.
- Tautan ke PDF gambar kerja.
- Penampil 3D Three.js yang otomatis memuat models/masterplan.glb.
- Model masterplan GLB terpasang; pengguna juga tetap dapat memilih file GLB/GLTF lain dari komputer.

CATATAN MODEL
File models/masterplan.glb merupakan model 3D masterplan yang disertakan dalam paket. Browser tidak menampilkan SKP secara langsung. Masterplan dimuat otomatis saat halaman dibuka; model lain dapat dimuat melalui pemilih file GLB.

KONTEN TEKNIS BERSUMBER DARI 2 LEMBAR PDF YANG DISEDIAKAN. Informasi di luar kedua lembar tersebut tidak ditambahkan.

Untuk hosting online, unggah isi folder ini ke layanan hosting statis seperti Vercel atau Netlify. Pastikan file model GLB juga diunggah pada tahap final jika ingin 3D tampil tanpa perlu dipilih manual.


UPDATE: Masterplan 3D terintegrasi di bagian Masterplan; roadmap 6 tahap; rendering viewer ditingkatkan dengan HDRI presets, PBR environment lighting, directional shadows, ground plane, dan exposure control.
test
