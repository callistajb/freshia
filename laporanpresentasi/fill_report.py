"""Mengisi laporan akhir Freshia dengan tetap mempertahankan format template DOCX."""

from __future__ import annotations

import re
from copy import deepcopy
from pathlib import Path

from docx import Document
from docx.oxml import OxmlElement
from docx.oxml.ns import qn


ROOT = Path(__file__).resolve().parent
TEMPLATE = ROOT / "GC_Kelompok5_FinalReport.docx"
OUTPUT = ROOT / "GC_Kelompok5_FinalReport_FILLED_ID.docx"

MEMBERS = [
    ("Callista Jasmine Bandono", "00000110963", "Arsitektur sistem, Firestore, CI/CD, dan dokumentasi"),
    ("Alya Azzahra", "00000109443", "Autentikasi, pengujian QA, dan pengelolaan risiko"),
    ("Alya Virgia Aurelline", "00000111025", "UI/UX, History, dan Reminder"),
    ("Rio Hawari Putra Hakim", "00000109470", "Hybrid AI Pipeline, hasil analisis, resep, dan pengaturan profil"),
]

# Isi paragraf utama laporan, berdasarkan nomor paragraf pada template.
REPLACEMENTS = {
    18: (
        "Freshia adalah aplikasi lintas platform untuk menilai kesegaran buah dan mendukung "
        "pengurangan limbah pangan bagi pelaku usaha buah serta pengguna rumah tangga. Aplikasi "
        "mengolah foto buah menjadi perkiraan skor kesegaran, tahap kematangan, panduan sisa masa "
        "simpan, serta estimasi nilai jual sisa untuk Mode Bisnis atau ide resep untuk pengguna "
        "pribadi. Proyek ini dikembangkan menggunakan React Native 0.88.1, Expo SDK 58, dan "
        "Expo Router, dengan Firebase Authentication, Cloud Firestore, API server untuk layanan "
        "AI dan media, serta penyimpanan lokal AsyncStorage berarsitektur Offline-First. Fitur "
        "yang tersedia meliputi autentikasi email/kata sandi dan Google, pemindaian melalui "
        "kamera atau galeri, Mode Bisnis dan Mode Pribadi, hasil analisis, resep dan penanda tersimpan, "
        "History dengan pencarian dan filter, Reminder dalam aplikasi, serta preferensi profil. "
        "Mode Bisnis menerima dimensi krat (panjang × lebar × tinggi), sedangkan Mode Pribadi "
        "menerima jumlah atau berat buah dengan preset chip. Visualisasi kesegaran yang diterapkan "
        "berupa indikator lingkaran. Pengujian otomatis saat ini mencatat 18 dari 18 pengujian "
        "lulus dan pemeriksaan tipe TypeScript selesai tanpa kesalahan. Sasaran rilis yang "
        "terdokumentasi ialah aplikasi web staging pada Expo EAS Hosting; Expo Go juga digunakan "
        "untuk pengujian perangkat. Bukti repositori belum memastikan adanya rilis Play Store "
        "Closed Testing maupun pengesahan QA/latensi akhir Week 14; status tersebut memerlukan "
        "bukti tersendiri."
    ),
    19: "Kata kunci: aplikasi lintas platform; keberlanjutan; kesegaran buah; React Native; zero-waste",
    55: (
        "Daftar isi menggunakan field Word. Setelah dokumen dibuka, perbarui daftar isi dengan "
        "menekan Ctrl+A, kemudian F9 agar judul dan nomor halaman sesuai dengan tata letak akhir."
    ),
    59: (
        "Kehilangan dan pemborosan pangan terjadi di sepanjang rantai pasok hingga tingkat rumah "
        "tangga. Buah bersifat mudah rusak; ketika penjual tidak dapat memilah stok yang masih "
        "layak jual dari buah yang perlu segera dijual atau diolah, nilai ekonominya dapat "
        "menurun. Pengguna rumah tangga juga dapat membuang buah karena ragu terhadap kondisinya "
        "atau tidak mengetahui cara mengolahnya. Laporan proyek Week 11 merujuk kajian "
        "Kementerian PPN/Bappenas mengenai kehilangan dan pemborosan pangan di Indonesia serta "
        "menyoroti buah dan sayuran sebagai bagian penting dari persoalan tersebut. Repositori "
        "tidak menyediakan angka kuantitatif terverifikasi untuk laporan ini, sehingga jumlah "
        "tonase maupun nilai kerugian nasional tidak dinyatakan (Bappenas, 2021; "
        "report-week-11.md, B3.1). Pak Budi mewakili pelaku usaha dengan stok seukuran krat atau "
        "palet yang memerlukan pemilahan cepat dan estimasi nilai sisa. Ibu Dina atau anak kos "
        "mewakili pengguna rumah tangga yang memerlukan masukan jumlah/berat sederhana, panduan "
        "masa simpan, dan gagasan pengolahan buah. Freshia memadukan analisis visual AI, "
        "perkiraan nilai untuk bisnis, resep bagi pengguna pribadi, History, dan Reminder dalam "
        "aplikasi. Dibandingkan daftar pemeriksaan manual, Freshia menyediakan alur pemindaian "
        "hingga hasil yang dapat diulang. Namun, estimasi visual bergantung pada mutu gambar "
        "serta ketersediaan jaringan dan model AI, dan bukan sertifikasi keamanan pangan."
    ),
    61: (
        "Bagaimana aplikasi lintas platform dapat membantu pelaku usaha dan pengguna rumah "
        "tangga menilai kesegaran visual serta perkiraan masa simpan buah melalui foto, "
        "memperkirakan nilai jual sisa stok bisnis, dan mengarahkan pengguna untuk segera "
        "mengonsumsi atau mengolah buah guna mengurangi limbah, sekaligus mempertahankan "
        "riwayat yang berguna saat konektivitas tidak tersedia?"
    ),
    63: (
        "Lingkup yang dikembangkan ialah aplikasi React Native/Expo untuk penilaian visual buah, "
        "bukan pemeriksaan laboratorium atau jaminan bahwa buah aman dikonsumsi. Skor AI, "
        "kematangan, masa simpan, perkiraan jumlah/berat, saran resep, dan nilai jual sisa "
        "merupakan estimasi. Mode Bisnis mendukung masukan manual dimensi krat atau jumlah/berat; "
        "kode tidak menyediakan chip preset ukuran krat. Mode Pribadi menyediakan pilihan "
        "jumlah/berat dengan preset chip. Aplikasi mencakup autentikasi email/kata sandi dan "
        "Google, pemindaian melalui kamera/galeri, hasil analisis, resep/penanda tersimpan, History, "
        "Reminder dalam aplikasi, dan pengaturan profil. Sasaran penerapan publik yang "
        "terdokumentasi adalah web staging pada Expo EAS Hosting; laporan menyebut pengujian "
        "perangkat Android melalui Expo Go. Repositori yang ditinjau tidak memuat bukti rilis "
        "App Store atau Play Store, SLA produksi, pengiriman notifikasi push, maupun Closed "
        "Testing yang telah selesai. Analisis AI baru dan sinkronisasi awan memerlukan "
        "konektivitas serta layanan server yang telah dikonfigurasi; History dan penanda resep "
        "lokal tersedia melalui AsyncStorage."
    ),
    65: (
        "Tujuan: membangun dan mengevaluasi aplikasi lintas platform yang menjadikan informasi "
        "kesegaran dan masa simpan buah berguna bagi pelaku usaha maupun pengguna rumah tangga. "
        "Proyek ini bertujuan menyediakan dua alur pemindaian, analisis visual dengan hasil "
        "yang mudah dipahami, estimasi nilai jual sisa untuk bisnis, resep zero-waste untuk "
        "pengguna rumah tangga, serta fitur pendukung berupa History, Reminder, dan pengaturan "
        "profil."
    ),
    66: (
        "Manfaat: penjual dapat menggunakan estimasi sebagai salah satu pertimbangan untuk "
        "menjual atau mengolah stok; pengguna rumah tangga dapat merencanakan konsumsi dan "
        "menemukan gagasan resep; sedangkan tim memperoleh pengalaman dalam pengembangan "
        "lintas platform, keamanan API, sinkronisasi data lokal/awan, dan pengujian perangkat "
        "lunak. Manfaat tersebut merupakan tujuan yang diharapkan, bukan bukti terukur bahwa "
        "limbah telah berkurang atau hasil finansial telah terjamin."
    ),
    70: (
        "Repositori menggunakan struktur Expo Router yang berorientasi pada fitur. Berkas "
        "halaman berada di src/app/, komponen antarmuka yang dapat digunakan kembali di "
        "src/components/, sedangkan state dan integrasi bersama berada di src/context/, "
        "src/hooks/, dan src/services/. Logika bisnis umum ditempatkan di src/utils/."
    ),
    71: (
        "Halaman utama mencakup rute /welcome, /signin, /login, /signup2, dan /forgot-password "
        "untuk autentikasi; rute /(tabs)/index, /(tabs)/scanner, /(tabs)/history, "
        "/(tabs)/resep, dan /(tabs)/profile; serta /result, /reminder, /resep-list, "
        "/resep-detail, /edit-profile, dan /change-password. API server berada pada "
        "analyze+api.ts, recipes+api.ts, estimate-scale+api.ts, serta upload+api.ts. Modul "
        "pendukung meliputi AuthContext, firestoreService, apiClient, authGuard, fruitLifecycle, "
        "pricingCalculator, statsCalculator, validation, recipeBookmarks, dan avatarSync. "
        "Folder tests/ berisi rangkaian pengujian Node dan skrip pengujian terdahulu."
    ),
    72: (
        "Dependensi utama meliputi React 19.3, React Native 0.88.1, Expo SDK 58, Expo Router, "
        "Expo Camera, Expo Image Picker/Image Manipulator, Expo Web Browser/Auth Session, "
        "Firebase 12 (SDK Authentication, Firestore, dan Storage), AsyncStorage 2.2, Expo "
        "Linear Gradient, Expo Image, serta Expo Vector Icons. Integrasi server menggunakan "
        "Roboflow untuk deteksi objek awal, Gemini Vision untuk analisis buah dan pembuatan "
        "resep, serta Cloudinary untuk unggah gambar melalui API terautentikasi."
    ),
    73: (
        "app.json mengatur aplikasi Expo, orientasi potret, ikon iOS/Android, Expo Router, "
        "serta keluaran web sebagai ekspor aplikasi sisi server dan web dengan alamat staging. "
        "Proyek menggunakan konfigurasi terkelola Expo; repositori tidak memuat folder "
        "ios/ atau android/ yang dipelihara secara langsung. Oleh sebab itu, pengaturan "
        "penguatan build native perlu dikonfirmasi pada profil EAS yang dihasilkan sebelum "
        "rilis."
    ),
    75: (
        "Cloud Firestore digunakan sebagai penyimpanan awan terautentikasi. Lima koleksi "
        "aplikasi ialah users (profil/preferensi/statistik), scan_history (hasil analisis dan "
        "metadata pemindaian), saved_recipes (resep tersimpan), reminders (catatan masa simpan), dan "
        "app_feedback (penilaian dan umpan balik). firestore.rules mewajibkan autentikasi dan "
        "memeriksa kepemilikan dokumen berdasarkan UID pada setiap koleksi. AsyncStorage "
        "menyediakan History lokal, cache analisis gambar, preferensi, data avatar/resep tersimpan, "
        "serta akses luring; jumlah History lokal dibatasi hingga 50 entri. Gambar dapat "
        "diunggah ke Cloudinary dan URL-nya disimpan bersama data awan. Aplikasi membaca "
        "History lokal terlebih dahulu lalu menyinkronkannya dengan Firestore saat tersedia. "
        "Konfigurasi Firebase sisi klien diatur melalui environment aplikasi; kredensial AI, "
        "Roboflow, dan Cloudinary khusus server diatur pada environment lokal atau EAS sesuai "
        "DEPLOYMENT.md. Isi berkas .env tidak dibaca untuk penyusunan laporan ini."
    ),
    77: (
        "Strategi pengujian mencakup rangkaian pengujian Node otomatis terkini, pemeriksaan "
        "tipe TypeScript, pemeriksaan build/ekspor melalui GitHub Actions, serta skenario "
        "manual yang dicatat pada laporan tahap Week 11."
    ),
    78: (
        "Perintah `npm test` menjalankan penguji bawaan Node terhadap tests/freshia.test.ts. "
        "Sebanyak 18 kasus otomatis mencakup penguraian respons Gemini, validasi masukan, "
        "dimensi/berat, perhitungan volume dan nilai jual sisa, statistik dasbor, autentikasi "
        "permintaan Firebase, pembatasan laju, ukuran payload, serta transisi siklus hidup buah. "
        "`npx tsc --noEmit` digunakan untuk pemeriksaan tipe statis. Laporan Week 11 juga "
        "mencatat delapan alur UI/QA manual (tujuh lulus dan satu parsial pada tahap "
        "tersebut); angka ini merupakan hasil historis, bukan pengujian menyeluruh yang baru "
        "diulang."
    ),
    79: (
        "Pengujian logika memeriksa normalisasi parser, pembatasan rentang nilai, validasi "
        "email/kata sandi dan masukan pemindaian, perhitungan volume/nilai jual bisnis, statistik "
        "dasbor, serta rekomendasi pada tahap buah dari mentah hingga busuk. Pengujian "
        "fungsi keamanan menolak token Bearer yang tidak ada/tidak sah, menerapkan batas laju "
        "per UID, dan menolak JSON berukuran berlebih. Rangkaian otomatis dalam repositori "
        "tidak mengirim permintaan langsung ke Roboflow, Gemini, Cloudinary, atau Firestore. "
        "Alur manual Week 11 mencakup pengenalan/login, pemindaian kamera/galeri untuk kedua "
        "mode, penanganan objek bukan buah, tampilan hasil, filter History, resep, Reminder, "
        "serta tugas profil/akun."
    ),
    80: (
        "Hasil eksekusi terkini: 18 pengujian lulus dan tidak ada yang gagal. Laporan cakupan "
        "Node menunjukkan 80,17% baris, 61,38% cabang, dan 75,00% fungsi pada modul utilitas "
        "serta server yang terinstrumentasi dalam eksekusi ini; angka tersebut bukan cakupan "
        "antarmuka seluruh aplikasi. Laporan Week 11 secara terpisah menyebut cakupan baris "
        "98,68% (cabang 80,88%, fungsi 100%) untuk modul utilitas inti pada tahap tersebut. "
        "Kedua angka memiliki lingkup pengukuran yang berbeda dan tidak boleh disamakan. "
        "Pemeriksaan tipe TypeScript terkini selesai tanpa kesalahan."
    ),
    82: (
        "Repositori mendokumentasikan pengembangan lokal, ekspor web sisi server, dan penerapan "
        "ke Expo EAS Hosting. Tautan yang tersedia merupakan lingkungan staging, bukan bukti "
        "rilis di toko aplikasi."
    ),
    83: (
        "GitHub Actions berjalan pada push dan pull request ke main/master: pengambilan kode repositori, Node 24, "
        "`npm ci`, pemeriksaan tipe TypeScript, `npm test`, `npx expo export -p web`, lalu "
        "mengunggah dist/ sebagai artefak selama 14 hari. Alur kerja yang tersimpan di repositori "
        "tidak menjalankan langkah penerapan EAS secara langsung. DEPLOYMENT.md menjelaskan "
        "konfigurasi environment EAS dan prosedur rilis terpisah melalui "
        "`npx eas-cli deploy --environment production`."
    ),
    84: (
        "Alamat staging yang terdokumentasi ialah "
        "https://c-callistajb-thig10-mwlvrw6zs1a4lfh1.on.expo.app. Laporan Week 11 menyatakan "
        "aplikasi juga dapat diuji pada Android/iOS melalui Expo Go, tetapi bahan yang ditinjau "
        "tidak memuat tautan toko aplikasi ataupun Closed Testing. Pastikan alamat staging "
        "masih dapat diakses dan tambahkan tautan Google Play Closed Testing hanya setelah "
        "rilis tersebut tersedia."
    ),
    85: (
        "DEPLOYMENT.md memisahkan kredensial khusus server (Gemini, Roboflow, dan Cloudinary) "
        "dari konfigurasi Firebase sisi klien yang bersifat publik serta mengarahkan penyimpanan "
        "nilai server produksi pada environment EAS. API sisi klien mengirim permintaan "
        "terautentikasi ke rute server aplikasi, bukan langsung ke penyedia layanan AI/media. "
        "Berkas .env sengaja tidak dibuka maupun disertakan dalam laporan."
    ),
    87: (
        "Implementasi menerapkan beberapa langkah pertahanan berlapis yang relevan terhadap "
        "risiko OWASP Mobile dan API. Uraian ini menjelaskan kontrol yang terlihat pada kode, "
        "bukan sertifikasi OWASP ataupun hasil uji penetrasi formal."
    ),
    88: (
        "Firebase Authentication mendukung email/kata sandi dan Google. Permintaan API "
        "terautentikasi membawa Firebase ID token sebagai Bearer token. authGuard memeriksa "
        "klaim audience, issuer, subject, dan expiry pada JWT, kemudian memverifikasi token "
        "melalui Firebase Identity Toolkit. Endpoint API menerapkan pembatasan laju per UID. "
        "Google Sign-In web bergantung pada konfigurasi Authorized Domains Firebase. Laporan "
        "Week 11 menyebut kendala domain sebelumnya telah diperbaiki/dikonfigurasi, sedangkan "
        "DEPLOYMENT.md masih mencantumkan pemeriksaan domain sebagai daftar periksa rilis; "
        "oleh karena itu konfigurasi aktif perlu diperiksa kembali."
    ),
    89: (
        "Kredensial API penyedia disimpan sebagai environment variable sisi server dan "
        "komunikasi menggunakan HTTPS. API analisis membatasi JSON body hingga sekitar 6 MB, "
        "serta rute unggah/analisis menggunakan permintaan terautentikasi. Aturan Firestore "
        "membatasi akses untuk pengguna yang masuk dan pemilik data pada kelima koleksi. "
        "AsyncStorage mendukung penggunaan luring; kode yang ditinjau tidak membuktikan bahwa "
        "cache lokal dienkripsi saat tersimpan. Karena itu, minimisasi data sensitif dan "
        "perlindungan penyimpanan tingkat platform perlu diperiksa sebelum rilis."
    ),
    90: (
        "Repositori menggunakan Expo terkelola dan tidak menyertakan proyek native Android/iOS "
        "maupun dokumentasi pengaturan ProGuard/R8, penonaktifan debug pada rilis, penandatanganan, "
        "atau konfigurasi toko aplikasi. Kontrol penguatan tersebut belum dapat dinyatakan "
        "terverifikasi; periksa profil build EAS yang dihasilkan dan artefak rilis sebelum "
        "distribusi melalui toko aplikasi."
    ),
    94: (
        "Alur aplikasi (diagram alur tekstual): Mulai → halaman sambutan → {masuk / Google / "
        "pendaftaran} → Beranda → Scanner → {Kamera / Galeri} → pilih mode dan parameter "
        "→ API analisis terautentikasi → {hasil AI / hasil tertunda saat luring} → Hasil. "
        "Hasil Mode Bisnis "
        "menampilkan kesegaran dan estimasi nilai jual; hasil Mode Pribadi terhubung ke resep "
        "dan resep tersimpan. Kedua alur menyimpan History lokal dan dapat menyinkronkan media/data ke "
        "Cloudinary serta Firestore ketika jaringan tersedia. Dari navigasi utama, pengguna "
        "dapat membuka History (pencarian/filter status), resep, Profil, atau layar Reminder "
        "dalam aplikasi. Repositori memuat implementasi halaman dan rute, tetapi tidak memuat "
        "gambar diagram alur akhir terpisah; tambahkan diagram visual apabila diwajibkan "
        "penilai."
    ),
    96: (
        "Aplikasi yang dikembangkan mencakup halaman sambutan dan autentikasi; pemindaian Mode Bisnis "
        "serta Mode Pribadi melalui kamera atau galeri; identifikasi buah berbasis AI, indikator "
        "kesegaran, siklus kematangan/masa simpan, dan estimasi nilai jual sisa; rekomendasi "
        "resep serta penanda tersimpan untuk akses luring; History dengan pencarian/filter; Reminder dalam aplikasi; "
        "dan preferensi profil, pengubahan profil, pengubahan kata sandi, serta pengelolaan "
        "akun. Mode Bisnis menerima masukan manual dimensi krat P×L×T atau jumlah/berat; Mode "
        "Pribadi menyediakan pilihan jumlah atau berat dengan preset chip. Hasil menggunakan "
        "indikator lingkaran, bukan diagram cincin terpisah. Alamat staging: "
        "https://c-callistajb-thig10-mwlvrw6zs1a4lfh1.on.expo.app. Sebelum pengumpulan akhir, "
        "sisipkan tangkapan layar terkini untuk halaman sambutan/masuk, kedua mode pemindaian dan hasilnya, "
        "detail/resep tersimpan, History, Reminder, serta Profil. Repositori yang ditinjau belum "
        "memuat kumpulan tangkapan layar Week 14 yang telah disetujui."
    ),
    98: (
        "Hasil otomatis terkini: 18 pengujian lulus dan tidak ada yang gagal melalui `npm test`. "
        "Rangkaian terkini menguji logika unit dan fungsi keamanan, bukan ketersediaan langsung "
        "layanan API pihak ketiga. Laporan Week 11 mencatat 14 pengujian otomatis pada saat itu, "
        "lima skenario integrasi/fallback, serta delapan alur QA manual dengan tujuh lulus dan "
        "satu parsial (konfigurasi Google OAuth web). Angka tersebut merupakan bukti historis "
        "tahap, bukan hasil regresi akhir yang baru. Cakupan terinstrumentasi saat ini "
        "adalah 80,17% baris, 61,38% cabang, dan 75,00% fungsi untuk modul yang diukur; angka "
        "98,68% pada laporan Week 11 memiliki lingkup utilitas inti yang lebih sempit dan "
        "historis. Pemeriksaan tipe TypeScript lulus."
    ),
    99: (
        "Laporan Week 11 mengukur waktu tanggapan analisis AI sekitar 3,2–4,5 detik pada "
        "kondisi normal yang diuji, memenuhi target NFR-01 paling lama 8 detik; laporan itu "
        "juga mencatat pemuatan History/dasbor/Reminder lokal di bawah 0,2 detik. Angka "
        "tersebut merupakan pengukuran historis, bukan uji beban terbaru. Rata-rata 3,24 detik "
        "tidak ditemukan dalam bukti repositori. Implementasi API Gemini saat ini menggunakan "
        "AbortController dengan batas waktu 11 detik untuk setiap panggilan model (laporan "
        "Week 11 menyebut 10 detik); deteksi Roboflow memiliki batas waktu 8 detik. Ulangi "
        "pengukuran dan catat metode, jaringan, jumlah sampel, serta build yang digunakan "
        "sebelum menyatakan hasil NFR akhir."
    ),
    100: (
        "Alamat staging yang dicatat dalam DEPLOYMENT.md dan report-week-11.md ialah "
        "https://c-callistajb-thig10-mwlvrw6zs1a4lfh1.on.expo.app. CI mengekspor artefak "
        "web/server dan panduan penerapan menjelaskan Expo EAS Hosting. Bukti repositori yang "
        "ditinjau tidak mencakup daftar aplikasi Play Store, tautan undangan Closed Testing, ataupun "
        "paket instalasi."
    ),
    101: (
        "Hal yang masih perlu ditindaklanjuti: (1) verifikasi Authorized Domains Firebase dan "
        "Google Sign-In pada domain web staging terkini; tingkat keparahan tinggi bagi "
        "ketersediaan OAuth web karena QA Week 11 mencatat satu alur parsial. (2) Ulangi "
        "pengujian menyeluruh dan dokumentasikan hasil terkini; tingkat keparahan sedang karena "
        "hasil QA manual terdahulu bukan bukti regresi akhir. (3) Konfirmasi status build/Play "
        "Store Closed Testing; menjadi penghambat rilis apabila distribusi toko diwajibkan. "
        "(4) Tambahkan tangkapan layar terkini dan tautan video demo akhir; tingkat keparahan terkait "
        "kelengkapan dokumentasi. (5) Selaraskan pengukuran latensi dan dokumentasi batas "
        "waktu; tingkat keparahan sedang bagi pelaporan NFR. Skor kesegaran dan nilai jual "
        "sisa dari AI tetap merupakan estimasi visual, bukan jaminan keamanan pangan atau "
        "harga pasar."
    ),
    103: (
        "Studi kasus: Microsoft Outlook sebagai aplikasi React Native lintas platform yang "
        "digunakan secara luas. Laman pameran resmi React Native mencantumkan Microsoft Outlook "
        "untuk iOS dan Android serta menyatakan bahwa Microsoft menggunakan React Native pada "
        "sejumlah aplikasi utamanya (React Native, tanpa tahun). Laman pameran tersebut membuktikan "
        "pilihan kerangka lintas platform, tetapi tidak menjelaskan arsitektur navigasi, layanan, "
        "atau persistensi internal Outlook; karena itu, laporan ini tidak mengatribusikan "
        "rincian yang tidak terdokumentasi kepada Microsoft. Freshia juga menggunakan basis "
        "kode React Native untuk perangkat seluler dan web, dengan Expo SDK 58/Expo Router "
        "untuk konfigurasi terkelola dan navigasi, Firebase Authentication serta Firestore "
        "untuk identitas/data awan, AsyncStorage untuk akses Offline-First, dan rute API "
        "server untuk melindungi kredensial AI/media. Tim mengadopsi pendekatan antarmuka "
        "lintas platform React Native, lalu menyesuaikannya dengan alur kerja Expo untuk tim "
        "kecil dan pipeline AI khusus buah. Konsekuensinya mencakup ketergantungan analisis "
        "baru pada layanan AI jarak jauh, konfigurasi domain OAuth web, dan kebutuhan "
        "memisahkan rahasia server dari konfigurasi sisi klien. Pelajaran utama ialah bahwa "
        "pemilihan kerangka perlu mempertimbangkan penerapan, identitas, kepemilikan data, "
        "perilaku luring, serta bukti pengujian—bukan hanya penggunaan ulang antarmuka. "
        "Perbandingan arsitektur yang lebih mendalam memerlukan uraian teknis publik dari "
        "pengembang aplikasi studi kasus."
    ),
    107: (
        "Freshia telah memenuhi lingkup fungsi yang diterapkan dan dibuktikan dalam repositori: "
        "alur akun, dua mode pemindaian, pengambilan gambar dari kamera/galeri, analisis AI, "
        "hasil kesegaran dan masa simpan, estimasi nilai jual bisnis, resep zero-waste/penanda tersimpan, "
        "History, Reminder, serta preferensi profil. Penyimpanan lokal Offline-First, rute API "
        "terautentikasi, dan aturan Firestore berbasis kepemilikan mendukung alur lintas "
        "platform yang direncanakan. Pengujian otomatis terkini lulus 18/18 dan pemeriksaan "
        "tipe TypeScript lulus. Proyek memiliki penerapan web staging Expo EAS yang "
        "terdokumentasi, tetapi bukti yang tersedia belum memastikan rilis Play Store Closed "
        "Testing atau QA manual akhir Week 14. Dengan demikian, sasaran implementasi telah "
        "sebagian besar tercapai, sementara verifikasi rilis, bukti akhir, dan pengukuran "
        "kinerja menyeluruh masih perlu diselesaikan."
    ),
    109: (
        "Saran berdasarkan prioritas: (1) laksanakan dan arsipkan regresi menyeluruh terbaru "
        "pada perangkat seluler dan web, terutama untuk domain Google OAuth, kedua mode "
        "pemindaian, pemulihan saat luring, serta alur profil/akun; (2) tambahkan pengujian "
        "integrasi rute API yang deterministik dengan penyedia tiruan serta ambang cakupan CI "
                "yang menjelaskan lingkup pengukurannya; (3) ukur latensi pada sampel yang "
        "terdokumentasi dan selaraskan batas waktu API dengan target NFR; (4) validasi aturan "
        "Firestore dan gunakan penyimpanan bersama untuk pembatasan laju apabila skala "
        "penerapan membutuhkannya; (5) verifikasi rahasia produksi, unggah media bertanda "
        "tangan, dan penguatan rilis EAS; (6) publikasikan tangkapan layar terkini, rekaman demo "
        "akhir, serta bukti pengujian toko aplikasi; dan (7) lakukan uji coba terbatas dengan "
        "pengguna untuk menilai apakah Reminder dan panduan resep membantu mengurangi "
        "pembuangan buah."
    ),
    112: (
        "Bappenas. (2021). Laporan Kajian Food Loss and Waste di Indonesia. Kementerian "
        "Perencanaan Pembangunan Nasional/Badan Perencanaan Pembangunan Nasional, Republik "
        "Indonesia. Rincian pustaka sebagaimana dirujuk dalam report-week-11.md, Bagian B3.1.\n"
        "Expo. (tanpa tahun). Dokumentasi Expo, SDK 58. "
        "https://docs.expo.dev/versions/v58.0.0/\n"
        "Firebase. (tanpa tahun). Dokumentasi Firebase Authentication dan Cloud Firestore. "
        "https://firebase.google.com/docs/auth dan https://firebase.google.com/docs/firestore\n"
        "React Native. (tanpa tahun). Aplikasi yang menggunakan React Native. "
        "https://reactnative.dev/showcase\n"
        "Kelompok 5 Freshia. (2026). report-week-11.md (Milestone Week 11) dan DEPLOYMENT.md. "
        "Repositori proyek, callistajb/freshia.\n"
        "Kelompok 5 Freshia. (2026). Kode aplikasi, app.json, firestore.rules, "
        "tests/freshia.test.ts, dan .github/workflows/ci.yml. Repositori proyek, "
        "callistajb/freshia."
    ),
    117: (
        "Laporan akhir ini mendukung empat pilar penilaian presentasi dengan bobot yang sama. "
        "Pemilihan Studi Kasus dibahas pada Bagian 3.4; Kedalaman Analisis dibahas pada Bab 2 "
        "dan Bagian 3.4; Kejelasan Presentasi didukung oleh uraian alur aplikasi, hasil, "
        "penerapan, dan bukti; sedangkan Diskusi dan Tanya Jawab didukung oleh pembahasan "
        "pertimbangan dan konsekuensi, isu terbuka, serta keterbatasan. Bukti pengujian otomatis terkini adalah "
        "18 dari 18 pengujian lulus. Hasil QA manual, latensi, dan cakupan modul utilitas Week "
        "11 ditandai sebagai data historis. Tambahkan tangkapan layar, video, dan tautan rilis "
        "terkini sebelum pengumpulan."
    ),
}

