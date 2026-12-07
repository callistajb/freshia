import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  Image,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";

export default function WelcomeScreen() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();

  // Ukuran responsif dinamis untuk semua layar (HP kecil, HP besar, tablet, maupun web desktop)
  const frameWidth = Math.min(width, 480);
  const isCompactHeight = height < 700;
  const mascotSize = Math.min(
    frameWidth * 0.76,
    height * (isCompactHeight ? 0.36 : 0.42),
    330,
  );
  const logoWidth = Math.min(frameWidth * 0.36, 148);
  const logoHeight = Math.round(logoWidth * 0.48);
  const leafTopSize = Math.min(frameWidth * 0.56, 230);
  const leafMidSize = Math.min(frameWidth * 0.38, 160);
  const leafLowSize = Math.min(frameWidth * 0.34, 145);

  return (
    <LinearGradient
      colors={["#FF2E2E", "#8B0B08", "#1E0505"]}
      locations={[0, 0.42, 1]}
      style={styles.container}
    >
      <StatusBar style="light" />

      {/* Wrapper responsif agar proporsional di semua ukuran HP maupun desktop web */}
      <View style={[styles.responsiveFrame, { maxWidth: 480 }]}>
        {/* Ornamen Daun Kiri Atas */}
        <Image
          source={require("../../assets/images/daun.png")}
          style={[
            styles.leafTopLeft,
            {
              width: leafTopSize,
              height: leafTopSize,
              top: Math.max(16, height * 0.03),
              left: -leafTopSize * 0.12,
            },
          ]}
          resizeMode="contain"
        />

        {/* Ornamen Daun Kanan Tengah */}
        <Image
          source={require("../../assets/images/daun.png")}
          style={[
            styles.leafMidRight,
            {
              width: leafMidSize,
              height: leafMidSize,
              top: height * 0.14,
              right: -leafMidSize * 0.14,
            },
          ]}
          resizeMode="contain"
        />

        {/* Ornamen Daun Kiri Bawah */}
        <Image
          source={require("../../assets/images/daun.png")}
          style={[
            styles.leafLowerLeft,
            {
              width: leafLowSize,
              height: leafLowSize,
              top: height * 0.36,
              left: -leafLowSize * 0.14,
            },
          ]}
          resizeMode="contain"
        />

        {/* Area Hero: Maskot & Logo Proporsional */}
        <View style={styles.heroSection}>
          <Image
            source={require("../../assets/images/mascot.png")}
            style={[
              styles.mascotImage,
              {
                width: mascotSize,
                height: mascotSize,
              },
            ]}
            resizeMode="contain"
          />

          <View style={styles.logoRow}>
            <Image
              source={require("../../assets/images/freshia-logo.png")}
              style={{ width: logoWidth, height: logoHeight }}
              resizeMode="contain"
            />
          </View>
        </View>

        {/* Konten Bawah (Tagline & Tombol) */}
        <View
          style={[
            styles.bottomSection,
            { paddingBottom: isCompactHeight ? 24 : 38 },
          ]}
        >
          <Text style={[styles.title, isCompactHeight && { fontSize: 19 }]}>
            Know Your Fruit Better
          </Text>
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
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: "100%",
    backgroundColor: "#1E0505",
    overflow: "hidden",
    ...(Platform.OS === "web" && {
      minHeight: "100dvh" as any,
    }),
  },
  responsiveFrame: {
    flex: 1,
    width: "100%",
    alignSelf: "center",
    justifyContent: "space-between",
    position: "relative",
    overflow: "hidden",
  },
  leafLowerLeft: {
    position: "absolute",
    opacity: 0.85,
  },
  leafTopLeft: {
    position: "absolute",
    opacity: 0.9,
  },
  leafMidRight: {
    position: "absolute",
    opacity: 0.88,
    transform: [{ scaleX: -1 }],
  },
  heroSection: {
    flex: 1,
    justifyContent: "flex-end",
    paddingHorizontal: 22,
    paddingBottom: 14,
  },
  mascotImage: {
    alignSelf: "flex-end",
    marginRight: -10,
    marginBottom: -14,
  },
  logoRow: {
    alignItems: "flex-start",
    marginBottom: 6,
  },
  bottomSection: {
    paddingHorizontal: 22,
  },
  title: {
    fontSize: 22,
    fontFamily: "Poppins_700Bold",
    color: "#FFFFFF",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
    color: "#E0D6D6",
    marginBottom: 22,
    lineHeight: 19,
  },
  signUpButton: {
    backgroundColor: "#CD2525",
    height: 54,
    borderRadius: 27,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  signUpButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontFamily: "Poppins_600SemiBold",
  },
  loginOutlineButton: {
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    height: 54,
    borderRadius: 27,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.38)",
    justifyContent: "center",
    alignItems: "center",
  },
  loginOutlineButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontFamily: "Poppins_600SemiBold",
  },
});
