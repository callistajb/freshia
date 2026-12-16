import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";

interface AuthResponsiveShellProps {
  children: ReactNode;
  footer?: ReactNode;
  onBack?: () => void;
}

export function AuthResponsiveShell({
  children,
  footer,
  onBack,
}: AuthResponsiveShellProps) {
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === "web" && width >= 860;

  return (
    <LinearGradient
      colors={["#D9251F", "#8B0B08", "#1E0505"]}
      locations={[0, 0.45, 1]}
      style={styles.container}
    >
      <StatusBar style="light" />

      {/* Aksen cahaya lembut di latar desktop */}
      {isDesktop && (
        <>
          <View style={styles.decorOrbTop} pointerEvents="none" />
          <View style={styles.decorOrbBottom} pointerEvents="none" />
        </>
      )}

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            isDesktop && styles.scrollContentDesktop,
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {isDesktop ? (
            <View style={styles.desktopCard}>
              {/* Panel Kiri: Branding & Value Proposition Freshia */}
              <View style={styles.desktopLeftPane}>
                {onBack && (
                  <TouchableOpacity
                    onPress={onBack}
                    style={styles.desktopBackBtn}
                    activeOpacity={0.75}
                  >
                    <Ionicons name="arrow-back" size={18} color="#FFFFFF" />
                    <Text style={styles.desktopBackText}>Kembali</Text>
                  </TouchableOpacity>
                )}

                <Image
                  source={require("../../assets/images/freshia-logo.png")}
                  style={styles.desktopLogo}
                  resizeMode="contain"
                />

                <Text style={styles.desktopHeroTitle}>
                  Know Your Fruit Better
                </Text>
                <Text style={styles.desktopHeroSub}>
                  Scan tingkat kesegaran buah dengan AI, pantau countdown masa
                  layak makan, dan temukan resep penyelamatan sebelum terbuang.
                </Text>

                <View style={styles.featureList}>
                  <View style={styles.featureItem}>
                    <View style={styles.featureIconCircle}>
                      <Ionicons
                        name="scan-outline"
                        size={16}
                        color="#FFFFFF"
                      />
                    </View>
                    <Text style={styles.featureText}>
                      Deteksi kesegaran AI untuk Pribadi & UMKM
                    </Text>
                  </View>
                  <View style={styles.featureItem}>
                    <View style={styles.featureIconCircle}>
                      <Ionicons
                        name="notifications-outline"
                        size={16}
                        color="#FFFFFF"
                      />
                    </View>
                    <Text style={styles.featureText}>
                      Pengingat otomatis 24 jam & 12 jam sebelum busuk
                    </Text>
                  </View>
                  <View style={styles.featureItem}>
                    <View style={styles.featureIconCircle}>
                      <Ionicons
                        name="restaurant-outline"
                        size={16}
                        color="#FFFFFF"
                      />
                    </View>
                    <Text style={styles.featureText}>
                      Rekomendasi resep olahan & panduan Eco-Action
                    </Text>
                  </View>
                </View>

                <Image
                  source={require("../../assets/images/mascot.png")}
                  style={styles.desktopMascot}
                  resizeMode="contain"
                />
              </View>

              {/* Panel Kanan: Form Auth */}
              <View style={styles.desktopRightPane}>
                <View style={styles.desktopFormInner}>
                  {children}
                  {footer && <View style={styles.desktopFooter}>{footer}</View>}
                </View>
              </View>
            </View>
          ) : (
            <View style={styles.mobileFrame}>
              <View style={styles.mobileHeader}>
                {onBack && (
                  <TouchableOpacity
                    onPress={onBack}
                    style={styles.mobileBackBtn}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
                  </TouchableOpacity>
                )}
                <Image
                  source={require("../../assets/images/freshia-logo.png")}
                  style={styles.mobileLogo}
                  resizeMode="contain"
                />
              </View>

              <View style={styles.mobileBody}>{children}</View>

              {footer && <View style={styles.mobileFooter}>{footer}</View>}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    ...(Platform.OS === "web" ? ({ minHeight: "100dvh" } as any) : {}),
  },
  decorOrbTop: {
    position: "absolute",
    top: -120,
    right: -80,
    width: 380,
    height: 380,
    borderRadius: 190,
    backgroundColor: "rgba(255, 110, 100, 0.16)",
  },
  decorOrbBottom: {
    position: "absolute",
    bottom: -140,
    left: -100,
    width: 420,
    height: 420,
    borderRadius: 210,
    backgroundColor: "rgba(0, 0, 0, 0.25)",
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: Platform.OS === "ios" ? 64 : 48,
    paddingBottom: 34,
    justifyContent: "space-between",
  },
  scrollContentDesktop: {
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 36,
    paddingHorizontal: 32,
  },

  /* Desktop Split Card */
  desktopCard: {
    width: "100%",
    maxWidth: 980,
    minHeight: 590,
    flexDirection: "row",
    borderRadius: 30,
    overflow: "hidden",
    backgroundColor: "rgba(28, 7, 7, 0.62)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.16)",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 22 },
    shadowOpacity: 0.42,
    shadowRadius: 36,
    elevation: 18,
  },
  desktopLeftPane: {
    flex: 0.96,
    backgroundColor: "rgba(200, 32, 27, 0.34)",
    borderRightWidth: 1,
    borderRightColor: "rgba(255, 255, 255, 0.12)",
    paddingHorizontal: 38,
    paddingVertical: 36,
    justifyContent: "space-between",
    position: "relative",
    overflow: "hidden",
  },
  desktopBackBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: "rgba(255,255,255,0.14)",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    marginBottom: 14,
  },
  desktopBackText: {
    color: "#FFFFFF",
    fontSize: 12.5,
    fontFamily: "Poppins_500Medium",
  },
  desktopLogo: {
    width: 146,
    height: 62,
    marginBottom: 14,
  },
  desktopHeroTitle: {
    fontSize: 28,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
    color: "#FFFFFF",
    lineHeight: 35,
    marginBottom: 10,
  },
  desktopHeroSub: {
    fontSize: 13.5,
    fontFamily: "Poppins_400Regular",
    color: "#F6DFDF",
    lineHeight: 21,
    marginBottom: 22,
  },
  featureList: {
    gap: 12,
    marginBottom: 16,
    zIndex: 2,
  },
  featureItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  featureIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: "rgba(255, 255, 255, 0.16)",
    justifyContent: "center",
    alignItems: "center",
  },
  featureText: {
    flex: 1,
    fontSize: 12.5,
    fontFamily: "Poppins_500Medium",
    color: "#FFFFFF",
    lineHeight: 18,
  },
  desktopMascot: {
    width: 175,
    height: 175,
    alignSelf: "flex-end",
    marginBottom: -22,
    marginRight: -12,
    opacity: 0.96,
  },
  desktopRightPane: {
    flex: 1.04,
    paddingHorizontal: 44,
    paddingVertical: 40,
    justifyContent: "center",
    backgroundColor: "rgba(18, 4, 4, 0.35)",
  },
  desktopFormInner: {
    width: "100%",
    maxWidth: 400,
    alignSelf: "center",
  },
  desktopFooter: {
    marginTop: 22,
  },

  /* Mobile Layout */
  mobileFrame: {
    flex: 1,
    width: "100%",
    maxWidth: 460,
    alignSelf: "center",
    justifyContent: "space-between",
  },
  mobileHeader: {
    alignItems: "center",
    marginBottom: 28,
    position: "relative",
  },
  mobileBackBtn: {
    position: "absolute",
    left: 0,
    top: 8,
    zIndex: 2,
    width: 40,
    height: 40,
    justifyContent: "center",
  },
  mobileLogo: {
    width: 175,
    height: 110,
  },
  mobileBody: {
    width: "100%",
  },
  mobileFooter: {
    marginTop: 28,
  },
});