HEADINGS = {
    1: "LAPORAN AKHIR PROYEK",
    2: "IF671 — Pemrograman Mobile Lintas Platform",
    3: "KELOMPOK 5: FRESHIA",
    16: (
        "PROGRAM STUDI INFORMATIKA\n"
        "FAKULTAS TEKNIK DAN INFORMATIKA\n"
        "UNIVERSITAS MULTIMEDIA NUSANTARA\n"
        "2026"
    ),
    17: "ABSTRAK",
    54: "DAFTAR ISI",
    57: "BAB 1 PENDAHULUAN",
    58: "1.1. Latar Belakang",
    60: "1.2. Rumusan Masalah",
    62: "1.3. Batasan Masalah",
    64: "1.4. Tujuan dan Manfaat",
    68: "BAB 2 PENGEMBANGAN APLIKASI",
    69: "2.1. Struktur Proyek",
    74: "2.2. Struktur Basis Data",
    76: "2.3. Strategi Pengujian",
    81: "2.4. Deployment dan CI/CD",
    86: "2.5. Langkah Keamanan",
    92: "BAB 3 HASIL DAN PEMBAHASAN",
    93: "3.1. Alur Aplikasi",
    95: "3.2. Hasil Akhir",
    97: "3.3. Hasil Pengujian dan Deployment",
    102: "3.4. Refleksi Studi Kasus",
    105: "BAB 4 KESIMPULAN DAN SARAN",
    106: "4.1. Kesimpulan",
    108: "4.2. Saran",
    111: "DAFTAR PUSTAKA",
    114: "LAMPIRAN DATA PRIBADI ANGGOTA KELOMPOK",
    116: "LAMPIRAN — KESESUAIAN DENGAN RUBRIK PRESENTASI AKHIR",
}


