# FRESHIA — AI Fruit Freshness & Zero-Waste Assistant

**Mata Kuliah:** IF670L — Cross Mobile Platform (UAS Praktikum Ganjil 2026/2027)  
**Dosen:** Vincentius Kurniawan  
**Universitas Multimedia Nusantara (UMN)**

---

## 1. Informasi Kelompok (Kelompok 5)

| No | Nama Lengkap | NIM | Peran |
| :-: | :--- | :--- | :--- |
| 1 | **Callista Jasmine Bandono** | `00000110963` | Full-Stack Architecture, AI Pipeline, Backend Proxy & Deployment |
| 2 | **Alya Azzahra** | `00000109443` | Autentikasi, Pengujian QA, Dokumentasi & Pengelolaan Risiko |
| 3 | **Alya Virgia Aurelline** | `00000111025` | UI/UX Design, Halaman Resep, Bookmark & Profil |
| 4 | **Rio Hawari Putra Hakim** | `00000109470` | Scanner, Integrasi Database & Fitur History/Reminder |

---

## 2. Tautan Rilis, Repositori & Berkas Besar

- **GitHub Repository:** https://github.com/callistajb/freshia
- **Live Production Web & Server API (Expo EAS Hosting):** https://freshia.expo.app
- **Signed Release Android `.apk` (Expo EAS Build — Build ID `d3413d8c`):**  
  https://expo.dev/artifacts/eas/3GjWvFX4c7uFVVk_EDS_0yEdJnyJ69VhqgRJiqvWktA.apk
- **Halaman Detail EAS Build:**  
  https://expo.dev/accounts/callistajb/projects/freshia/builds/d3413d8c-08ac-4a72-92e0-6ee727bdbaf3
- **Google Drive Mirror (Video Demo 5–7 Menit & File `.apk` 129 MB):**  
  `[Tempel link Google Drive folder/file yang sudah di-set Anyone with the link -> Viewer di sini]`

---

## 3. Kredensial Akun Demo (Testing Account)

Penguji/dosen dapat langsung mencoba aplikasi menggunakan salah satu cara berikut:
- **Opsi 1 — Google Sign-In:** Klik tombol **Google** pada halaman *Sign In* (mendukung Web & Android `.apk` melalui callback `freshia:///expo-auth-session`).
- **Opsi 2 — Daftar Akun Uji Baru (Email/Password):** Klik **Sign Up** → masukkan nama & email uji (mis. `demo.freshia@example.com`, kata sandi minimal 6 karakter) → langsung aktif tanpa verifikasi manual.

*(Sesuai ketentuan keamanan UAS, tidak ada kata sandi pribadi asli yang dicantumkan di repositori maupun README ini.)*

---

## 4. Ringkasan Fitur & Arsitektur

- **Framework:** React Native `0.88.1`, React `19.3.0`, TypeScript `6.0`, Expo SDK `58`, Expo Router (`web.output: "static"` + `apiRoutes: true` → 21 static routes + 4 server API routes).
- **Zero-Secret Backend Proxy (`src/app/api/*+api.ts` & `src/server/authGuard.ts`):**
  - `POST /api/analyze` — Roboflow object detection + Gemini Vision multi-model fallback.
  - `POST /api/estimate-scale` — AI Auto-Scale Estimation untuk Mode Bisnis & Mode Pribadi.
  - `POST /api/recipes` — Generator resep zero-waste adaptif.
  - `POST /api/upload` — Signed upload foto buah ke Cloudinary (SHA-1 di sisi server).
  - Seluruh endpoint dilindungi verifikasi **Firebase ID Token (`Authorization: Bearer <token>`)**, sliding-window rate limiter per UID, dan batas ukuran payload (`6 MB` / `16 KB`).
