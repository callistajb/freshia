# FRESHIA — Live Demo Script (6 Menit)

**IF671 — Mobile Cross Platform Programming, Week 14 · Kelompok 5 UMN**

Naskah ini dirancang untuk demo aplikasi **6:00 menit** di dalam presentasi total **10–15 menit**. Semua fitur yang diminta masuk ke alur; siapkan akun dan foto sebelum timer dimulai agar waktu tidak habis untuk setup.

## Sebelum mulai (bukan bagian dari 6 menit)

- Buka build/staging Freshia yang sudah berjalan dan pastikan kamera atau galeri dapat diakses.
- Pastikan jaringan stabil, sesi demo aktif, dan setidaknya satu buah sudah memiliki data riwayat/reminder.
- Siapkan dua foto buah yang jelas di galeri: satu foto stok dalam krat untuk alur Bisnis dan satu foto buah rumahan untuk alur Pribadi. Gunakan foto yang sama dengan latihan sebelumnya jika ingin memakai hasil cache lokal.
- **Akun demo:** gunakan akun uji yang disediakan dan disetujui tim atau akun Google presenter. Akun hanya ditampilkan sebagai “akun demo”; jangan tampilkan atau menulis password/token di slide, rekaman, terminal, atau dokumen.
- Di browser web, login Google hanya dicoba jika domain staging sudah terdaftar pada Firebase Authorized Domains. Jika belum/bermasalah, gunakan akun email demo. Registrasi hanya diperagakan melalui form; jangan membuat akun baru saat presentasi.
- Catatan kesesuaian implementasi: Mode Bisnis menyediakan input manual dimensi krat P×L×T dan opsi berat/jumlah; tidak ditemukan chip preset krat di kode. Preset chip tersedia pada Mode Pribadi. Hasil kesegaran berupa **gauge lingkaran** pada implementasi saat ini, bukan komponen donut-chart terpisah.

## Naskah 6:00

| Waktu | Langkah layar | Ucapan / fokus |
|---|---|---|
| **0:00–0:25** | Tampilkan **Welcome**. Buka **Sign In**; perlihatkan tombol Google. Tunjukkan form **Sign Up** singkat (nama/email, lanjut ke password), lalu masuk memakai akun demo yang sudah disiapkan. | “Freshia membantu bisnis dan pengguna rumahan menilai kesegaran buah, mengurangi kerugian, dan mengolah buah sebelum terbuang. Autentikasi mendukung email/password dan Google; saya masuk memakai akun demo tanpa membagikan kredensial.” |
| **0:25–1:35** | Buka **Scanner** → pilih **Bisnis** → pilih input **Dimensi Krat (P×L×T)**. Isi contoh latihan, misalnya **40 × 30 × 20 cm** (sesuaikan dengan foto); tunjukkan input dapat diedit. Pilih foto krat dari galeri atau ambil foto, lalu tekan **Analisis**. | “Pak Budi dapat mengestimasi stok dari ukuran wadah. Dimensi dimasukkan manual; sistem juga dapat membaca perkiraan skala dari foto dan nilainya dapat disesuaikan. Analisis mengirim gambar melalui API aplikasi.” |
| **1:35–2:10** | Pada **Hasil Analisis**, sorot nama buah, persentase dan gauge kesegaran, fase/countdown masa layak jual, lalu **Estimasi Harga Jual** dan **Estimasi Keuntungan**. | “Hasil memberi indikasi kondisi serta sisa waktu untuk menjual atau mengolah stok. Angka harga dan keuntungan adalah estimasi untuk membantu keputusan, bukan harga pasar yang dijamin.” |
| **2:10–3:20** | Kembali ke Scanner → pilih **Pribadi**. Pada toggle tunjukkan **Jumlah Buah** dan chip (misalnya `3 buah`), lalu ganti ke **Berat** dan sorot chip `250g`/`500g`. Kembali ke jumlah, pilih preset, unggah foto rumahan, tekan **Analisis**. | “Ibu Dina atau anak kos tidak harus punya timbangan: bisa memasukkan jumlah buah dengan chip, atau beralih ke berat dengan preset. AI memberi hasil kesegaran yang sama-sama disertai estimasi masa simpan.” |
| **3:20–4:20** | Hasil Pribadi: sorot gauge, fase/countdown dan rekomendasi resep. Tekan rekomendasi untuk membuka daftar/detail resep; tunjukkan bahan dan langkah. Tekan ikon **bookmark** untuk menyimpan. | “Freshia mengarahkan buah sesuai fasenya—dikonsumsi, segera diolah, atau ide zero-waste. Resep dapat dibuka lebih lengkap dan di-bookmark; penyimpanan lokal membuat bookmark tetap tersedia offline.” |
| **4:20–5:00** | Buka tab **History**. Tunjukkan **Terbaru**, **Diproses**, **Butuh Perhatian**, lalu pilih satu hasil untuk membuka detail. | “Riwayat tersimpan secara offline-first dan dapat dicari serta difilter. Status diproses/layak perhatian mengikuti ambang kesegaran di aplikasi.” |
| **5:00–5:35** | Kembali ke Home → kartu **Reminder Buah** → buka Reminder. Tunjukkan countdown, urgensi, serta tip penyimpanan pada buah. | “Reminder merangkum masa simpan yang dihitung dari tanggal scan dan fase buah, sehingga pengguna tahu mana yang perlu dikonsumsi atau ditangani lebih dulu.” |
| **5:35–5:55** | Buka **Profil**. Tunjukkan edit informasi/foto, mode scan default, toggle reminder, dan bagian Resep Tersimpan. | “Di profil, pengguna mengelola identitas, preferensi Bisnis/Pribadi, pengingat, dan koleksi resep tersimpan.” |
| **5:55–6:00** | Kembali ke layar utama atau tahan di Profil. | “Itulah alur Freshia: scan, ambil keputusan, lalu kurangi buah yang terbuang. Terima kasih.” |

