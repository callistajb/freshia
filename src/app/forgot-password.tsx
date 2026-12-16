import { safeGoBack } from "../utils/navigation";
import { Poppins_400Regular } from "@expo-google-fonts/poppins/400Regular";
import { Poppins_500Medium } from "@expo-google-fonts/poppins/500Medium";
import { Poppins_600SemiBold } from "@expo-google-fonts/poppins/600SemiBold";
import { Poppins_700Bold } from "@expo-google-fonts/poppins/700Bold";
import { Ionicons } from "@expo/vector-icons";
import { useFonts } from "expo-font";
import { useRouter } from "expo-router";
import { sendPasswordResetEmail } from "firebase/auth";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { AuthResponsiveShell } from "../components/AuthResponsiveShell";
import { auth } from "../firebaseConfig";

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [fontsLoaded, fontError] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });

  if (fontError) {
    throw fontError;
  }

  if (!fontsLoaded) {
    return null;
  }

  const handleResetPassword = async () => {
    const cleanEmail = email.trim();
    setStatusMessage(null);

    if (!cleanEmail) {
      setStatusMessage({
        type: "error",
        text: "Silakan masukkan alamat email yang terdaftar.",
      });
      return;
    }

    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      const successText = `Tautan atur ulang kata sandi telah dikirim ke ${cleanEmail}. Silakan cek kotak masuk atau folder Spam Gmail Anda.`;
      setStatusMessage({ type: "success", text: successText });

      if (Platform.OS !== "web") {
        Alert.alert("Email Terkirim", successText, [
          { text: "OK", onPress: () => safeGoBack(router, "/signin") },
        ]);
      }
    } catch (error: any) {
      let msg = "Terjadi kesalahan saat mengirim email reset kata sandi.";
      if (error.code === "auth/invalid-email") {
        msg = "Format alamat email tidak valid.";
      } else if (error.code === "auth/user-not-found") {
        msg = "Email tersebut belum terdaftar di Freshia.";
      } else if (error.code === "auth/too-many-requests") {
        msg = "Terlalu banyak percobaan. Silakan coba beberapa saat lagi.";
      }
      setStatusMessage({ type: "error", text: msg });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthResponsiveShell
      onBack={() => safeGoBack(router, "/signin")}
      footer={
        <View style={styles.footer}>
          <Text style={styles.footerText}>Ingat kata sandi Anda? </Text>
          <TouchableOpacity onPress={() => safeGoBack(router, "/signin")}>
            <Text style={styles.footerLink}>Masuk di sini</Text>
          </TouchableOpacity>
        </View>
      }
    >
      {/* Form Lupa Kata Sandi */}
      <View style={styles.formContainer}>
        <Text style={styles.title}>Lupa Kata Sandi</Text>
        <Text style={styles.subtitle}>
          Masukkan email yang terdaftar. Kami akan mengirimkan tautan ke email
          Anda untuk mengatur ulang kata sandi.
        </Text>

        {/* Input Email */}
        <Text style={styles.label}>Email</Text>
        <View style={styles.inputWrapper}>
          <TextInput
            style={styles.input}
            placeholder="Masukkan email"
            placeholderTextColor="#8E8E93"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            value={email}
            onChangeText={setEmail}
          />
          <Ionicons name="mail-outline" size={20} color="#6E6E73" />
        </View>

        {/* Pesan Status (Langsung muncul di Web & Mobile tanpa memblokir layar) */}
        {statusMessage && (
          <View
            style={[
              styles.statusBox,
              statusMessage.type === "success"
                ? styles.statusSuccess
                : styles.statusError,
            ]}
          >
            <Text style={styles.statusText}>{statusMessage.text}</Text>
          </View>
        )}

        {/* Tombol Kirim */}
        <TouchableOpacity
          style={[styles.button, loading && { opacity: 0.7 }]}
          activeOpacity={0.85}
          onPress={handleResetPassword}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>Kirim Tautan Reset</Text>
          )}
        </TouchableOpacity>
      </View>
    </AuthResponsiveShell>
  );
}

const styles = StyleSheet.create({
  formContainer: {
    width: "100%",
  },
  title: {
    fontSize: 26,
    fontWeight: "700",
    fontFamily: "Poppins_700Bold",
    color: "#FFFFFF",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
    color: "#E0D6D6",
    lineHeight: 20,
    marginBottom: 22,
  },
  label: {
    fontSize: 13,
    fontWeight: "500",
    fontFamily: "Poppins_500Medium",
    color: "#FFFFFF",
    marginBottom: 8,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F2F2F7",
    borderRadius: 16,
    paddingHorizontal: 16,
    height: 50,
    marginBottom: 16,
  },
  input: {
    flex: 1,
    fontSize: 13.5,
    fontFamily: "Poppins_400Regular",
    color: "#1C1C1E",
    paddingRight: 10,
    ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : {}),
  },
  statusBox: {
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
  },
  statusSuccess: {
    backgroundColor: "rgba(46, 125, 50, 0.35)",
    borderWidth: 1,
    borderColor: "#66BB6A",
  },
  statusError: {
    backgroundColor: "rgba(211, 47, 47, 0.35)",
    borderWidth: 1,
    borderColor: "#EF5350",
  },
  statusText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
    lineHeight: 18,
  },
  button: {
    backgroundColor: "#CD2525",
    height: 50,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 8,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 14.5,
    fontWeight: "600",
    fontFamily: "Poppins_600SemiBold",
  },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  footerText: {
    color: "#FFFFFF",
    fontSize: 12.5,
    fontFamily: "Poppins_400Regular",
  },
  footerLink: {
    color: "#FF6B6B",
    fontSize: 13,
    fontWeight: "700",
    fontFamily: "Poppins_600SemiBold",
  },
});
