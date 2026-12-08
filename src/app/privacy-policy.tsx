import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { safeGoBack } from "../utils/navigation";

const POLICY_SECTIONS = [
  {
    title: "1. Ruang Lingkup",
    paragraphs: [
      "Kebijakan ini menjelaskan bagaimana FRESHIA memproses informasi saat Anda menggunakan aplikasi, termasuk fitur pemindaian buah, akun, riwayat, resep tersimpan, pengingat, dan dukungan. Dengan menggunakan fitur tersebut, Anda memahami pemrosesan yang dijelaskan di halaman ini.",
    ],
  },
  {
    title: "2. Informasi yang Diproses",
    paragraphs: [
      "Informasi akun dapat mencakup nama tampilan, alamat email, ID akun Firebase, metode masuk (email atau Google), foto profil, waktu pembuatan akun, dan preferensi aplikasi.",
      "Saat memindai buah, aplikasi memproses foto, mode pemindaian, parameter yang Anda masukkan, serta hasil analisis seperti label buah, tingkat keyakinan, kondisi/kesegaran, dan rekomendasi. Riwayat dan tautan gambar dapat disimpan di perangkat dan/atau dikaitkan dengan akun di Firestore.",
      "Jika Anda menggunakan resep tersimpan, pengingat, atau Beri Feedback, data yang diperlukan untuk fitur tersebut juga diproses. Feedback dapat berisi rating dan komentar yang Anda kirim.",
    ],
  },
  {
    title: "3. Kamera dan Galeri",
    paragraphs: [
      "Akses kamera digunakan ketika Anda memilih untuk mengambil foto buah untuk dianalisis. Akses galeri digunakan ketika Anda memilih foto yang sudah ada. Anda dapat menolak izin atau menutup pemilih foto; pemindaian memerlukan foto, tetapi fitur aplikasi lain tetap dapat digunakan.",
      "Foto profil yang Anda pilih saat mengubah profil diproses untuk ditampilkan sebagai foto akun. Jangan mengunggah foto yang memuat informasi pribadi atau orang lain tanpa izin yang sesuai.",
    ],
  },
  {
    title: "4. Analisis Gambar dan Penyedia Pihak Ketiga",
    paragraphs: [
      "Untuk menjalankan analisis, foto dan parameter pemindaian dikirim melalui server FRESHIA. Jika layanan tersedia, Roboflow digunakan untuk deteksi objek/kelas buah, sedangkan Google Gemini API digunakan untuk analisis visual dan menghasilkan informasi seperti nama buah, tingkat kesegaran, perkiraan, serta saran. Ketersediaan dan pemrosesan oleh layanan tersebut mengikuti ketentuan privasi masing-masing penyedia.",
      "Jika unggahan gambar berhasil, foto dapat disimpan melalui Cloudinary dan tautannya digunakan pada riwayat pemindaian. Foto profil juga dapat disimpan sebagai data profil di Firestore. Penyedia layanan dapat memproses data sesuai kebijakan dan masa penyimpanannya sendiri; FRESHIA tidak mengendalikan kebijakan internal penyedia tersebut.",
    ],
  },
  {
    title: "5. Firebase dan Penyimpanan di Perangkat",
    paragraphs: [
      "Firebase Authentication digunakan untuk autentikasi akun. Cloud Firestore digunakan untuk data profil, hasil pemindaian, resep tersimpan, pengingat, dan feedback. Di perangkat, FRESHIA dapat menyimpan cache seperti riwayat pemindaian (hingga 50 entri), preferensi, bookmark, dan data foto agar fitur tertentu dapat digunakan kembali.",
      "Data dikirim ke layanan tersebut hanya untuk menjalankan fitur yang Anda gunakan. Gunakan kata sandi yang kuat dan jangan membagikan kredensial akun Anda.",
    ],
  },
  {
    title: "6. Retensi dan Penghapusan Data",
    paragraphs: [
      "Anda dapat mengubah sebagian informasi melalui halaman Profil. Fitur Hapus Akun saat ini menghapus akun Firebase Authentication, dokumen profil pengguna, dokumen riwayat pemindaian yang cocok, serta cache riwayat dan avatar tertentu di perangkat.",
      "Fitur Hapus Akun tidak otomatis menghapus dokumen resep tersimpan, pengingat, feedback, atau gambar yang sudah diunggah ke Cloudinary. Untuk meminta bantuan terkait data tersebut, hubungi tim melalui Profil > Beri Feedback sebelum menghapus akun. Data pada perangkat juga dapat tetap ada sampai cache terkait dihapus atau aplikasi dihapus dari perangkat.",
    ],
  },
  {
    title: "7. Ketentuan Penggunaan dan Batasan Analisis",
    paragraphs: [
      "Hasil analisis FRESHIA dibuat dengan bantuan model otomatis dan merupakan perkiraan, bukan jaminan keamanan pangan, diagnosis, atau nasihat profesional. Periksa kondisi buah secara langsung dan gunakan pertimbangan Anda sendiri sebelum mengonsumsi atau menjualnya.",
      "Fitur yang bergantung pada internet atau penyedia eksternal dapat mengalami keterlambatan, ketidakakuratan, gangguan, atau perubahan ketersediaan. Jangan mengirim konten yang melanggar hak orang lain atau memuat informasi sensitif yang tidak diperlukan.",
    ],
  },
  {
    title: "8. Dukungan dan Perubahan Kebijakan",
    paragraphs: [
      "Untuk pertanyaan, kendala, permintaan bantuan, atau permintaan terkait data, buka halaman Profil lalu pilih Beri Feedback. Anda harus masuk ke akun untuk mengirim pesan; feedback dikirim ke penyimpanan FRESHIA agar tim pengembang dapat meninjaunya. Jangan cantumkan kata sandi atau informasi pembayaran di dalam pesan.",
      "Kebijakan ini dapat diperbarui ketika fitur atau proses data berubah. Versi terbaru akan tersedia di halaman ini.",
    ],
  },
];

