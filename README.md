# FRESHIA (Kelompok 5)

Aplikasi mobile cross-platform untuk membantu mengecek tingkat kesegaran buah, memantau sisa masa layak makan, dan memberikan rekomendasi resep olahan untuk mengurangi food waste.

Mata Kuliah: IF670L - Cross Mobile Platform (UAS Praktikum Ganjil 2026/2027)  
Dosen: Vincentius Kurniawan  
Universitas Multimedia Nusantara

## Anggota Kelompok

| No | Nama | NIM | Peran |
| :-: | :--- | :--- | :--- |
| 1 | Callista Jasmine Bandono | 00000110963 | Full-Stack Architecture, AI Pipeline, Backend Proxy & Deployment |
| 2 | Alya Azzahra | 00000109443 | Autentikasi, Pengujian QA, Dokumentasi & Pengelolaan Risiko |
| 3 | Alya Virgia Aurelline | 00000111025 | UI/UX Design, Halaman Resep, Bookmark & Profil |
| 4 | Rio Hawari Putra Hakim | 00000109470 | Scanner, Integrasi Database & Fitur History/Reminder |

## Tautan Penting

- Repository GitHub: https://github.com/callistajb/freshia
- Live Web & Backend API (EAS Hosting): https://freshia.expo.app
- Signed Release APK (EAS Build `d3413d8c`): https://expo.dev/artifacts/eas/3GjWvFX4c7uFVVk_EDS_0yEdJnyJ69VhqgRJiqvWktA.apk
- Halaman EAS Build: https://expo.dev/accounts/callistajb/projects/freshia/builds/d3413d8c-08ac-4a72-92e0-6ee727bdbaf3
- Video Demo (Google Drive): https://drive.google.com/drive/folders/1Rtx8vcFouAr24ruxdyIAZIxu2TrR-2sb

## Akun Demo / Cara Login

Aplikasi bisa langsung dicoba dengan dua cara:
1. Login langsung menggunakan tombol **Google** di halaman Sign In (didukung di Web dan Android APK).
2. Daftar akun uji baru lewat halaman **Sign Up** dengan email uji apa saja (contoh: `demo.freshia@example.com`, password minimal 6 karakter) tanpa perlu verifikasi manual.

## Fitur Utama & Tech Stack

- React Native 0.88.1, React 19.3.0, TypeScript 6.0, Expo SDK 58, Expo Router (`web.output: "static"` + `apiRoutes: true`).
- 4 Server API Routes di `src/app/api/` (`/api/analyze`, `/api/estimate-scale`, `/api/recipes`, `/api/upload`) yang dijaga `src/server/authGuard.ts` (verifikasi Firebase ID Token, rate limit per UID, batas ukuran payload). Tidak ada API key pihak ketiga di sisi klien.
- Firebase Authentication, Cloud Firestore (`firestore.rules`), dan penyimpanan lokal `AsyncStorage` untuk mode offline-first.
- Fitur native perangkat: kamera & galeri (`expo-camera`, `expo-image-picker`, kompresi gambar `expo-image-manipulator`) serta notifikasi lokal terjadwal di HP (`expo-notifications`) untuk pengingat buah matang (jika discan mentah), H-1 (24 jam), dan 12 jam sebelum lewat masa layak makan.
- Tampilan responsif untuk HP (floating bottom tab) dan Web Desktop/Tablet (sidebar navigasi kiri dan grid 2 kolom).

## Cara Menjalankan Secara Lokal

1. Clone repository:
   ```bash
   git clone https://github.com/callistajb/freshia.git
   cd freshia
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Siapkan environment variables dengan menyalin `.env.example` menjadi `.env`, lalu isi konfigurasi Firebase (`EXPO_PUBLIC_FIREBASE_*`) dan server secrets (`GEMINI_API_KEY`, `ROBOFLOW_API_KEY`, `ROBOFLOW_MODEL_ID`, `CLOUDINARY_*`, `FIREBASE_WEB_API_KEY`):
   ```bash
   cp .env.example .env
   ```
4. Jalankan aplikasi:
   ```bash
   npx expo start -c
   ```
   Tekan `w` untuk membuka di browser (`http://localhost:8081`) atau scan QR Code lewat Expo Go.
5. Menjalankan pengujian:
   ```bash
   npx tsc --noEmit
   npm test
   node run_security_and_live_api_tests.mjs
   ```
