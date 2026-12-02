# Freshia — Deployment & Security Operations Guide

Dokumentasi ini menjelaskan arsitektur keamanan produksi (Backend API Proxy), pengelolaan variabel lingkungan (`.env` & EAS Env), serta langkah deployment aplikasi **Freshia** (Expo SDK 58 + EAS Hosting).

---

## 1. Arsitektur Keamanan Produksi (Zero Secret Exposure di Klien)

Aplikasi **Freshia** menggunakan arsitektur **Full-Stack Expo Router (`web.output: "server"`)** sehingga tidak ada satupun secret API key pihak ketiga yang masuk ke bundle JavaScript klien (`.apk`, `.ipa`, atau browser `dist/client/`):

1. **Client App (`src/utils/apiClient.ts`)** tidak pernah menghubungi Gemini, Roboflow, atau Cloudinary secara langsung dan **tidak menggunakan variabel `EXPO_PUBLIC_GEMINI_*` / `EXPO_PUBLIC_ROBOFLOW_*` / `EXPO_PUBLIC_CLOUDINARY_*`**.
2. Seluruh permintaan AI & unggah media dikirim dengan `Authorization: Bearer <Firebase_ID_Token>` ke **Backend Proxy Routes** sisi-server:
   - `POST /api/analyze` ([`src/app/api/analyze+api.ts`](file:///c:/Users/ASUS.KELLY-AMOREON/freshia/src/app/api/analyze+api.ts)) — Roboflow + Google Gemini Vision dengan prompt agronomi terkontrol di server.
   - `POST /api/recipes` ([`src/app/api/recipes+api.ts`](file:///c:/Users/ASUS.KELLY-AMOREON/freshia/src/app/api/recipes+api.ts)) — Generator resep zero-waste Gemini di server.
   - `POST /api/upload` ([`src/app/api/upload+api.ts`](file:///c:/Users/ASUS.KELLY-AMOREON/freshia/src/app/api/upload+api.ts)) — Unggah gambar ke Cloudinary (mendukung signed SHA-1 upload dengan `CLOUDINARY_API_KEY` + `CLOUDINARY_API_SECRET`).
3. **Auth Guard & Rate Limiting ([`src/server/authGuard.ts`](file:///c:/Users/ASUS.KELLY-AMOREON/freshia/src/server/authGuard.ts)):**
   - Memverifikasi klaim JWT (`aud`, `iss`, `exp`) dan validitas token langsung ke Firebase Identity Toolkit (`401 Unauthorized` jika tidak valid).
   - Memberlakukan sliding-window rate limit per `uid` (`429 Too Many Requests`) serta pembatasan ukuran payload (`413 Payload Too Large`).
4. **Database Access Control ([`firestore.rules`](file:///c:/Users/ASUS.KELLY-AMOREON/freshia/firestore.rules)):**
   - Seluruh 5 koleksi (`users`, `scan_history`, `saved_recipes`, `reminders`, `app_feedback`) mewajibkan `request.auth != null` serta mencocokkan kepemilikan `uid` dokumen.

---

## 2. Environment Variables (`.env.example`)

Salin [`.env.example`](file:///c:/Users/ASUS.KELLY-AMOREON/freshia/.env.example) menjadi `.env` (file `.env` tercantum di `.gitignore`):

### A. Server-Only Secrets (TANPA awalan `EXPO_PUBLIC_`)
- `GEMINI_API_KEY`: API Key Google Gemini (hanya dibaca di server `dist/server/`).
- `GEMINI_MODEL`: Opsional override model Gemini.
- `ROBOFLOW_API_KEY` & `ROBOFLOW_MODEL_ID`: Kredensial Roboflow Object Detection.
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_UPLOAD_PRESET`, serta opsional `CLOUDINARY_API_KEY` + `CLOUDINARY_API_SECRET` untuk signed upload.
- `FIREBASE_WEB_API_KEY`: Dipakai server untuk verifikasi ID Token lewat Identity Toolkit.

### B. Client Public Config
- `EXPO_PUBLIC_FIREBASE_*`: Identitas publik Firebase Client SDK untuk [`src/firebaseConfig.ts`](file:///c:/Users/ASUS.KELLY-AMOREON/freshia/src/firebaseConfig.ts).

---

## 3. Menjalankan Lokal & Deployment ke EAS Hosting

1. **Instalasi & Jalankan Lokal:**
   ```bash
   git clone https://github.com/callistajb/freshia.git
   cd freshia
   npm install
   cp .env.example .env   # isi seluruh variabel di .env
   npx expo start -c
   ```
2. **Ekspor Full-Stack (`dist/client` + `dist/server`):**
   ```bash
   npx expo export -p web
   ```
3. **Konfigurasi Server Env di EAS & Deploy Produksi:**
   Simpan variabel server-only sebagai **Sensitive** environment di EAS (tanpa `EXPO_PUBLIC_` pada secret AI/Cloudinary):
   ```bash
   npx eas-cli env:create --name GEMINI_API_KEY --value "..." --environment production --visibility sensitive
   npx eas-cli env:create --name ROBOFLOW_API_KEY --value "..." --environment production --visibility sensitive
   npx eas-cli env:create --name ROBOFLOW_MODEL_ID --value "..." --environment production --visibility plaintext
   npx eas-cli env:create --name CLOUDINARY_CLOUD_NAME --value "..." --environment production --visibility plaintext
   npx eas-cli env:create --name CLOUDINARY_UPLOAD_PRESET --value "..." --environment production --visibility sensitive
   npx eas-cli env:create --name FIREBASE_WEB_API_KEY --value "..." --environment production --visibility plaintext
   npx eas-cli deploy --environment production
   ```

---

## 4. Checklist Wajib Sebelum Presentasi / Rilis Publik
1. **Rotate / Regenerate Keys Lama:** Karena file `.env` lama pernah masuk ke commit git awal (`0b14cd3`, `74c5b0c`), wajib me-regenerate **Gemini API Key**, **Roboflow API Key**, dan mengganti Cloudinary upload preset menjadi **Signed Upload** di dashboard masing-masing penyedia.
2. **Deploy `firestore.rules`:** Jalankan `firebase deploy --only firestore:rules` agar isolasi per-UID aktif di server Firebase.
3. **Authorized Domains:** Pastikan domain deployment `*.on.expo.app` terdaftar di Firebase Authentication $\rightarrow$ Settings $\rightarrow$ Authorized domains.