export default function PrivacyPolicyScreen() {
  const router = useRouter();

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => safeGoBack(router, "/(tabs)")}
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          activeOpacity={0.75}
        >
          <Ionicons name="chevron-back" size={25} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Privacy Policy &amp; Terms of Support</Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.content}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.brand}>FRESHIA</Text>
          <Text style={styles.pageTitle}>Kebijakan Privasi & Ketentuan Dukungan</Text>
          <Text style={styles.effectiveDate}>Berlaku sejak 8 Desember 2026</Text>

          {POLICY_SECTIONS.map((section) => (
            <View key={section.title} style={styles.section}>
              <Text style={styles.sectionTitle}>{section.title}</Text>
              {section.paragraphs.map((paragraph, index) => (
                <Text key={index} style={styles.bodyText}>
                  {paragraph}
                </Text>
              ))}
            </View>
          ))}

          <TouchableOpacity
            style={styles.supportButton}
            onPress={() => router.push("/(tabs)/profile")}
            activeOpacity={0.85}
          >
            <Ionicons name="chatbubble-ellipses-outline" size={18} color="#FFFFFF" />
            <Text style={styles.supportButtonText}>Buka Profil untuk Beri Feedback</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#C8201B",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: Platform.OS === "ios" ? 56 : 40,
    paddingBottom: 18,
    paddingHorizontal: 16,
    backgroundColor: "#C8201B",
  },
  backButton: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    fontFamily: "Poppins_700Bold",
    fontSize: 15,
    color: "#FFFFFF",
    textAlign: "center",
  },
  headerSpacer: {
    width: 38,
  },
  content: {
    flex: 1,
    backgroundColor: "#FFFBFB",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  scrollContent: {
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 48,
  },
  brand: {
    fontFamily: "Poppins_700Bold",
    fontSize: 13,
    color: "#C8201B",
    letterSpacing: 1,
  },
  pageTitle: {
    marginTop: 4,
    fontFamily: "Poppins_700Bold",
    fontSize: 20,
    color: "#351817",
  },
  effectiveDate: {
    marginTop: 5,
    marginBottom: 22,
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: "#806F6F",
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    marginBottom: 7,
    fontFamily: "Poppins_600SemiBold",
    fontSize: 15,
    color: "#9A1B17",
  },
  bodyText: {
    marginBottom: 9,
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    lineHeight: 20,
    color: "#423838",
  },
  supportButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 2,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 24,
    backgroundColor: "#C8201B",
  },
  supportButtonText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 13,
    color: "#FFFFFF",
  },
});
