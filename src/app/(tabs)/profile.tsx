import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { deleteUser, onAuthStateChanged, signOut, User } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { auth, db } from "../../firebaseConfig";
import { RecipeImage } from "../../components/RecipeImage";
import {
  loadAllUserBookmarks,
  type LocalBookmarkedRecipe,
} from "../../utils/recipeBookmarks";
import {
  ensureCollectionsInitialized,
  submitFeedback,
} from "../../services/firestoreService";
import { resolveUserAvatar } from "../../utils/avatarSync";
import {
  cancelAllFruitNotifications,
  requestFruitNotificationPermission,
  rescheduleAllActiveFruitNotifications,
  sendTestFruitNotification,
} from "../../utils/fruitNotifications";

const HEADER_MAX_HEIGHT = Platform.OS === "ios" ? 296 : 278;
const HEADER_MIN_HEIGHT = Platform.OS === "ios" ? 108 : 92;
const HEADER_SCROLL_DISTANCE = HEADER_MAX_HEIGHT - HEADER_MIN_HEIGHT;

export default function ProfileScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktopWeb = Platform.OS === "web" && width >= 900;
  const scrollY = useRef(new Animated.Value(0)).current;
  const [isHeaderCompact, setIsHeaderCompact] = useState(false);
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [customPhoto, setCustomPhoto] = useState<string | null>(null);
  const [logoutModalVisible, setLogoutModalVisible] = useState(false);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [feedbackModalVisible, setFeedbackModalVisible] = useState(false);
  const [feedbackText, setFeedbackText] = useState("");
  const [feedbackRating, setFeedbackRating] = useState(5);
  const [sendingFeedback, setSendingFeedback] = useState(false);

  // Statistik nyata pengguna
  const [totalScans, setTotalScans] = useState(0);
  const [savedFruits, setSavedFruits] = useState(0);
  const [savedValueLabel, setSavedValueLabel] = useState("Rp 0");

  // Preferensi aplikasi
  const [defaultMode, setDefaultMode] = useState<"Pribadi" | "Bisnis">(
    "Pribadi",
  );
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [bookmarkedRecipes, setBookmarkedRecipes] = useState<
    LocalBookmarkedRecipe[]
  >([]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setImgError(false);
    });
    return unsubscribe;
  }, []);

  const loadProfileData = useCallback(async () => {
    const currentUser = auth.currentUser;
    if (currentUser) {
      await currentUser.reload().catch(() => {});
      setUser(auth.currentUser);
    }

    const currentUid = auth.currentUser?.uid;
    const resolvedAv = await resolveUserAvatar(auth.currentUser);
    if (resolvedAv) {
      setCustomPhoto(resolvedAv);
      setImgError(false);
    }
    if (currentUid) {
      ensureCollectionsInitialized(currentUid).catch(() => {});
    }

    // Muat foto profil kustom (Base64 dari cache lokal / Firestore)
    if (currentUid) {
      try {
        const cachedAvatar = await AsyncStorage.getItem(
          `@freshia_avatar_${currentUid}`,
        );
        if (cachedAvatar) {
          setCustomPhoto(cachedAvatar);
          setImgError(false);
        }

        const userSnap = await getDoc(doc(db, "users", currentUid));
        if (userSnap.exists()) {
          const userData = userSnap.data();
          if (userData.photoBase64) {
            const base64Str = String(userData.photoBase64);
            setCustomPhoto(base64Str);
            setImgError(false);
            await AsyncStorage.setItem(
              `@freshia_avatar_${currentUid}`,
              base64Str,
            );
          }
        }
      } catch {}
    }

    // Muat resep yang di-bookmark (tersedia offline & sinkron cloud)
    try {
      const savedList = await loadAllUserBookmarks(currentUid || null);
      setBookmarkedRecipes(savedList);
    } catch {}

    // Muat preferensi tersimpan
    try {
      const savedMode = await AsyncStorage.getItem("@freshia_default_mode");
      if (savedMode === "Bisnis" || savedMode === "Pribadi") {
        setDefaultMode(savedMode);
      }
      const savedReminder = await AsyncStorage.getItem(
        "@freshia_reminder_enabled",
      );
      if (savedReminder !== null) {
        setReminderEnabled(savedReminder === "true");
      }
    } catch {}

    // Hitung statistik dampak dari riwayat scan user
    let entries: { pct: number; salvage: string }[] = [];

    try {
      const stored = await AsyncStorage.getItem("@freshia_history");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          entries = parsed
            .filter(
              (item: any) =>
                !currentUid || !item.userId || item.userId === currentUid,
            )
            .map((item: any) => ({
              pct: Number(item.result?.analysis?.freshnessPercentage ?? 0),
              salvage: String(item.result?.analysis?.salvageValue || ""),
            }));
        }
      }
    } catch {}

    if (entries.length === 0 && currentUid) {
      try {
        const q = query(
          collection(db, "scan_history"),
          where("user_id", "==", currentUid),
        );
        const snap = await getDocs(q);
        entries = snap.docs.map((d) => {
          const data = d.data();
          return {
            pct: Number(data.analysis?.freshnessPercentage ?? 0),
            salvage: String(data.analysis?.salvageValue || ""),
          };
        });
      } catch {}
    }

    setTotalScans(entries.length);
    const rescued = entries.filter((e) => e.pct >= 40);
    setSavedFruits(rescued.length);

    // Akumulasi estimasi rupiah dari salvageValue (misal "Rp 15.000/kg" -> 15000)
    let totalRupiah = 0;
    rescued.forEach((e) => {
      const match = e.salvage.replace(/\./g, "").match(/(\d+)/);
      if (match) {
        const val = parseInt(match[1], 10);
        if (val >= 1000 && val <= 10000000) {
          totalRupiah += val;
        }
      }
    });

    if (totalRupiah >= 1000000) {
      setSavedValueLabel(`Rp ${(totalRupiah / 1000000).toFixed(1)} Jt`);
    } else if (totalRupiah >= 1000) {
      setSavedValueLabel(`Rp ${Math.round(totalRupiah / 1000)} Rb`);
    } else {
      setSavedValueLabel(`Rp ${totalRupiah}`);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadProfileData();
    }, [loadProfileData]),
  );

  const toggleDefaultMode = async () => {
    const nextMode = defaultMode === "Pribadi" ? "Bisnis" : "Pribadi";
    setDefaultMode(nextMode);
    await AsyncStorage.setItem("@freshia_default_mode", nextMode);
  };

  const toggleReminder = async (value: boolean) => {
    setReminderEnabled(value);
    await AsyncStorage.setItem("@freshia_reminder_enabled", String(value));
    if (value) {
      const granted = await requestFruitNotificationPermission();
      if (granted) {
        await rescheduleAllActiveFruitNotifications(auth.currentUser?.uid);
      }
    } else {
      await cancelAllFruitNotifications();
    }
  };

  const handleTestNotification = async () => {
    const ok = await sendTestFruitNotification();
    if (!ok) {
      const msg =
        "Izin notifikasi belum aktif. Aktifkan izin notifikasi di pengaturan HP/browser agar pengingat buah dapat muncul.";
      if (Platform.OS === "web") {
        window.alert(msg);
      } else {
        Alert.alert("Izin Notifikasi", msg);
      }
    } else if (Platform.OS !== "web") {
      Alert.alert(
        "Notifikasi Terkirim",
        "Notifikasi uji akan muncul di HP dalam 2 detik!",
      );
    }
  };

  const displayName =
    user?.displayName ||
    (user?.email ? user.email.split("@")[0] : "Pengguna Freshia");
  const displayEmail = user?.email || "user@freshia.com";
  const activeAvatarUri = customPhoto || user?.photoURL || null;
  const isGoogleProvider = user?.providerData?.some(
    (p) => p.providerId === "google.com",
  );

  const handleSendFeedback = () => {
    const userId = auth.currentUser?.uid;
    if (!userId) {
      if (Platform.OS === "web") {
        window.alert("Silakan login terlebih dahulu.");
      } else {
        Alert.alert(
          "Login Diperlukan",
          "Silakan login terlebih dahulu untuk memberi feedback.",
        );
      }
      return;
    }
    setFeedbackModalVisible(true);
  };

  const handleSubmitFeedback = async () => {
    const userId = auth.currentUser?.uid;
    if (!userId || !feedbackText.trim()) return;
    setSendingFeedback(true);
    try {
      await submitFeedback({
        userId,
        rating: feedbackRating,
        comment: feedbackText.trim(),
        category: "general",
        appVersion: "1.0.0",
      });
      setFeedbackModalVisible(false);
      setFeedbackText("");
      setFeedbackRating(5);
      if (Platform.OS === "web") {
        window.alert("Terima kasih atas feedback Anda!");
      } else {
        Alert.alert("Terima Kasih", "Feedback berhasil dikirim!");
      }
    } catch {
      if (Platform.OS === "web") {
        window.alert("Gagal mengirim feedback.");
      } else {
        Alert.alert("Error", "Gagal mengirim feedback. Coba lagi nanti.");
      }
    } finally {
      setSendingFeedback(false);
    }
  };

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    try {
      await signOut(auth);
      setLogoutModalVisible(false);
      router.replace("/welcome");
    } catch (error: any) {
      const msg = error?.message || "Gagal keluar dari akun.";
      if (Platform.OS === "web") {
        window.alert(msg);
      } else {
        Alert.alert("Error", msg);
      }
    } finally {
      setLoggingOut(false);
    }
  };

  const handleConfirmDeleteAccount = async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) return;

    setDeletingAccount(true);
    try {
      // Hapus dokumen scan_history milik user di Firestore
      const q = query(
        collection(db, "scan_history"),
        where("user_id", "==", currentUser.uid),
      );
      const snap = await getDocs(q);
      await Promise.allSettled(
        snap.docs.map((d) => deleteDoc(doc(db, "scan_history", d.id))),
      );

      // Hapus dokumen profil user di Firestore
      await deleteDoc(doc(db, "users", currentUser.uid)).catch(() => {});

      // Hapus cache lokal
      await AsyncStorage.removeItem("@freshia_history");
      await AsyncStorage.removeItem(`@freshia_avatar_${currentUser.uid}`);

      // Hapus akun Firebase Auth
      await deleteUser(currentUser);
      setDeleteModalVisible(false);
      router.replace("/welcome");
    } catch (error: any) {
      setDeleteModalVisible(false);
      const msg =
        error?.code === "auth/requires-recent-login"
          ? "Demi keamanan, silakan keluar lalu masuk kembali sebelum menghapus akun."
          : error?.message || "Gagal menghapus akun.";
      if (Platform.OS === "web") {
        window.alert(msg);
      } else {
        Alert.alert("Konfirmasi Keamanan", msg);
      }
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleInformationPersonal = () => {
    router.push("/edit-profile");
  };

  const handleChangePassword = () => {
    router.push("/change-password");
  };

  // Interpolasi animasi collapsible header saat halaman di-scroll
  const headerHeight = scrollY.interpolate({
    inputRange: [0, HEADER_SCROLL_DISTANCE],
    outputRange: [HEADER_MAX_HEIGHT, HEADER_MIN_HEIGHT],
    extrapolate: "clamp",
  });

  const expandedOpacity = scrollY.interpolate({
    inputRange: [0, HEADER_SCROLL_DISTANCE * 0.55],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });

  const expandedTranslateY = scrollY.interpolate({
    inputRange: [0, HEADER_SCROLL_DISTANCE * 0.65],
    outputRange: [0, -24],
    extrapolate: "clamp",
  });

  const expandedScale = scrollY.interpolate({
    inputRange: [0, HEADER_SCROLL_DISTANCE * 0.65],
    outputRange: [1, 0.86],
    extrapolate: "clamp",
  });

  const logoOpacity = scrollY.interpolate({
    inputRange: [0, HEADER_SCROLL_DISTANCE * 0.4],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });

  const compactProfileOpacity = scrollY.interpolate({
    inputRange: [HEADER_SCROLL_DISTANCE * 0.45, HEADER_SCROLL_DISTANCE * 0.85],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  const compactProfileTranslateY = scrollY.interpolate({
    inputRange: [HEADER_SCROLL_DISTANCE * 0.45, HEADER_SCROLL_DISTANCE * 0.9],
    outputRange: [10, 0],
    extrapolate: "clamp",
  });

  const headerBorderRadius = scrollY.interpolate({
    inputRange: [0, HEADER_SCROLL_DISTANCE],
    outputRange: [28, 20],
    extrapolate: "clamp",
  });

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      {/* Konten Scrollable di Bawah Collapsible Header */}
      <Animated.ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          isDesktopWeb && {
            paddingHorizontal: 36,
            paddingBottom: 56,
            alignItems: "center",
          },
        ]}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          {
            useNativeDriver: false,
            listener: (event: any) => {
              const y = event?.nativeEvent?.contentOffset?.y ?? 0;
              const nextCompact = y > HEADER_SCROLL_DISTANCE * 0.55;
              if (nextCompact !== isHeaderCompact) {
                setIsHeaderCompact(nextCompact);
              }
            },
          },
        )}
      >
        <View
          style={
            isDesktopWeb
              ? { width: "100%", maxWidth: 860 }
              : { width: "100%" }
          }
        >
        {/* Ringkasan Dampak Freshia */}
        <View style={styles.statsContainer}>
          <View style={styles.statBox}>
            <View style={styles.statIconWrap}>
              <Ionicons name="scan-outline" size={16} color="#C8201B" />
            </View>
            <Text style={styles.statNumber}>{totalScans}</Text>
            <Text style={styles.statLabel}>Total Scan</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <View style={styles.statIconWrap}>
              <Ionicons name="leaf-outline" size={16} color="#2E7D32" />
            </View>
            <Text style={styles.statNumber}>{savedFruits}</Text>
            <Text style={styles.statLabel}>Terselamatkan</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <View style={styles.statIconWrap}>
              <Ionicons name="wallet-outline" size={16} color="#B45309" />
            </View>
            <Text style={styles.statNumber}>{savedValueLabel}</Text>
            <Text style={styles.statLabel}>Estimasi Nilai</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Account Overview</Text>

        {/* Menu 1: Information Personal */}
        <TouchableOpacity
          style={styles.menuItem}
          activeOpacity={0.75}
          onPress={handleInformationPersonal}
        >
          <View style={styles.menuIconCircle}>
            <Ionicons
              name="person-circle-outline"
              size={24}
              color="#C8201B"
            />
          </View>
          <View style={styles.menuTextGroup}>
            <Text style={styles.menuText}>Information Personal</Text>
            <Text style={styles.menuSubText}>
              Ubah nama tampilan & foto profil
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#B89898" />
        </TouchableOpacity>

        {/* Menu 2: Change Password */}
        <TouchableOpacity
          style={styles.menuItem}
          activeOpacity={0.75}
          onPress={handleChangePassword}
        >
          <View style={styles.menuIconCircle}>
            <MaterialCommunityIcons
              name="shield-half-full"
              size={22}
              color="#C8201B"
            />
          </View>
          <View style={styles.menuTextGroup}>
            <Text style={styles.menuText}>Change Password</Text>
            <Text style={styles.menuSubText}>
              {isGoogleProvider
                ? "Dikelola melalui keamanan Google"
                : "Perbarui kata sandi akun"}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#B89898" />
        </TouchableOpacity>

        {/* Bagian Resep Tersimpan (Bookmark Offline & Online) */}
        <Text style={[styles.sectionTitle, { marginTop: 8 }]}>
          Resep Tersimpan ({bookmarkedRecipes.length})
        </Text>

        {bookmarkedRecipes.length === 0 ? (
          <View style={styles.emptyBookmarkBox}>
            <Ionicons
              name="bookmark-outline"
              size={20}
              color="#C8201B"
              style={{ marginTop: 1 }}
            />
            <Text style={styles.emptyBookmarkText}>
              Belum ada resep yang di-bookmark. Ketuk ikon bookmark di halaman
              detail resep agar bisa dibuka kembali kapan saja termasuk saat
              offline.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 10, marginBottom: 14 }}>
            {bookmarkedRecipes.slice(0, 6).map((item) => (
              <TouchableOpacity
                key={item.id}
                style={[styles.menuItem, { marginBottom: 0 }]}
                activeOpacity={0.8}
                onPress={() =>
                  router.push({
                    pathname: "/resep-detail",
                    params: { recipeData: JSON.stringify(item) },
                  })
                }
              >
                <View
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 12,
                    overflow: "hidden",
                    marginRight: 12,
                    backgroundColor: "#FCECEC",
                  }}
                >
                  <RecipeImage
                    title={item.title}
                    fruitName={item.fruitName}
                    style={{ width: "100%", height: "100%" }}
                  />
                </View>
                <View style={styles.menuTextGroup}>
                  <Text style={styles.menuText} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={styles.menuSubText} numberOfLines={1}>
                    {item.fruitName} • {item.prepTime} • {item.difficulty}
                  </Text>
                </View>
                <Ionicons name="bookmark" size={18} color="#C8201B" />
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Bagian Preferensi Aplikasi */}
        <Text style={[styles.sectionTitle, { marginTop: 8 }]}>
          Preferensi Aplikasi
        </Text>

        {/* Default Scan Mode */}
        <TouchableOpacity
          style={styles.menuItem}
          activeOpacity={0.75}
          onPress={toggleDefaultMode}
        >
          <View style={styles.menuIconCircle}>
            <Ionicons
              name={
                defaultMode === "Bisnis" ? "briefcase-outline" : "home-outline"
              }
              size={22}
              color="#C8201B"
            />
          </View>
          <View style={styles.menuTextGroup}>
            <Text style={styles.menuText}>Mode Scan Default</Text>
            <Text style={styles.menuSubText}>
              Saat ini: Mode {defaultMode} (ketuk untuk ganti)
            </Text>
          </View>
          <View style={styles.modePill}>
            <Text style={styles.modePillText}>{defaultMode}</Text>
          </View>
        </TouchableOpacity>

        {/* Notifikasi Pengingat Buah */}
        <View style={styles.menuItem}>
          <View style={styles.menuIconCircle}>
            <Ionicons
              name="notifications-outline"
              size={22}
              color="#C8201B"
            />
          </View>
          <View style={styles.menuTextGroup}>
            <Text style={styles.menuText}>Reminder Buah Hampir Busuk</Text>
            <Text style={styles.menuSubText}>
              Notifikasi saat matang (jika mentah), H-1 (24 jam), & 12 jam sebelum busuk
            </Text>
            {reminderEnabled && (
              <TouchableOpacity
                onPress={handleTestNotification}
                activeOpacity={0.75}
                style={{
                  marginTop: 5,
                  alignSelf: "flex-start",
                  backgroundColor: "#FFF0F0",
                  borderWidth: 1,
                  borderColor: "#F5C6C6",
                  borderRadius: 10,
                  paddingVertical: 3,
                  paddingHorizontal: 9,
                }}
              >
                <Text
                  style={{
                    fontSize: 10.5,
                    fontFamily: "Poppins_600SemiBold",
                    color: "#C8201B",
                  }}
                >
                  Tes Notifikasi HP
                </Text>
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => toggleReminder(!reminderEnabled)}
            accessibilityRole="switch"
            accessibilityState={{ checked: reminderEnabled }}
            style={[
              styles.customSwitchTrack,
              reminderEnabled
                ? styles.customSwitchTrackOn
                : styles.customSwitchTrackOff,
            ]}
          >
            {reminderEnabled ? (
              <>
                <Text style={styles.customSwitchLabelOn}>ON</Text>
                <View
                  style={[
                    styles.customSwitchThumb,
                    styles.customSwitchThumbOn,
                  ]}
                />
              </>
            ) : (
              <>
                <View
                  style={[
                    styles.customSwitchThumb,
                    styles.customSwitchThumbOff,
                  ]}
                />
                <Text style={styles.customSwitchLabelOff}>OFF</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Feedback Button */}
        <TouchableOpacity
          style={styles.menuItem}
          activeOpacity={0.75}
          onPress={handleSendFeedback}
        >
          <View style={styles.menuIconCircle}>
            <Ionicons
              name="chatbubble-ellipses-outline"
              size={22}
              color="#C8201B"
            />
          </View>
          <View style={styles.menuTextGroup}>
            <Text style={styles.menuText}>Beri Feedback</Text>
            <Text style={styles.menuSubText}>
              Bantu kami meningkatkan Freshia
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#B89898" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuItem}
          activeOpacity={0.75}
          onPress={() => router.push("/privacy-policy")}
        >
          <View style={styles.menuIconCircle}>
            <Ionicons
              name="document-text-outline"
              size={22}
              color="#C8201B"
            />
          </View>
          <View style={styles.menuTextGroup}>
            <Text style={styles.menuText}>Privasi & Ketentuan Dukungan</Text>
            <Text style={styles.menuSubText}>
              Kebijakan data dan kontak tim pengembang
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#B89898" />
        </TouchableOpacity>

        {/* Zona Keamanan & Hapus Akun */}
        <Text style={[styles.sectionTitle, { marginTop: 8 }]}>
          Keamanan & Data
        </Text>

        <TouchableOpacity
          style={[styles.menuItem, styles.dangerMenuItem]}
          activeOpacity={0.75}
          onPress={() => setDeleteModalVisible(true)}
        >
          <View style={[styles.menuIconCircle, styles.dangerIconCircle]}>
            <Ionicons name="trash-outline" size={22} color="#C8201B" />
          </View>
          <View style={styles.menuTextGroup}>
            <Text style={[styles.menuText, { color: "#C8201B" }]}>
              Hapus Akun Permanen
            </Text>
            <Text style={styles.menuSubText}>
              Hapus akun beserta seluruh riwayat scan
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#D97875" />
        </TouchableOpacity>

        <Text style={styles.versionText}>Freshia Production v1.0.0</Text>
        </View>
      </Animated.ScrollView>

      {/* Collapsible Header Merah Responsif */}
      <Animated.View
        style={[
          styles.headerSection,
          {
            height: headerHeight,
            borderBottomLeftRadius: headerBorderRadius,
            borderBottomRightRadius: headerBorderRadius,
          },
        ]}
      >
        {/* Aksen dekoratif lembut di header */}
        <View style={styles.headerDecorCircleTop} pointerEvents="none" />
        <View style={styles.headerDecorCircleBottom} pointerEvents="none" />

        {/* Top Bar: Logo (Expanded) / Compact Profile (Collapsed) + Tombol Logout */}
        <View style={styles.topBar}>
          {/* Logo saat header penuh */}
          <Animated.View
            style={[styles.logoWrap, { opacity: logoOpacity }]}
            pointerEvents="none"
          >
            <Image
              source={require("../../../assets/images/freshia-logo.png")}
              style={styles.logo}
              resizeMode="contain"
            />
          </Animated.View>

          {/* Bar Profil Compact saat di-scroll ke bawah */}
          <Animated.View
            style={[
              styles.compactProfileRow,
              {
                opacity: compactProfileOpacity,
                transform: [{ translateY: compactProfileTranslateY }],
              },
            ]}
            pointerEvents={isHeaderCompact ? "auto" : "none"}
          >
            <TouchableOpacity
              style={styles.compactProfileTouch}
              activeOpacity={0.8}
              onPress={handleInformationPersonal}
            >
              <View style={styles.compactAvatarWrapper}>
                {activeAvatarUri && !imgError ? (
                  Platform.OS === "web" ? (
                    <img
                      src={activeAvatarUri}
                      alt="Profile"
                      referrerPolicy="no-referrer"
                      onError={() => setImgError(true)}
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 20,
                        objectFit: "cover",
                      }}
                    />
                  ) : (
                    <Image
                      source={{ uri: activeAvatarUri }}
                      style={styles.compactAvatar}
                      onError={() => setImgError(true)}
                    />
                  )
                ) : (
                  <View style={styles.compactAvatarFallback}>
                    <Ionicons name="person" size={20} color="#9A1B17" />
                  </View>
                )}
              </View>
              <View style={styles.compactTextGroup}>
                <Text style={styles.compactUserName} numberOfLines={1}>
                  {displayName}
                </Text>
                <View style={styles.compactProviderRow}>
                  <Ionicons
                    name={isGoogleProvider ? "logo-google" : "mail-outline"}
                    size={11}
                    color="#FDECEC"
                  />
                  <Text style={styles.compactUserSub} numberOfLines={1}>
                    {isGoogleProvider ? "Akun Google Terhubung" : displayEmail}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          </Animated.View>

          <TouchableOpacity
            onPress={() => setLogoutModalVisible(true)}
            style={styles.logoutIconButton}
            activeOpacity={0.75}
            accessibilityLabel="Keluar Akun"
          >
            <Ionicons name="exit-outline" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Foto Profil & Identitas User (Expanded State) */}
        <Animated.View
          style={[
            styles.profileInfo,
            {
              opacity: expandedOpacity,
              transform: [
                { translateY: expandedTranslateY },
                { scale: expandedScale },
              ],
            },
          ]}
          pointerEvents={isHeaderCompact ? "none" : "auto"}
        >
          <TouchableOpacity
            style={styles.avatarContainer}
            activeOpacity={0.85}
            onPress={handleInformationPersonal}
          >
            <View style={styles.avatarWrapper}>
              {activeAvatarUri && !imgError ? (
                Platform.OS === "web" ? (
                  <img
                    src={activeAvatarUri}
                    alt="Profile"
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    style={{
                      width: 88,
                      height: 88,
                      borderRadius: 44,
                      objectFit: "cover",
                    }}
                  />
                ) : (
                  <Image
                    source={{ uri: activeAvatarUri }}
                    style={styles.avatar}
                    onError={() => setImgError(true)}
                  />
                )
              ) : (
                <View style={styles.avatarFallback}>
                  <Ionicons name="person" size={44} color="#9A1B17" />
                </View>
              )}
            </View>
            <View style={styles.editAvatarBadge}>
              <Ionicons name="camera" size={13} color="#FFFFFF" />
            </View>
          </TouchableOpacity>

          <Text style={styles.userName} numberOfLines={1}>
            {displayName}
          </Text>
          <Text style={styles.userEmail} numberOfLines={1}>
            {displayEmail}
          </Text>

          <View style={styles.providerBadge}>
            <Ionicons
              name={isGoogleProvider ? "logo-google" : "mail-outline"}
              size={12}
              color="#FFFFFF"
            />
            <Text style={styles.providerBadgeText}>
              {isGoogleProvider ? "Akun Google Terhubung" : "Akun Email"}
            </Text>
          </View>
        </Animated.View>
      </Animated.View>

      {/* Pop-up Modal Konfirmasi Keluar Akun */}
      <Modal
        visible={logoutModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!loggingOut) {
            setLogoutModalVisible(false);
          }
        }}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => {
            if (!loggingOut) setLogoutModalVisible(false);
          }}
        >
          <Pressable
            style={styles.modalCard}
            onPress={(e) => e.stopPropagation()}
          >
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setLogoutModalVisible(false)}
              disabled={loggingOut}
              activeOpacity={0.7}
            >
              <Ionicons name="close" size={20} color="#7A6A6A" />
            </TouchableOpacity>

            <View style={styles.modalIconOuter}>
              <View style={styles.modalIconInner}>
                <Ionicons name="exit-outline" size={26} color="#C8201B" />
              </View>
            </View>

            <Text style={styles.modalTitle}>Keluar Akun?</Text>
            <Text style={styles.modalSubtitle}>
              Kamu bisa masuk kembali kapan saja dengan akun yang sama.
            </Text>

            <View style={styles.modalButtonRow}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => setLogoutModalVisible(false)}
                disabled={loggingOut}
                activeOpacity={0.85}
              >
                <Text style={styles.cancelButtonText}>Batal</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.yesButton, loggingOut && { opacity: 0.7 }]}
                onPress={handleConfirmLogout}
                disabled={loggingOut}
                activeOpacity={0.85}
              >
                {loggingOut ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.yesButtonText}>Keluar</Text>
                )}
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Pop-up Modal Konfirmasi Hapus Akun Permanen */}
      <Modal
        visible={deleteModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!deletingAccount) {
            setDeleteModalVisible(false);
          }
        }}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => {
            if (!deletingAccount) setDeleteModalVisible(false);
          }}
        >
          <Pressable
            style={styles.modalCard}
            onPress={(e) => e.stopPropagation()}
          >
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setDeleteModalVisible(false)}
              disabled={deletingAccount}
              activeOpacity={0.7}
            >
              <Ionicons name="close" size={20} color="#7A6A6A" />
            </TouchableOpacity>

            <View style={styles.modalIconOuter}>
              <View style={styles.modalIconInner}>
                <Ionicons name="warning-outline" size={26} color="#C8201B" />
              </View>
            </View>

            <Text style={styles.modalTitle}>Hapus Akun Permanen?</Text>
            <Text style={styles.modalSubtitle}>
              Semua data profil dan riwayat pemindaian buah akan dihapus
              permanen dan tidak dapat dipulihkan.
            </Text>

            <View style={styles.modalButtonRow}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => setDeleteModalVisible(false)}
                disabled={deletingAccount}
                activeOpacity={0.85}
              >
                <Text style={styles.cancelButtonText}>Batal</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.yesButton, deletingAccount && { opacity: 0.7 }]}
                onPress={handleConfirmDeleteAccount}
                disabled={deletingAccount}
                activeOpacity={0.85}
              >
                {deletingAccount ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.yesButtonText}>Hapus</Text>
                )}
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
      {/* Pop-up Modal Feedback */}
      <Modal
        visible={feedbackModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!sendingFeedback) {
            setFeedbackModalVisible(false);
          }
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setFeedbackModalVisible(false)}
              disabled={sendingFeedback}
              activeOpacity={0.7}
            >
              <Ionicons name="close" size={22} color="#333333" />
            </TouchableOpacity>

            <Text style={styles.modalTitle}>Feedback Freshia</Text>
            <Text style={styles.modalSubtitle}>
              Beri rating dan tulis komentar untuk membantu kami meningkatkan
              aplikasi.
            </Text>

            {/* Star Rating */}
            <View style={styles.ratingRow}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity
                  key={star}
                  onPress={() => setFeedbackRating(star)}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={star <= feedbackRating ? "star" : "star-outline"}
                    size={30}
                    color={star <= feedbackRating ? "#FFB800" : "#CCC"}
                  />
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              style={styles.feedbackInput}
              placeholder="Tulis komentar atau saran..."
              placeholderTextColor="#999"
              multiline
              numberOfLines={4}
              value={feedbackText}
              onChangeText={setFeedbackText}
              textAlignVertical="top"
            />

            <View style={styles.modalButtonRow}>
              <TouchableOpacity
                style={[
                  styles.yesButton,
                  (sendingFeedback || !feedbackText.trim()) && { opacity: 0.7 },
                ]}
                onPress={handleSubmitFeedback}
                disabled={sendingFeedback || !feedbackText.trim()}
                activeOpacity={0.85}
              >
                {sendingFeedback ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.yesButtonText}>Kirim</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => setFeedbackModalVisible(false)}
                disabled={sendingFeedback}
                activeOpacity={0.85}
              >
                <Text style={styles.cancelButtonText}>Batal</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
    paddingTop: HEADER_MAX_HEIGHT + 18,
    paddingHorizontal: 20,
    paddingBottom: 115,
  },
  headerSection: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    backgroundColor: "#C8201B",
    paddingTop: Platform.OS === "ios" ? 50 : 34,
    paddingHorizontal: 20,
    overflow: "hidden",
    shadowColor: "#6B0F0C",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 10,
  },
  headerDecorCircleTop: {
    position: "absolute",
    top: -40,
    right: -30,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
  },
  headerDecorCircleBottom: {
    position: "absolute",
    bottom: -55,
    left: -35,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: "rgba(0, 0, 0, 0.08)",
  },
  topBar: {
    height: 46,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    position: "relative",
    zIndex: 5,
  },
  logoWrap: {
    justifyContent: "center",
  },
  logo: {
    width: 88,
    height: 36,
  },
  compactProfileRow: {
    position: "absolute",
    left: 0,
    right: 52,
    top: 0,
    bottom: 0,
    justifyContent: "center",
  },
  compactProfileTouch: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  compactAvatarWrapper: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.85)",
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
  },
  compactAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  compactAvatarFallback: {
    width: 36,
    height: 36,
    backgroundColor: "#FDECEC",
    justifyContent: "center",
    alignItems: "center",
  },
  compactTextGroup: {
    flex: 1,
    justifyContent: "center",
  },
  compactUserName: {
    fontSize: 15,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
    color: "#FFFFFF",
    lineHeight: 19,
  },
  compactProviderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 1,
  },
  compactUserSub: {
    fontSize: 11,
    fontFamily: "Poppins_400Regular",
    color: "#FDECEC",
    flexShrink: 1,
  },
  logoutIconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.16)",
    justifyContent: "center",
    alignItems: "center",
  },
  profileInfo: {
    alignItems: "center",
    marginTop: 8,
  },
  avatarContainer: {
    position: "relative",
    marginBottom: 10,
  },
  avatarWrapper: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: "#FFFFFF",
    borderWidth: 3,
    borderColor: "rgba(255, 255, 255, 0.9)",
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
  },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
  },
  avatarFallback: {
    width: 88,
    height: 88,
    backgroundColor: "#FDECEC",
    justifyContent: "center",
    alignItems: "center",
  },
  editAvatarBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#8E1612",
    borderWidth: 2,
    borderColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
  },
  userName: {
    fontSize: 20,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
    color: "#FFFFFF",
    marginBottom: 2,
    maxWidth: "90%",
    textAlign: "center",
  },
  userEmail: {
    fontSize: 12.5,
    fontFamily: "Poppins_400Regular",
    color: "#FDECEC",
    marginBottom: 8,
    maxWidth: "90%",
    textAlign: "center",
  },
  providerBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(255, 255, 255, 0.18)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.28)",
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 14,
  },
  providerBadgeText: {
    fontSize: 11,
    fontFamily: "Poppins_600SemiBold",
    fontWeight: "600",
    color: "#FFFFFF",
  },

  /* Kartu Statistik Dampak Modern */
  statsContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#F3E2E2",
    paddingVertical: 15,
    paddingHorizontal: 10,
    marginBottom: 20,
    shadowColor: "#7A1815",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  statBox: {
    flex: 1,
    alignItems: "center",
  },
  statIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: "#FFF3F3",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 6,
  },
  statNumber: {
    fontSize: 16,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
    color: "#1C1C1E",
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 11,
    fontFamily: "Poppins_500Medium",
    fontWeight: "500",
    color: "#7A6A6A",
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: "#F0E0E0",
  },

  sectionTitle: {
    fontSize: 14.5,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
    color: "#8E1612",
    marginBottom: 10,
    marginLeft: 2,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#F2E5E5",
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 11,
    shadowColor: "#4A1210",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  dangerMenuItem: {
    borderColor: "#F5CACA",
    backgroundColor: "#FFF7F7",
  },
  menuIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: "#FFF0F0",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  dangerIconCircle: {
    backgroundColor: "#FCE0E0",
  },
  menuTextGroup: {
    flex: 1,
    paddingRight: 8,
  },
  menuText: {
    fontSize: 14,
    fontFamily: "Poppins_600SemiBold",
    fontWeight: "600",
    color: "#1C1C1E",
  },
  menuSubText: {
    fontSize: 11.5,
    fontFamily: "Poppins_400Regular",
    color: "#7A6A6A",
    marginTop: 1,
  },
  emptyBookmarkBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: "#FFF5F5",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#F2D5D5",
    padding: 14,
    marginBottom: 14,
  },
  emptyBookmarkText: {
    flex: 1,
    fontSize: 12,
    color: "#7A6A6A",
    lineHeight: 18,
    fontFamily: "Poppins_400Regular",
  },
  customSwitchTrack: {
    width: 60,
    height: 30,
    borderRadius: 15,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 4,
    justifyContent: "space-between",
  },
  customSwitchTrackOn: {
    backgroundColor: "#C8201B",
  },
  customSwitchTrackOff: {
    backgroundColor: "#D8D0D0",
  },
  customSwitchThumb: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  customSwitchThumbOn: {
    marginLeft: "auto",
  },
  customSwitchThumbOff: {
    marginRight: "auto",
  },
  customSwitchLabelOn: {
    fontSize: 10,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
    color: "#FFFFFF",
    marginLeft: 5,
  },
  customSwitchLabelOff: {
    fontSize: 10,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
    color: "#6E6565",
    marginRight: 4,
  },
  modePill: {
    backgroundColor: "#FCE8E8",
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 14,
  },
  modePillText: {
    fontSize: 12,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
    color: "#9A1B17",
  },
  ratingRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
    marginBottom: 16,
  },
  feedbackInput: {
    width: "100%",
    minHeight: 80,
    borderWidth: 1,
    borderColor: "#E0D6D6",
    borderRadius: 14,
    padding: 12,
    fontSize: 14,
    fontFamily: "Poppins_400Regular",
    color: "#333",
    marginBottom: 20,
    backgroundColor: "#FAFAFA",
  },
  versionText: {
    textAlign: "center",
    fontSize: 11.5,
    fontFamily: "Poppins_400Regular",
    color: "#A89898",
    marginTop: 8,
  },

  /* Modal Logout & Delete Styles */
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(24, 10, 10, 0.55)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 22,
  },
  modalCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#FFFFFF",
    borderRadius: 28,
    paddingTop: 28,
    paddingBottom: 22,
    paddingHorizontal: 22,
    alignItems: "center",
    position: "relative",
    borderWidth: 1,
    borderColor: "#F5E6E6",
    shadowColor: "#1A0505",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.22,
    shadowRadius: 24,
    elevation: 14,
  },
  closeButton: {
    position: "absolute",
    top: 14,
    right: 14,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#F8F3F3",
    justifyContent: "center",
    alignItems: "center",
  },
  modalIconOuter: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: "#FFF0F0",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14,
  },
  modalIconInner: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "#FCE0E0",
    justifyContent: "center",
    alignItems: "center",
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
    color: "#1C1C1E",
    marginBottom: 6,
    textAlign: "center",
  },
  modalSubtitle: {
    fontSize: 12.5,
    fontFamily: "Poppins_400Regular",
    color: "#6A5D5D",
    textAlign: "center",
    lineHeight: 19,
    marginBottom: 20,
  },
  modalButtonRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 10,
    width: "100%",
  },
  yesButton: {
    flex: 1.1,
    height: 44,
    backgroundColor: "#C8201B",
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#C8201B",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 8,
    elevation: 4,
  },
  yesButtonText: {
    color: "#FFFFFF",
    fontSize: 13.5,
    fontFamily: "Poppins_600SemiBold",
    fontWeight: "600",
  },
  cancelButton: {
    flex: 1,
    height: 44,
    backgroundColor: "#F6F2F2",
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  cancelButtonText: {
    color: "#5A4D4D",
    fontSize: 13.5,
    fontFamily: "Poppins_600SemiBold",
    fontWeight: "600",
  },
});