- **Cloud Database & Offline-First:** Firebase Authentication + Cloud Firestore (`firestore.rules` dengan isolasi kepemilikan `request.auth.uid`) + cache lokal `AsyncStorage` (pembacaan instan & bookmark resep offline).
- **Native Device Features:**
  - Kamera & Galeri (`expo-camera`, `expo-image-picker`) dengan kompresi gambar `640px` (`expo-image-manipulator`).
  - Notifikasi Lokal Terjadwal di HP (`expo-notifications`, `src/utils/fruitNotifications.ts`) — otomatis menjadwalkan pengingat saat buah **matang optimal** *(khusus buah yang dipindai saat mentah)*, **H-1 (24 jam)**, dan **12 jam** sebelum lewat masa layak makan, lengkap dengan tombol **Tes Notifikasi HP** di halaman Profil.
- **Tampilan Dual-Mode Responsif:**
  - **Desktop / Tablet Web (`>= 900px`):** Landing hero 2 kolom, kartu auth split-screen, Sidebar navigasi kiri permanen (`WebDesktopShell.tsx`), dan grid 2 kolom di History & Resep.
  - **Mobile (Android / iOS / Mobile Browser):** Floating bottom tab bar, modal konfirmasi hapus modern, dan collapsible compact header di halaman Profil.

---

## 5. Cara Menjalankan Proyek Secara Lokal

### Prasyarat
- Node.js **v20+** (disarankan Node.js 22/24) & npm.
- Aplikasi **Expo Go** di HP (opsional, untuk uji dev cepat) atau perangkat Android untuk menginstal `.apk`.

### Langkah-langkah
1. **Clone repositori**
   ```bash
   git clone https://github.com/callistajb/freshia.git
   cd freshia
   ```
2. **Install dependensi**
   ```bash
   npm install
   ```
3. **Konfigurasi Environment Variables**
   Salin `.env.example` menjadi `.env`:
   ```bash
   cp .env.example .env
   ```
   Lalu isi variabel berikut di `.env`:
   - **Client Public (`EXPO_PUBLIC_FIREBASE_*`):** konfigurasi Firebase Web SDK.
   - **Server-Only Secrets (TIDAK memakai awalan `EXPO_PUBLIC_`):** `GEMINI_API_KEY`, `ROBOFLOW_API_KEY`, `ROBOFLOW_MODEL_ID`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_UPLOAD_PRESET`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `FIREBASE_WEB_API_KEY`.
4. **Jalankan server pengembangan**
   ```bash
   npx expo start -c
   ```
   - Tekan `w` untuk membuka versi Web (`http://localhost:8081`).
   - Scan QR Code untuk membuka di perangkat seluler (atau `npx expo start --tunnel` jika berbeda jaringan Wi-Fi).
5. **Menjalankan Pengujian & Audit Keamanan**
   ```bash
   npx tsc --noEmit
   npm test
   node run_security_and_live_api_tests.mjs
   ```

---

## 6. Struktur Isi ZIP Pengumpulan (`Kelompok5_FRESHIA.zip`)

```text
Kelompok5_FRESHIA.zip
├── README.md
├── 01_Final_Report/
│   └── GC_Kelompok5_FinalReport.pdf
├── 02_Source_Code/                # Full-stack app + 4 API routes + tests (tanpa node_modules, dist, .env)
├── 03_Backend_and_Database/
│   ├── api_routes/                # Salinan referensi 4 Server API Routes + authGuard.ts
│   └── firestore.rules            # Skema & aturan keamanan 5 koleksi Cloud Firestore
├── 04_APK_Release/
│   └── LINK_APK_FRESHIA.txt       # Tautan download langsung Signed Release APK (EAS Build)
├── 05_Testing_Evidence/
│   ├── typecheck_result.txt
│   ├── unit_test_and_coverage.txt
│   ├── security_and_live_api_audit.txt
│   ├── Rangkuman_Testing_FRESHIA.pdf
│   └── Keselarasan_Testing_Materi12_FRESHIA.pdf
├── 06_Demo_Video/
│   └── LINK_VIDEO_DEMO.txt        # Panduan & slot tautan Google Drive Video Demo (5-7 menit)
└── 07_Presentation_Slides/
    └── PPT_Final_Kelompok5_FRESHIA.pdf
```
