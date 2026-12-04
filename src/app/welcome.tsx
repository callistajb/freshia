import { Poppins_400Regular } from "@expo-google-fonts/poppins/400Regular";
import { Poppins_500Medium } from "@expo-google-fonts/poppins/500Medium";
import { Poppins_600SemiBold } from "@expo-google-fonts/poppins/600SemiBold";
import { Poppins_700Bold } from "@expo-google-fonts/poppins/700Bold";
import { useFonts } from "expo-font";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  Dimensions,
  Image,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

const { width, height } = Dimensions.get("window");

export default function WelcomeScreen() {
  const router = useRouter();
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

  return (
    <LinearGradient
      colors={["#FF2E2E", "#8B0B08", "#1E0505"]}
      locations={[0, 0.4, 1]}
      style={styles.container}
    >
      <StatusBar style="light" />

      {/* Ornamen Daun Kiri Bawah */}
      <Image
        source={require("../../assets/images/daun.png")}
        style={styles.leafLowerLeft}
        resizeMode="contain"
      />

      {/* Ornamen Daun Kiri Atas */}
      <Image
        source={require("../../assets/images/daun.png")}
        style={styles.leafTopLeft}
        resizeMode="contain"
      />

      {/* Ornamen Daun Kanan Tengah */}
      <Image
        source={require("../../assets/images/daun.png")}
        style={styles.leafMidRight}
        resizeMode="contain"
      />

      {/* Ilustrasi Karakter Maskot */}
      <View style={styles.mascotContainer}>
        <Image
          source={require("../../assets/images/mascot.png")}
          style={styles.mascotImage}
          resizeMode="stretch"
        />
        <Image
          source={require("../../assets/images/freshia-logo.png")}
          style={styles.logo}
          resizeMode="contain"
        />
      </View>

      {/* Konten Bawah (Tagline & Tombol) */}
      <View style={styles.bottomSection}>
        <Text style={styles.title}>Know Your Fruit Better</Text>
        <Text style={styles.subtitle}>
          Kenali tingkat kesegarannya dalam sekali cek.
        </Text>

        {/* Tombol Sign Up */}
        <TouchableOpacity
          style={styles.signUpButton}
          activeOpacity={0.85}
          onPress={() => router.push("/login")}
        >
          <Text style={styles.signUpButtonText}>Sign Up</Text>
        </TouchableOpacity>

        {/* Tombol I have an account */}
        <TouchableOpacity
          style={styles.loginOutlineButton}
          activeOpacity={0.85}
          onPress={() => router.push("/signin")}
        >
          <Text style={styles.loginOutlineButtonText}>I have an account</Text>
        </TouchableOpacity>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minHeight: "100%",
    width: "100%",
    justifyContent: "space-between",
    backgroundColor: "#1C0303",
    ...(Platform.OS === "web" && {
      // Mengatasi sisa putih pas di-inspect web agar ikut gelap menyatu
      minHeight: "100vh" as any,
    }),
  },
  leafLowerLeft: {
    position: "absolute",
    top: height * 0.35,
    left: -10,
    width: 160,
    height: 160,
    opacity: 0.9,
  },
  leafTopLeft: {
    position: "absolute",
    top: 40,
    left: -10,
    width: 311,
    height: 311,
    opacity: 0.9,
  },
  leafMidRight: {
    position: "absolute",
    top: height * 0.15,
    right: -8,
    width: 180,
    height: 180,
    opacity: 0.9,
    transform: [{ scaleX: -1 }],
  },
  mascotContainer: {
    flex: 1,
    position: "relative",
  },
  mascotImage: {
    position: "absolute",
    right: -18,
    bottom: 30,
    width: width * 0.75,
    height: height * 0.35,
  },
  bottomSection: {
    paddingHorizontal: 14,
    paddingBottom: 36,
  },
  logo: {
    position: "absolute",
    left: 5,
    bottom: 10,
    width: 150,
    height: 150,
  },
  title: {
    fontSize: 20,
    left: 5,
    fontFamily: "Poppins_700Bold",
    color: "#FFFFFF",
  },
  subtitle: {
    fontSize: 13,
    left: 5,
    fontFamily: "Poppins_400Regular",
    color: "#E0D6D6",
    marginBottom: 22,
  },
  signUpButton: {
    backgroundColor: "#CD2525",
    height: 55,
    borderRadius: 26,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14,
  },
  signUpButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontFamily: "Poppins_600SemiBold",
  },
  loginOutlineButton: {
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    height: 55,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.35)",
    justifyContent: "center",
    alignItems: "center",
  },
  loginOutlineButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontFamily: "Poppins_500Medium",
  },
});
