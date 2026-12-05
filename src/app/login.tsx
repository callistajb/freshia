import { Poppins_400Regular } from "@expo-google-fonts/poppins/400Regular";
import { Poppins_500Medium } from "@expo-google-fonts/poppins/500Medium";
import { Poppins_600SemiBold } from "@expo-google-fonts/poppins/600SemiBold";
import { Poppins_700Bold } from "@expo-google-fonts/poppins/700Bold";
import { Ionicons } from "@expo/vector-icons";
import { useFonts } from "expo-font";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useGoogleAuth } from "../hooks/useGoogleAuth";

export default function SignUpStepOneScreen() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");

  const router = useRouter();
  const { handleGoogleSignIn, googleLoading, disabled } = useGoogleAuth();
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

  const showNotification = (title: string, message: string) => {
    if (Platform.OS === "web") {
      window.alert(`${title}: ${message}`);
    } else {
      Alert.alert(title, message);
    }
  };

  // Filter Nama Lengkap agar hanya menerima huruf, spasi, titik, apostrof, atau tanda hubung
  const handleFullNameChange = (text: string) => {
    const cleaned = text.replace(/[^a-zA-Z\s.,'-]/g, "");
    setFullName(cleaned);
  };

  const handleNext = () => {
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName || !trimmedEmail) {
      showNotification(
        "Perhatian",
        "Masukkan nama lengkap dan email terlebih dahulu.",
      );
      return;
    }

    if (trimmedName.length < 2) {
      showNotification(
        "Validasi Nama",
        "Nama lengkap minimal harus terdiri dari 2 huruf.",
      );
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!emailRegex.test(trimmedEmail)) {
      showNotification(
        "Format Email Tidak Valid",
        "Masukkan alamat email yang benar (contoh: nama@email.com).",
      );
      return;
    }

    router.push({
      pathname: "/signup2",
      params: {
        fullName: trimmedName,
        email: trimmedEmail,
      },
    });
  };

  return (
    <LinearGradient
      colors={["#FF2E2E", "#8B0B08", "#1E0505"]}
      locations={[0, 0.4, 1]}
      style={styles.container}
    >
      <StatusBar style="light" />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header Logo Freshia */}
          <View style={styles.header}>
            <Image
              source={require("../../assets/images/freshia-logo.png")}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>

          {/* Form Sign Up Tahap 1 */}
          <View style={styles.formContainer}>
            <Text style={styles.heading}>Sign Up</Text>

            {/* Input Nama Lengkap */}
            <Text style={styles.label}>Nama Lengkap</Text>
            <View style={styles.inputWrapper}>
              <TextInput
                style={styles.input}
                placeholder="Masukkan Nama Lengkap (hanya huruf)"
                placeholderTextColor="#8E8E93"
                value={fullName}
                onChangeText={handleFullNameChange}
                autoCapitalize="words"
                maxLength={50}
              />
              <Ionicons name="person-outline" size={20} color="#6E6E73" />
            </View>

            {/* Input Email */}
            <Text style={styles.label}>Email</Text>
            <View style={[styles.inputWrapper, { marginBottom: 28 }]}>
              <TextInput
                style={styles.input}
                placeholder="Masukkan Email"
                placeholderTextColor="#8E8E93"
                value={email}
                onChangeText={(t) => setEmail(t.replace(/\s/g, ""))}
                keyboardType="email-address"
                autoCapitalize="none"
              />
              <Ionicons name="mail-outline" size={20} color="#6E6E73" />
            </View>

            {/* Tombol Lanjut */}
            <TouchableOpacity
              style={styles.loginButton}
              activeOpacity={0.85}
              onPress={handleNext}
            >
              <Text style={styles.loginButtonText}>Lanjut</Text>
            </TouchableOpacity>

            {/* Pembatas "Atau daftar dengan" */}
            <View style={styles.dividerContainer}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>Atau daftar dengan</Text>
              <View style={styles.dividerLine} />
            </View>

            {/* Tombol Google */}
            <TouchableOpacity
              style={styles.googleButton}
              activeOpacity={0.85}
              onPress={handleGoogleSignIn}
              disabled={googleLoading || disabled}
            >
              {googleLoading ? (
                <ActivityIndicator color="#1C1C1E" />
              ) : (
                <>
                  <Image
                    source={require("../../assets/images/google-icon.png")}
                    style={styles.googleIcon}
                    resizeMode="contain"
                  />
                  <Text style={styles.googleButtonText}>Google</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* Footer Masuk */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>Sudah punya akun? </Text>
            <TouchableOpacity onPress={() => router.push("/signin")}>
              <Text style={styles.footerLink}>Masuk di sini</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 28,
    paddingTop: 70,
    paddingBottom: 36,
    justifyContent: "space-between",
  },
  header: {
    alignItems: "center",
    marginBottom: 40,
  },
  logo: {
    width: 200,
    height: 200,
  },
  formContainer: {
    width: "100%",
  },
  heading: {
    fontSize: 28,
    fontWeight: "700",
    fontFamily: "Poppins_700Bold",
    color: "#FFFFFF",
    marginBottom: 24,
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
    backgroundColor: "#E5E5EA",
    borderRadius: 25,
    height: 50,
    paddingHorizontal: 18,
    marginBottom: 16,
  },
  input: {
    flex: 1,
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
    color: "#1C1C1E",
    paddingRight: 10,
  },
  loginButton: {
    backgroundColor: "#CD2525",
    height: 50,
    borderRadius: 26,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 26,
  },
  loginButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
    fontFamily: "Poppins_600SemiBold",
  },
  dividerContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 22,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: "rgba(255, 255, 255, 0.25)",
  },
  dividerText: {
    color: "#D1C7C7",
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
    marginHorizontal: 12,
  },
  googleButton: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    height: 52,
    borderRadius: 26,
    justifyContent: "center",
    alignItems: "center",
  },
  googleIcon: {
    width: 22,
    height: 22,
    marginRight: 10,
  },
  googleButtonText: {
    color: "#1C1C1E",
    fontSize: 16,
    fontWeight: "600",
    fontFamily: "Poppins_600SemiBold",
  },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 32,
  },
  footerText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
  },
  footerLink: {
    color: "#FF2E2E",
    fontSize: 13,
    fontWeight: "700",
    fontFamily: "Poppins_400Regular",
  },
});
