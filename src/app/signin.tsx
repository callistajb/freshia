import { Poppins_400Regular } from "@expo-google-fonts/poppins/400Regular";
import { Poppins_500Medium } from "@expo-google-fonts/poppins/500Medium";
import { Poppins_600SemiBold } from "@expo-google-fonts/poppins/600SemiBold";
import { Poppins_700Bold } from "@expo-google-fonts/poppins/700Bold";
import { Ionicons } from "@expo/vector-icons";
import { useFonts } from "expo-font";
import { useRouter } from "expo-router";
import { signInWithEmailAndPassword } from "firebase/auth";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { AuthResponsiveShell } from "../components/AuthResponsiveShell";
import { auth } from "../firebaseConfig";
import { useGoogleAuth } from "../hooks/useGoogleAuth";
import { createOrUpdateUserProfile } from "../services/firestoreService";

export default function SignInScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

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

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      showNotification(
        "Perhatian",
        "Masukkan email dan kata sandi terlebih dahulu.",
      );
      return;
    }

    setLoading(true);
    try {
      const credential = await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password,
      );

      // Update lastLoginAt di Firestore (buat profil jika belum ada)
      createOrUpdateUserProfile({
        uid: credential.user.uid,
        displayName: credential.user.displayName || email.trim().split("@")[0],
        email: email.trim(),
        provider: "email",
      }).catch(() => {}); // Fire-and-forget

      router.replace("/(tabs)");
    } catch (error: any) {
      let errorMessage = "Terjadi kesalahan saat login.";
      if (
        error.code === "auth/invalid-credential" ||
        error.code === "auth/wrong-password" ||
        error.code === "auth/user-not-found"
      ) {
        errorMessage = "Email atau kata sandi salah.";
      } else if (error.code === "auth/invalid-email") {
        errorMessage = "Format email tidak valid.";
      } else if (error.code === "auth/too-many-requests") {
        errorMessage =
          "Terlalu banyak percobaan gagal. Coba lagi beberapa saat.";
      }
      showNotification("Gagal Masuk", errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthResponsiveShell
      footer={
        <View style={styles.footer}>
          <Text style={styles.footerText}>Belum punya akun? </Text>
          <TouchableOpacity onPress={() => router.push("/login")}>
            <Text style={styles.footerLink}>Daftar di sini</Text>
          </TouchableOpacity>
        </View>
      }
    >
      {/* Form Sign In */}
      <View style={styles.formContainer}>
        <Text style={styles.heading}>Sign In</Text>

        {/* Input Email */}
        <Text style={styles.label}>Email</Text>
        <View style={styles.inputWrapper}>
          <TextInput
            style={styles.input}
            placeholder="Masukkan email"
            placeholderTextColor="#8E8E93"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <Ionicons name="mail-outline" size={20} color="#6E6E73" />
        </View>

        {/* Input Kata Sandi */}
        <Text style={styles.label}>Kata Sandi</Text>
        <View style={styles.inputWrapper}>
          <TextInput
            style={styles.input}
            placeholder="Masukkan kata sandi"
            placeholderTextColor="#8E8E93"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
          />
          <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
            <Ionicons
              name={showPassword ? "eye-outline" : "eye-off-outline"}
              size={20}
              color="#6E6E73"
            />
          </TouchableOpacity>
        </View>

        {/* Lupa Kata Sandi */}
        <TouchableOpacity
          style={styles.forgotPasswordContainer}
          onPress={() => router.push("/forgot-password")}
        >
          <Text style={styles.forgotPasswordText}>Lupa Kata Sandi?</Text>
        </TouchableOpacity>

        {/* Tombol Login */}
        <TouchableOpacity
          style={styles.loginButton}
          activeOpacity={0.85}
          onPress={handleLogin}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.loginButtonText}>Login</Text>
          )}
        </TouchableOpacity>

        {/* Pembatas "Atau masuk dengan" */}
        <View style={styles.dividerContainer}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>Atau masuk dengan</Text>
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
    </AuthResponsiveShell>
  );
}

const styles = StyleSheet.create({
  formContainer: {
    width: "100%",
  },
  heading: {
    fontSize: 28,
    fontWeight: "700",
    fontFamily: "Poppins_700Bold",
    color: "#FFFFFF",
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
    height: 50,
    paddingHorizontal: 16,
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
  forgotPasswordContainer: {
    alignSelf: "flex-end",
    marginBottom: 22,
  },
  forgotPasswordText: {
    fontSize: 12.5,
    fontFamily: "Poppins_500Medium",
    color: "#F3DCDC",
  },
  loginButton: {
    backgroundColor: "#CD2525",
    height: 50,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 22,
  },
  loginButtonText: {
    color: "#FFFFFF",
    fontSize: 14.5,
    fontWeight: "600",
    fontFamily: "Poppins_600SemiBold",
  },
  dividerContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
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
    height: 50,
    borderRadius: 16,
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
    fontSize: 15,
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
