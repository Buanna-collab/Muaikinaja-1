# MUSIKINAJA! - Your Music, Your World.

Pemutar musik PWA (HTML/CSS/JS, tanpa build). Katalog online: Jamendo (Creative Commons). Plus file musik milikmu sendiri.

## Pasang
1. Buat Client ID gratis di https://devportal.jamendo.com (Client ID itu publik).
2. Isi di `config.js` (`jamendoClientId`) ATAU lewat aplikasi: Pengaturan > Katalog Jamendo.
3. Unggah semua isi folder ke GitHub Pages (harus HTTPS agar PWA, offline, dan service worker aktif). Jangan lupa folder `js/` dan `icons/`.

## Fitur yang sudah diuji (browser otomatis, katalog & audio ditiru/mock)
Beranda, Jelajah (genre/mood/chart), Cari, Koleksi, Playlist (buat, ubah urutan, cover, bagikan tautan, playlist pintar), Album, Artis, pemutar (play/pause/next/shuffle/repeat/antrean/lirik LRC/sleep timer/Media Session), unduhan offline ke IndexedDB (jeda/lanjut), putar offline, upload file musik sendiri, equalizer, statistik, cadangan data, mode gelap/terang, tampilan HP.

## Belum ada / batasan
Login, sinkron antar perangkat, teman, playlist kolaboratif, dan AI cloud butuh backend: belum ada. Rekomendasi = aturan lokal. "Crossfade" = fade in/out. Lirik tidak disediakan katalog (hanya yang kamu tempel sendiri). Genre seperti Dangdut/K-pop/J-pop bisa kosong di Jamendo.