def set_paragraph_text(paragraph, text: str) -> None:
    """Mengganti isi paragraf tanpa mengubah gaya paragraf dan gaya run pertama."""
    runs = paragraph.runs
    if runs:
        runs[0].text = text
        for run in runs[1:]:
            run.text = ""
    else:
        paragraph.add_run(text)


def copy_cell_format(source_cell, target_cell) -> None:
    if source_cell._tc.tcPr is not None:
        old = target_cell._tc.tcPr
        if old is not None:
            target_cell._tc.remove(old)
        target_cell._tc.insert(0, deepcopy(source_cell._tc.tcPr))
    for source_paragraph, target_paragraph in zip(
        source_cell.paragraphs, target_cell.paragraphs
    ):
        target_paragraph.style = source_paragraph.style
        target_paragraph.alignment = source_paragraph.alignment
        if source_paragraph.paragraph_format.left_indent is not None:
            target_paragraph.paragraph_format.left_indent = (
                source_paragraph.paragraph_format.left_indent
            )


def set_cell_text(cell, text: str, template_cell) -> None:
    paragraph = cell.paragraphs[0]
    paragraph.style = template_cell.paragraphs[0].style
    paragraph.alignment = template_cell.paragraphs[0].alignment
    for run in paragraph.runs:
        run.text = ""
    new_run = paragraph.add_run(text)
    if template_cell.paragraphs[0].runs:
        source_run = template_cell.paragraphs[0].runs[0]
        new_run.style = source_run.style
        new_run.font.name = source_run.font.name
        new_run.font.size = source_run.font.size
        new_run.font.bold = source_run.font.bold
        new_run.font.italic = source_run.font.italic
        new_run.font.underline = source_run.font.underline
        if source_run.font.color and source_run.font.color.rgb:
            new_run.font.color.rgb = source_run.font.color.rgb


