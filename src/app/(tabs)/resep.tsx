import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { onAuthStateChanged, User } from "firebase/auth";
import { useCallback, useEffect, useState } from "react";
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
import { auth } from "../../firebaseConfig";
import { resolveUserAvatar } from "../../utils/avatarSync";

export default function ResepScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktopWeb = Platform.OS === "web" && width >= 900;
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [customPhoto, setCustomPhoto] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      resolveUserAvatar(currentUser)
        .then(setCustomPhoto)
        .catch(() => {});
      setUser(currentUser);
      setImgError(false);
    });
    return unsubscribe;
  }, []);

  const displayName =
    user?.displayName || (user?.email ? user.email.split("@")[0] : "Freshian");
  const activeAvatarUri = customPhoto || user?.photoURL || null;
  useFocusEffect(
    useCallback(() => {
      resolveUserAvatar(auth.currentUser)
        .then((av) => {
          setCustomPhoto(av);
          setImgError(false);
        })
        .catch(() => {});
    }, []),
  );

  const handleSelectCategory = (kategori: "makanan" | "minuman") => {
    router.push({
      pathname: "/resep-list",
      params: { kategori },
    });
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          isDesktopWeb && { paddingBottom: 44 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header Merah */}
        <View
          style={[
            styles.headerSection,
            isDesktopWeb && { paddingTop: 26, paddingBottom: 44, paddingHorizontal: 36 },
          ]}
        >
          {/* Top Bar: Logo Freshia (HP) & Foto Profil Kanan Atas */}
          <View style={[styles.topBar, isDesktopWeb && { marginBottom: 8 }]}>
            {!isDesktopWeb ? (
              <Image
                source={require("../../../assets/images/freshia-logo.png")}
                style={styles.logo}
                resizeMode="contain"
              />
            ) : (
              <View />
            )}
            <TouchableOpacity
              onPress={() => router.push("/(tabs)/profile")}
              activeOpacity={0.8}
              style={styles.profileAvatarButton}
            >
              {activeAvatarUri && !imgError ? (
                Platform.OS === "web" ? (
                  <img
                    src={activeAvatarUri}
                    alt="Profile"
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: 21,
                      objectFit: "cover",
                    }}
                  />
                ) : (
                  <Image
                    source={{ uri: activeAvatarUri }}
                    style={styles.profileAvatar}
                    onError={() => setImgError(true)}
                  />
                )
              ) : (
                <View style={styles.profileAvatarFallback}>
                  <Ionicons name="person" size={22} color="#9A1B17" />
                </View>
              )}
            </TouchableOpacity>
          </View>

          {/* Sapaan Pengguna */}
          <View style={styles.greetingContainer}>
            <Text style={styles.greetingTitle}>Hi, {displayName}!</Text>
            <Text style={styles.greetingSubtitle}>
              Yuk jaga buah-buahanmu tetap segar{"\n"}dan nikmati setiap
              gigitannya!
            </Text>
          </View>
        </View>

        {/* Konten Putih Melengkung */}
        <View
          style={[
            styles.whiteBody,
            isDesktopWeb && { paddingHorizontal: 36, paddingTop: 28 },
          ]}
        >
          <View
            style={
              isDesktopWeb
                ? { width: "100%", maxWidth: 980, alignSelf: "center" }
                : undefined
            }
          >
            {/* Maskot Buah Freshia bertengger di kanan batas merah-putih */}
            <Image
              source={require("../../../assets/images/buah freshia.png")}
              style={styles.buahFreshiaMascot}
              resizeMode="contain"
              pointerEvents="none"
            />

            <Text style={styles.sectionTitle}>Resep Olahan Buah</Text>
            <Text style={styles.sectionSubtitle}>
              Yuk, olah jadi resep lezat hari ini
            </Text>

            <View
              style={
                isDesktopWeb
                  ? { flexDirection: "row", gap: 18 }
                  : undefined
              }
            >
              {/* Kartu 1: Olahan Makanan Buah (Foto Makanan di Kiri, Teks di Kanan) */}
              <TouchableOpacity
                style={[styles.categoryCard, isDesktopWeb && { flex: 1 }]}
                activeOpacity={0.85}
                onPress={() => handleSelectCategory("makanan")}
              >
                <Image
                  source={require("../../../assets/images/recipes/fruit-salad.jpg")}
                  style={styles.categoryImageLeft}
                  resizeMode="cover"
                />
                <View style={styles.categoryTextWrapper}>
                  <Text style={styles.categoryTitle}>Olahan Makanan Buah</Text>
                </View>
              </TouchableOpacity>

              {/* Kartu 2: Olahan Minuman Buah (Teks di Kiri, Foto Minuman di Kanan) */}
              <TouchableOpacity
                style={[styles.categoryCard, isDesktopWeb && { flex: 1 }]}
                activeOpacity={0.85}
                onPress={() => handleSelectCategory("minuman")}
              >
                <View style={styles.categoryTextWrapper}>
                  <Text style={styles.categoryTitle}>Olahan Minuman Buah</Text>
                </View>
                <Image
                  source={require("../../../assets/images/recipes/smoothie.jpg")}
                  style={styles.categoryImageRight}
                  resizeMode="cover"
                />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#FFFBFB",
  },
  scrollView: {
    flex: 1,
    backgroundColor: "#FFFBFB",
  },
  scrollContent: {
    flexGrow: 1,
    backgroundColor: "#FFFBFB",
    paddingBottom: 110,
  },
  headerSection: {
    backgroundColor: "#C8201B",
    paddingTop: Platform.OS === "ios" ? 56 : 36,
    paddingHorizontal: 22,
    paddingBottom: 62,
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },
  logo: {
    width: 100,
    height: 100,
  },
  profileAvatarButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
  },
  profileAvatar: {
    width: 42,
    height: 42,
  },
  profileAvatarFallback: {
    width: 42,
    height: 42,
    backgroundColor: "#FDECEC",
    justifyContent: "center",
    alignItems: "center",
  },
  greetingContainer: {
    paddingRight: 20,
  },
  greetingTitle: {
    fontSize: 20,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
    color: "#FFFFFF",
    marginBottom: 6,
  },
  greetingSubtitle: {
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
    lineHeight: 19,
    color: "#FDECEC",
  },

  /* Body Putih Melengkung */
  whiteBody: {
    flex: 1,
    backgroundColor: "#FFFBFB",
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    marginTop: -24,
    paddingTop: 22,
    paddingHorizontal: 20,
    position: "relative",
  },
  buahFreshiaMascot: {
    position: "absolute",
    top: -90,
    right: 14,
    width: 150,
    height: 150,
    zIndex: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
    color: "#8E1612",
    marginBottom: 3,
  },
  sectionSubtitle: {
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
    color: "#9A1B17",
    marginBottom: 18,
  },

  /* Kartu Kategori Resep */
  categoryCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8E2E2",
    borderRadius: 24,
    paddingVertical: 16,
    paddingHorizontal: 20,
    marginBottom: 18,
    minHeight: 146,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  categoryImageLeft: {
    width: 108,
    height: 108,
    borderRadius: 18,
    marginRight: 14,
  },
  categoryImageRight: {
    width: 108,
    height: 108,
    borderRadius: 18,
    marginLeft: 14,
  },
  categoryTextWrapper: {
    flex: 1,
    justifyContent: "center",
  },
  categoryTitle: {
    fontSize: 16.5,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
    color: "#8E1612",
    lineHeight: 22,
  },
});
