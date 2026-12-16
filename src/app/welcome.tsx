import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";

export default function WelcomeScreen() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();

  const isDesktop = Platform.OS === "web" && width >= 860;

  // Ukuran responsif dinamis untuk layar HP & tablet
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

  if (isDesktop) {
    return (
      <LinearGradient
        colors={["#D9251F", "#8B0B08", "#1E0505"]}
        locations={[0, 0.46, 1]}
        style={styles.container}
      >
        <StatusBar style="light" />
        <View style={styles.desktopOrbTop} pointerEvents="none" />
        <View style={styles.desktopOrbBottom} pointerEvents="none" />

        <ScrollView
          contentContainerStyle={styles.desktopScroll}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.desktopHeroGrid}>
            {/* Kolom Kiri: Branding, Headline, Fitur & CTA */}
            <View style={styles.desktopLeftCol}>
              <Image
                source={require("../../assets/images/freshia-logo.png")}
                style={styles.desktopLogo}
                resizeMode="contain"
              />

              <View style={styles.desktopPill}>
                <Ionicons name="sparkles" size={14} color="#FFD5D3" />
                <Text style={styles.desktopPillText}>
                  AI Fruit Freshness Assistant
                </Text>
              </View>

              <Text style={styles.desktopTitle}>Know Your Fruit Better</Text>
              <Text style={styles.desktopSubtitle}>
                Kenali tingkat kesegaran buah dalam sekali scan, pantau
                countdown masa layak makan dengan pengingat otomatis, dan
                temukan resep penyelamatan sebelum terbuang.
              </Text>

              <View style={styles.desktopHighlights}>
                <View style={styles.desktopHighlightChip}>
                  <Ionicons name="camera-outline" size={16} color="#FFFFFF" />
                  <Text style={styles.desktopHighlightText}>AI Vision Scan</Text>
                </View>
                <View style={styles.desktopHighlightChip}>
                  <Ionicons
                    name="notifications-outline"
                    size={16}
                    color="#FFFFFF"
                  />
                  <Text style={styles.desktopHighlightText}>
                    Pengingat 24j & 12j
                  </Text>
                </View>
                <View style={styles.desktopHighlightChip}>
                  <Ionicons
                    name="restaurant-outline"
                    size={16}
                    color="#FFFFFF"
                  />
                  <Text style={styles.desktopHighlightText}>
                    Resep & Eco-Action
                  </Text>
                </View>
              </View>

              <View style={styles.desktopCtaRow}>
                <TouchableOpacity
                  style={styles.desktopSignUpBtn}
                  activeOpacity={0.85}
                  onPress={() => router.push("/login")}
                >
                  <Text style={styles.signUpButtonText}>Mulai Daftar</Text>
                  <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.desktopLoginBtn}
                  activeOpacity={0.85}
                  onPress={() => router.push("/signin")}
                >
                  <Text style={styles.loginOutlineButtonText}>
                    I have an account
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Kolom Kanan: Showcase Maskot & Ornamen Daun */}
            <View style={styles.desktopRightCol}>
              <View style={styles.desktopMascotHalo}>
                <Image
                  source={require("../../assets/images/daun.png")}
                  style={styles.desktopLeafLeft}
                  resizeMode="contain"
                />
                <Image
                  source={require("../../assets/images/daun.png")}
                  style={styles.desktopLeafRight}
                  resizeMode="contain"
                />
                <Image
                  source={require("../../assets/images/mascot.png")}
                  style={styles.desktopMascotImage}
                  resizeMode="contain"
                />
              </View>
            </View>
          </View>
        </ScrollView>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient
      colors={["#FF2E2E", "#8B0B08", "#1E0505"]}
      locations={[0, 0.42, 1]}
      style={styles.container}
    >
      <StatusBar style="light" />

      {/* Wrapper responsif agar proporsional di semua ukuran HP */}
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

  /* Desktop Web Landing Hero */
  desktopOrbTop: {
    position: "absolute",
    top: -120,
    right: -80,
    width: 440,
    height: 440,
    borderRadius: 220,
    backgroundColor: "rgba(255, 110, 100, 0.16)",
  },
  desktopOrbBottom: {
    position: "absolute",
    bottom: -150,
    left: -100,
    width: 480,
    height: 480,
    borderRadius: 240,
    backgroundColor: "rgba(0, 0, 0, 0.28)",
  },
  desktopScroll: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
    paddingVertical: 40,
  },
  desktopHeroGrid: {
    width: "100%",
    maxWidth: 1080,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 48,
  },
  desktopLeftCol: {
    flex: 1.1,
  },
  desktopLogo: {
    width: 162,
    height: 70,
    marginBottom: 20,
  },
  desktopPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: "rgba(255, 255, 255, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.24)",
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 20,
    marginBottom: 18,
  },
  desktopPillText: {
    color: "#FFFFFF",
    fontSize: 12.5,
    fontFamily: "Poppins_600SemiBold",
  },
  desktopTitle: {
    fontSize: 44,
    lineHeight: 52,
    fontFamily: "Poppins_700Bold",
    color: "#FFFFFF",
    marginBottom: 14,
  },
  desktopSubtitle: {
    fontSize: 15.5,
    lineHeight: 25,
    fontFamily: "Poppins_400Regular",
    color: "#F3DCDC",
    marginBottom: 26,
    maxWidth: 520,
  },
  desktopHighlights: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 32,
  },
  desktopHighlightChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.18)",
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  desktopHighlightText: {
    color: "#FFFFFF",
    fontSize: 12.5,
    fontFamily: "Poppins_500Medium",
  },
  desktopCtaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  desktopSignUpBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#CD2525",
    height: 54,
    paddingHorizontal: 28,
    borderRadius: 27,
    shadowColor: "#CD2525",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.38,
    shadowRadius: 16,
    elevation: 8,
  },
  desktopLoginBtn: {
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    height: 54,
    paddingHorizontal: 26,
    borderRadius: 27,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.38)",
    justifyContent: "center",
    alignItems: "center",
  },
  desktopRightCol: {
    flex: 0.9,
    alignItems: "center",
    justifyContent: "center",
  },
  desktopMascotHalo: {
    width: 410,
    height: 410,
    borderRadius: 205,
    backgroundColor: "rgba(255, 255, 255, 0.07)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.14)",
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  desktopMascotImage: {
    width: 340,
    height: 340,
    zIndex: 2,
  },
  desktopLeafLeft: {
    position: "absolute",
    width: 170,
    height: 170,
    top: -16,
    left: -26,
    opacity: 0.85,
  },
  desktopLeafRight: {
    position: "absolute",
    width: 150,
    height: 150,
    bottom: 10,
    right: -20,
    opacity: 0.85,
    transform: [{ scaleX: -1 }],
  },

  /* Mobile Layout */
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