## Batas waktu dan alur navigasi

- Jaga setiap analisis maksimal sekitar **1:00 menit** termasuk memilih foto. Aset foto sebaiknya sudah ada di galeri; jangan menghabiskan waktu mencari file.
- Jika layanan AI lambat, cukup tunggu sampai batas demo yang disepakati, lalu pindah ke backup (di bawah). Upload Cloudinary/Firestore berjalan di belakang layar dan tidak perlu ditunggu untuk menunjukkan hasil.
- Di layar hasil bisnis, jangan mengganti istilah “gauge lingkaran” menjadi “donut chart”; UI yang terlihat adalah indikator melingkar.
- Urutan fitur yang tidak boleh terlewat: **Welcome/Auth → Bisnis/hasil → Pribadi/hasil/resep/bookmark → History → Reminder → Profil**.

## Backup plan jika live demo gagal

1. **Login atau Google OAuth gagal (maks. 20 detik):** jangan mencoba berulang kali. Kembali ke akun email demo yang sudah diverifikasi. Jika domain Google di web tidak diizinkan, sebutkan kendala konfigurasi Authorized Domains dan lanjutkan dengan akun email; OAuth tetap diperlihatkan sebagai opsi pada layar Sign In.
2. **Kamera/permission gagal:** pilih foto yang sudah disiapkan melalui **Galeri**. Di web, gunakan pemilih file; di perangkat, periksa izin kamera hanya jika masih ada waktu.
3. **AI timeout, jaringan putus, atau server 503:** jelaskan bahwa scan disimpan sebagai antrean offline jika perangkat offline; jangan menyebut hasil antrean sebagai analisis selesai. Hentikan interaksi live dan putar **rekaman demo final** yang sudah tersimpan lokal (disarankan 3–5 menit) atau lanjutkan dengan tangkapan layar hasil latihan pada slide. Rekaman adalah cadangan, bukan klaim bahwa request live berhasil.
4. **Hasil scan tidak cocok/terlalu lama:** gunakan foto latihan yang pernah dianalisis dan cache deterministiknya, jika tersedia. Jika tidak, jangan mengulang berkali-kali—alih ke video atau screenshot yang sudah diverifikasi.
5. **Firestore/riwayat kosong:** gunakan akun demo yang sudah memiliki scan tersimpan. Jika sinkronisasi cloud gagal tetapi cache lokal tersedia, tunjukkan riwayat/reminder lokal dan jelaskan bahwa sinkronisasi cloud bersifat terpisah.
6. **Aplikasi/browser tertutup atau build bermasalah:** buka video offline, lanjutkan presentasi arsitektur/testing, dan sampaikan dengan jujur bahwa segmen ini ditampilkan melalui rekaman.
7. **Sesudah demo:** kembali ke slide presentasi, jangan memperbaiki konfigurasi atau memasukkan kredensial di depan audiens.

**Bahan cadangan yang perlu disiapkan:** video 3–5 menit di perangkat lokal, screenshot autentikasi/dua mode/hasil/resep/history/reminder/profil, dua foto buah, akun demo yang diuji sebelumnya, dan salinan deck PPTX offline.

## Catatan pemateri (akurasi bukti repository)

- `report-week-11.md` menyebut 14 automated unit tests, 5 skenario API, dan 8 skenario QA: 7 Pass + 1 Partial (Google web OAuth bergantung pada Authorized Domains). Laporan itu belum mengisi hasil final B14.1–B14.7.
- Eksekusi `npm test` pada repository saat naskah ini dibuat melaporkan **18 tes, 18 lulus**. Coverage keseluruhan yang dicetak oleh runner Node adalah **80,17% line**; angka **98,68%** di laporan Week 11 merujuk modul utilitas logika inti, bukan coverage seluruh aplikasi.
- Bukti Week 11 menyatakan latency analisis rata-rata **3,2–4,5 detik** (NFR-01 ≤ 8 detik). Angka rata-rata tepat **3,24 detik** belum ditemukan pada artefak repository saat ini.
- Deployment yang dapat dikonfirmasi dari dokumen adalah **web staging Expo EAS Hosting** dan aplikasi dapat dijalankan melalui Expo Go. Status Play Store Closed Testing belum tercatat pada dokumentasi yang dibaca; jangan menyatakannya selesai tanpa bukti console/rilis.