def fill_member_table(document) -> None:
    table = document.tables[0]
    template_row = table.rows[1]
    template_cells = list(template_row.cells)
    for member_index, (name, nim, role) in enumerate(MEMBERS):
        if member_index == 0:
            row = template_row
        else:
            row = table.add_row()
            if template_row._tr.trPr is not None:
                row._tr.insert(0, deepcopy(template_row._tr.trPr))
            for source_cell, target_cell in zip(template_cells, row.cells):
                copy_cell_format(source_cell, target_cell)
        values = (name, nim, role, "Belum diberikan", "Belum diberikan")
        for cell, value, template_cell in zip(row.cells, values, template_cells):
            set_cell_text(cell, value, template_cell)

    for cell, value in zip(
        table.rows[0].cells,
        ("Nama", "NIM", "Peran", "Surel", "Nomor telepon"),
    ):
        set_cell_text(cell, value, cell)


def translate_rubric_table(document) -> None:
    table = document.tables[1]
    translations = [
        ("Pilar Penilaian (masing-masing 25%)", "Bagian laporan yang membahas"),
        (
            "Pemilihan Studi Kasus",
            "Bagian 3.4 Refleksi Studi Kasus — relevansi studi kasus lintas platform",
        ),
        (
            "Kedalaman Analisis",
            "Bagian 2.1–2.5 (rancangan/pengujian/keamanan) dan 3.4 "
            "(analisis arsitektur serta pembelajaran)",
        ),
        (
            "Kejelasan Presentasi",
            "Struktur laporan, hasil pada Bab 3 dengan bukti (tangkapan layar dan tautan), "
            "serta demo langsung pada presentasi akhir",
        ),
        (
            "Diskusi dan Tanya Jawab",
            "Dibahas pada presentasi akhir; laporan menjadi bahan rujukan untuk "
            "menjawab pertanyaan dan diskusi kelas",
        ),
    ]
    for row, values in zip(table.rows, translations):
        for cell, value in zip(row.cells, values):
            set_cell_text(cell, value, cell)


def set_update_fields(document) -> None:
    settings = document.settings._element
    node = settings.find(qn("w:updateFields"))
    if node is None:
        node = OxmlElement("w:updateFields")
        settings.append(node)
    node.set(qn("w:val"), "true")


def all_text(document) -> str:
    chunks = [paragraph.text for paragraph in document.paragraphs]
    for table in document.tables:
        for row in table.rows:
            chunks.extend(cell.text for cell in row.cells)
    for section in document.sections:
        chunks.extend(paragraph.text for paragraph in section.header.paragraphs)
        chunks.extend(paragraph.text for paragraph in section.footer.paragraphs)
    return "\n".join(chunks)


def main() -> None:
    if not TEMPLATE.is_file():
        raise FileNotFoundError(f"Template Word tidak ditemukan: {TEMPLATE}")

    document = Document(str(TEMPLATE))
    if len(document.paragraphs) < 118 or len(document.tables) < 2:
        raise ValueError("Dokumen tidak sesuai dengan struktur template laporan Freshia.")
    if len(document.inline_shapes) != 1:
        raise ValueError("Logo asli pada cover tidak ditemukan di dalam template.")

    for index, content in HEADINGS.items():
        set_paragraph_text(document.paragraphs[index], content)
    set_paragraph_text(
        document.paragraphs[5],
        "\n".join(f"{name} — {nim}" for name, nim, _ in MEMBERS),
    )
    for index, content in REPLACEMENTS.items():
        set_paragraph_text(document.paragraphs[index], content)

    fill_member_table(document)
    translate_rubric_table(document)
    set_update_fields(document)
    document.save(str(OUTPUT))

    completed = Document(str(OUTPUT))
    if len(completed.inline_shapes) != 1:
        raise RuntimeError("Logo asli tidak berhasil dipertahankan.")
    if len(completed.tables[0].rows) != 5:
        raise RuntimeError("Tabel data pribadi tidak memuat empat anggota.")
    remaining = re.findall(r"\[[^\]]+\]", all_text(completed))
    if remaining:
        raise RuntimeError(f"Placeholder dalam tanda siku masih ditemukan: {remaining}")

    print(f"Dokumen selesai dibuat: {OUTPUT}")
    print(f"Anggota kelompok: {len(MEMBERS)}")
    print("Logo dan struktur tabel template dipertahankan.")
    print("Placeholder [...] tersisa: 0")
    print("Isi narasi, judul, dan tabel laporan telah diubah ke Bahasa Indonesia.")


if __name__ == "__main__":
    main()
