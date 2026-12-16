import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { onAuthStateChanged, User } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { auth, db } from "../../firebaseConfig";
import { resolveUserAvatar } from "../../utils/avatarSync";
import { evaluateFruitLifecycle } from "../../utils/fruitLifecycle";
import {
  cancelAllFruitNotifications,
  cancelFruitNotifications,
} from "../../utils/fruitNotifications";

const computeEffectiveFreshness = (
  rawPct: number,
  fruitName: string,
  analysis: any,
  scanTimestampMs?: number,
): number => {
  const pct = Math.min(100, Math.max(0, Number(rawPct ?? 0)));
  const lower = fruitName.toLowerCase();
  const isOffline =
    Boolean(analysis?.isOfflinePending) || lower.includes("(offline)");
  const isNotFruit = pct === 0 && (lower === "buah" || lower === "unknown");
  if (isOffline || isNotFruit || !scanTimestampMs) return pct;

  const lc = evaluateFruitLifecycle({
    fruitName,
    freshnessPercentage: pct,
    rawShelfLife: String(analysis?.shelfLife || "3 hari"),
    ripenessStage: analysis?.ripenessStage,
    daysToRipe: analysis?.daysToRipe,
    daysToSpoil: analysis?.daysToSpoil,
    scanTimestampMs,
  });
  if (lc.isExpired) return 0;
  if (lc.stage === "overripe") return Math.min(pct, 38);
  return pct;
};

export interface ScanHistoryItem {
  id: string;
  firestoreId?: string;
  fruitName: string; // Contoh: "Pisang" -> tampil sebagai "Scanned Pisang"
  dateTime: string; // Contoh: "23 September 2026 • 13.00 WIB"
  mode: "Mode Bisnis" | "Mode Pribadi";
  freshnessPercent: number; // Contoh: 90 atau 15
  status: "diproses" | "butuh_perhatian";
  scanTimestampMs?: number;
  imageUri?: string;
  analysis?: {
    freshnessPercentage: number;
    salvageValue: string;
    shelfLife: string;
    recipe: string;
  };
}

type FilterTab = "terbaru" | "diproses" | "butuh_perhatian";

export default function HistoryScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktopWeb = Platform.OS === "web" && width >= 900;
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [customPhoto, setCustomPhoto] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);

  const [historyList, setHistoryList] = useState<ScanHistoryItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<FilterTab>("terbaru");
  const [confirmModal, setConfirmModal] = useState<{
    mode: "single" | "all";
    item?: ScanHistoryItem;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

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

  // Memuat riwayat dari AsyncStorage (Offline-First) lalu menyinkronkan dengan Firestore
  const loadHistoryData = useCallback(async () => {
    resolveUserAvatar(auth.currentUser)
      .then((av) => {
        setCustomPhoto(av);
        setImgError(false);
      })
      .catch(() => {});
    const currentUid = auth.currentUser?.uid;

    // 1. Baca dari cache lokal AsyncStorage dulu agar tampil instan
    let localItems: ScanHistoryItem[] = [];
    try {
      const stored = await AsyncStorage.getItem("@freshia_history");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          localItems = parsed
            .filter(
              (entry: any) =>
                !currentUid || !entry.userId || entry.userId === currentUid,
            )
            .map((entry: any) => {
              const rawPct = Number(
                entry.result?.analysis?.freshnessPercentage ?? 0,
              );
              const fruitName = String(entry.result?.label || "Buah");
              const tsMs = Number(entry.id) || undefined;
              const pct = computeEffectiveFreshness(
                rawPct,
                fruitName,
                entry.result?.analysis,
                tsMs,
              );
              const rawMode = String(entry.mode || "Pribadi");
              return {
                id: String(entry.id),
                firestoreId: entry.firestoreId,
                fruitName,
                dateTime: String(entry.date || "-"),
                mode:
                  rawMode === "Bisnis" || rawMode === "Mode Bisnis"
                    ? "Mode Bisnis"
                    : "Mode Pribadi",
                freshnessPercent: pct,
                status: pct >= 50 ? "diproses" : "butuh_perhatian",
                scanTimestampMs: tsMs,
                imageUri: entry.image,
                analysis: entry.result?.analysis,
              };
            });
          setHistoryList(localItems);
        }
      }
    } catch (e) {
      console.warn("Gagal membaca riwayat lokal:", e);
    }

    // 2. Sinkronisasi dengan Cloud Firestore (collection: scan_history) tanpa composite index
    try {
      const historyRef = collection(db, "scan_history");
      const q = currentUid
        ? query(historyRef, where("user_id", "==", currentUid))
        : query(historyRef);

      const snapshot = await getDocs(q);
      if (!snapshot.empty) {
        const sortedDocs = [...snapshot.docs].sort((a, b) => {
          const tsA = a.data().timestamp?.toMillis
            ? a.data().timestamp.toMillis()
            : a.data().timestamp
              ? new Date(a.data().timestamp).getTime()
              : 0;
          const tsB = b.data().timestamp?.toMillis
            ? b.data().timestamp.toMillis()
            : b.data().timestamp
              ? new Date(b.data().timestamp).getTime()
              : 0;
          return tsB - tsA;
        });

        const cloudItems: ScanHistoryItem[] = sortedDocs.map((docSnap) => {
          const data = docSnap.data();
          const rawPct = Number(data.analysis?.freshnessPercentage ?? 0);
          const fruitName = String(data.label || "Buah");
          const tsMs = data.timestamp?.toDate
            ? data.timestamp.toDate().getTime()
            : data.timestamp
              ? new Date(data.timestamp).getTime()
              : undefined;
          const pct = computeEffectiveFreshness(
            rawPct,
            fruitName,
            data.analysis,
            tsMs,
          );
          const rawMode = String(data.mode || "Pribadi");

          let formattedDate = "-";
          if (data.timestamp?.toDate) {
            formattedDate = data.timestamp.toDate().toLocaleString("id-ID", {
              day: "2-digit",
              month: "long",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            });
          } else if (data.timestamp) {
            formattedDate = new Date(data.timestamp).toLocaleString("id-ID", {
              day: "2-digit",
              month: "long",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            });
          }

          return {
            id: docSnap.id,
            firestoreId: docSnap.id,
            fruitName,
            dateTime: formattedDate,
            mode:
              rawMode === "Bisnis" || rawMode === "Mode Bisnis"
                ? "Mode Bisnis"
                : "Mode Pribadi",
            freshnessPercent: pct,
            status: pct >= 50 ? "diproses" : "butuh_perhatian",
            scanTimestampMs: tsMs,
            imageUri: data.imageUrl,
            analysis: data.analysis,
          };
        });

        // Gabungkan data cloud dengan lokal yang mungkin belum ter-upload
        const cloudIds = new Set(cloudItems.map((c) => c.firestoreId));
        const unsyncedLocals = localItems.filter(
          (l) => !l.firestoreId || !cloudIds.has(l.firestoreId),
        );
        setHistoryList([...unsyncedLocals, ...cloudItems]);
      }
    } catch (cloudErr) {
      // Jika offline, tetap gunakan data lokal
      console.warn("Sinkronisasi Firestore dilewati:", cloudErr);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadHistoryData();
    }, [loadHistoryData]),
  );

  // Hapus satu item riwayat dari state, AsyncStorage, dan Firestore
  const performDeleteSingle = async (item: ScanHistoryItem) => {
    setHistoryList((prev) => prev.filter((entry) => entry.id !== item.id));

    try {
      const stored = await AsyncStorage.getItem("@freshia_history");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          const updated = parsed.filter(
            (entry: any) =>
              String(entry.id) !== item.id &&
              String(entry.firestoreId || "") !== (item.firestoreId || item.id),
          );
          await AsyncStorage.setItem(
            "@freshia_history",
            JSON.stringify(updated),
          );
        }
      }
    } catch (e) {
      console.warn("Gagal menghapus item lokal:", e);
    }

    const docIdToDelete = item.firestoreId || item.id;
    cancelFruitNotifications(item.id).catch(() => {});
    if (docIdToDelete) {
      try {
        await deleteDoc(doc(db, "scan_history", docIdToDelete));
      } catch (err) {
        console.warn("Penghapusan dokumen Firestore dilewati:", err);
      }
    }
  };

  const handleDeleteItem = (item: ScanHistoryItem) => {
    setConfirmModal({ mode: "single", item });
  };

  // Hapus seluruh riwayat milik pengguna saat ini
  const performClearAll = async () => {
    const currentUid = auth.currentUser?.uid;
    const itemsToDelete = [...historyList];
    setHistoryList([]);
    cancelAllFruitNotifications().catch(() => {});

    try {
      const stored = await AsyncStorage.getItem("@freshia_history");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          const remaining = currentUid
            ? parsed.filter(
                (entry: any) => entry.userId && entry.userId !== currentUid,
              )
            : [];
          await AsyncStorage.setItem(
            "@freshia_history",
            JSON.stringify(remaining),
          );
        }
      }
    } catch (e) {
      console.warn("Gagal mengosongkan riwayat lokal:", e);
    }

    try {
      const idsToDelete = new Set<string>(
        itemsToDelete
          .map((item) => item.firestoreId || item.id)
          .filter(Boolean) as string[],
      );
      if (currentUid) {
        const snap = await getDocs(
          query(
            collection(db, "scan_history"),
            where("user_id", "==", currentUid),
          ),
        );
        snap.docs.forEach((d) => idsToDelete.add(d.id));
      }
      const deletePromises = Array.from(idsToDelete).map((docId) =>
        deleteDoc(doc(db, "scan_history", docId)),
      );
      await Promise.allSettled(deletePromises);
    } catch (err) {
      console.warn("Penghapusan massal Firestore dilewati:", err);
    }
  };

  const handleClearAll = () => {
    if (historyList.length === 0) return;
    setConfirmModal({ mode: "all" });
  };

  const handleConfirmDeleteAction = async () => {
    if (!confirmModal || isDeleting) return;
    setIsDeleting(true);
    try {
      if (confirmModal.mode === "single" && confirmModal.item) {
        await performDeleteSingle(confirmModal.item);
      } else if (confirmModal.mode === "all") {
        await performClearAll();
      }
      setConfirmModal(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const displayName =
    user?.displayName || (user?.email ? user.email.split("@")[0] : "Freshian");
  const activeAvatarUri = customPhoto || user?.photoURL || null;

  const filteredHistory = useMemo(() => {
    return historyList.filter((item) => {
      const keyword = searchQuery.trim().toLowerCase();
      const matchesSearch =
        keyword === "" ||
        item.fruitName.toLowerCase().includes(keyword) ||
        `scanned ${item.fruitName}`.toLowerCase().includes(keyword) ||
        item.mode.toLowerCase().includes(keyword) ||
        item.dateTime.toLowerCase().includes(keyword);

      if (!matchesSearch) return false;

      if (activeFilter === "diproses") {
        return item.status === "diproses" || item.freshnessPercent >= 50;
      }
      if (activeFilter === "butuh_perhatian") {
        return item.status === "butuh_perhatian" || item.freshnessPercent < 50;
      }
      return true;
    });
  }, [historyList, searchQuery, activeFilter]);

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
        keyboardShouldPersistTaps="handled"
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
                ? { width: "100%", maxWidth: 1020, alignSelf: "center" }
                : undefined
            }
          >
            {/* Maskot Buah Freshia bertengger di kanan batas merah-putih (pointerEvents="none" agar tidak menghalangi tombol Hapus Semua) */}
            <Image
              source={require("../../../assets/images/buah freshia.png")}
              style={styles.buahFreshiaMascot}
              resizeMode="contain"
              pointerEvents="none"
            />

          <View style={styles.sectionHeaderRow}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={styles.sectionTitle}>Daftar Hasil Scan</Text>
              <Text style={styles.sectionSubtitle}>
                Riwayat buah yang pernah kamu scan
              </Text>
            </View>

            {historyList.length > 0 && (
              <TouchableOpacity
                style={styles.clearAllButton}
                activeOpacity={0.75}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                onPress={handleClearAll}
              >
                <Ionicons name="trash-outline" size={14} color="#C8201B" />
                <Text style={styles.clearAllText}>Hapus Semua</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Search Bar: Cari Riwayat */}
          <View style={styles.searchBox}>
            <Ionicons
              name="search-outline"
              size={20}
              color="#9E9E9E"
              style={styles.searchIcon}
            />
            <TextInput
              style={styles.searchInput}
              placeholder="Cari Riwayat"
              placeholderTextColor="#9E9E9E"
              value={searchQuery}
              onChangeText={setSearchQuery}
              returnKeyType="search"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity
                onPress={() => setSearchQuery("")}
                activeOpacity={0.7}
              >
                <Ionicons name="close-circle" size={18} color="#9E9E9E" />
              </TouchableOpacity>
            )}
          </View>

          {/* Filter Pills: Terbaru | Diproses | Butuh Perhatian */}
          <View style={styles.filterRow}>
            <TouchableOpacity
              style={[
                styles.filterPill,
                activeFilter === "terbaru" && styles.filterPillActive,
              ]}
              activeOpacity={0.8}
              onPress={() => setActiveFilter("terbaru")}
            >
              <Text
                style={[
                  styles.filterPillText,
                  activeFilter === "terbaru" && styles.filterPillTextActive,
                ]}
              >
                Terbaru
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.filterPill,
                activeFilter === "diproses" && styles.filterPillActive,
              ]}
              activeOpacity={0.8}
              onPress={() => setActiveFilter("diproses")}
            >
              <Text
                style={[
                  styles.filterPillText,
                  activeFilter === "diproses" && styles.filterPillTextActive,
                ]}
              >
                Diproses
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.filterPill,
                activeFilter === "butuh_perhatian" && styles.filterPillActive,
              ]}
              activeOpacity={0.8}
              onPress={() => setActiveFilter("butuh_perhatian")}
            >
              <Text
                style={[
                  styles.filterPillText,
                  activeFilter === "butuh_perhatian" &&
                    styles.filterPillTextActive,
                ]}
              >
                Butuh Perhatian
              </Text>
            </TouchableOpacity>
          </View>

          {/* Daftar Riwayat atau Empty State */}
          {filteredHistory.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <MaterialCommunityIcons
                  name="file-document-outline"
                  size={34}
                  color="#9A1B17"
                />
              </View>
              <Text style={styles.emptyTitle}>
                {historyList.length === 0
                  ? "Belum Ada Riwayat Scan"
                  : "Riwayat Tidak Ditemukan"}
              </Text>
              <Text style={styles.emptySubtitle}>
                {historyList.length === 0
                  ? "Hasil pemindaian buahmu akan otomatis tersimpan dan muncul di halaman ini."
                  : "Coba ubah kata kunci pencarian atau pilih kategori filter lainnya."}
              </Text>
              {historyList.length === 0 && (
                <TouchableOpacity
                  style={styles.scanNowButton}
                  activeOpacity={0.85}
                  onPress={() => router.push("/(tabs)/scanner")}
                >
                  <Text style={styles.scanNowButtonText}>Mulai Scan Buah</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <View
              style={
                isDesktopWeb
                  ? {
                      flexDirection: "row",
                      flexWrap: "wrap",
                      gap: 14,
                    }
                  : undefined
              }
            >
              {filteredHistory.map((item) => {
                const isFresh = item.freshnessPercent >= 50;
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[
                      styles.historyCard,
                      isDesktopWeb && { width: "48.8%", marginBottom: 0 },
                    ]}
                    activeOpacity={0.85}
                  onPress={() =>
                    router.push({
                      pathname: "/result",
                      params: {
                        id: item.id,
                        detection: item.fruitName,
                        mode:
                          item.mode === "Mode Bisnis" ? "Bisnis" : "Pribadi",
                        imageUri: item.imageUri || "",
                        scanTimestamp: item.scanTimestampMs ? String(item.scanTimestampMs) : "",
                        analysis: item.analysis
                          ? JSON.stringify(item.analysis)
                          : "",
                      },
                    })
                  }
                >
                  {/* Foto Hasil Scan */}
                  <View style={styles.thumbnailWrapper}>
                    {item.imageUri ? (
                      <Image
                        source={{ uri: item.imageUri }}
                        style={styles.thumbnailImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={styles.thumbnailFallback}>
                        <MaterialCommunityIcons
                          name="food-apple"
                          size={30}
                          color="#9A1B17"
                        />
                      </View>
                    )}
                  </View>

                  {/* Detail Tengah & Badge Persentase + Tombol Hapus Kanan */}
                  <View style={styles.cardContent}>
                    <View style={styles.cardTopRow}>
                      <Text style={styles.scannedTitle} numberOfLines={1}>
                        Scanned {item.fruitName}
                      </Text>

                      <View
                        style={[
                          styles.freshBadge,
                          isFresh
                            ? styles.freshBadgeGood
                            : styles.freshBadgeWarn,
                        ]}
                      >
                        <Text
                          style={[
                            styles.freshBadgeText,
                            isFresh
                              ? styles.freshBadgeTextGood
                              : styles.freshBadgeTextWarn,
                          ]}
                        >
                          Fresh {item.freshnessPercent}%
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.dateTimeText}>{item.dateTime}</Text>

                    <View style={styles.cardBottomRow}>
                      <Text style={styles.modeText}>{item.mode}</Text>

                      <TouchableOpacity
                        style={styles.deleteItemButton}
                        activeOpacity={0.7}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        onPress={(e) => {
                          e.stopPropagation?.();
                          handleDeleteItem(item);
                        }}
                      >
                        <Ionicons
                          name="trash-outline"
                          size={16}
                          color="#C8201B"
                        />
                      </TouchableOpacity>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
            </View>
          )}
          </View>
        </View>
      </ScrollView>

      {/* Modal Konfirmasi Hapus Modern */}
      <Modal
        visible={confirmModal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!isDeleting) setConfirmModal(null);
        }}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => {
            if (!isDeleting) setConfirmModal(null);
          }}
        >
          <Pressable
            style={styles.modalCard}
            onPress={(e) => e.stopPropagation()}
          >
            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => {
                if (!isDeleting) setConfirmModal(null);
              }}
              disabled={isDeleting}
              activeOpacity={0.7}
            >
              <Ionicons name="close" size={20} color="#7A6A6A" />
            </TouchableOpacity>

            <View style={styles.modalIconOuter}>
              <View style={styles.modalIconInner}>
                <Ionicons
                  name={
                    confirmModal?.mode === "all"
                      ? "warning-outline"
                      : "trash-outline"
                  }
                  size={28}
                  color="#C8201B"
                />
              </View>
            </View>

            <Text style={styles.modalTitle}>
              {confirmModal?.mode === "all"
                ? "Hapus Semua Riwayat?"
                : "Hapus Riwayat Scan?"}
            </Text>

            <Text style={styles.modalSubtitle}>
              {confirmModal?.mode === "all"
                ? `Sebanyak ${historyList.length} riwayat pemindaian buah akan dihapus permanen dan tidak dapat dikembalikan.`
                : "Data pemindaian buah ini akan dihapus secara permanen dari riwayat kamu."}
            </Text>

            {confirmModal?.mode === "single" && confirmModal.item && (
              <View style={styles.modalPreviewBox}>
                {confirmModal.item.imageUri ? (
                  <Image
                    source={{ uri: confirmModal.item.imageUri }}
                    style={styles.modalPreviewImage}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={styles.modalPreviewFallback}>
                    <MaterialCommunityIcons
                      name="food-apple"
                      size={22}
                      color="#9A1B17"
                    />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalPreviewTitle} numberOfLines={1}>
                    Scanned {confirmModal.item.fruitName}
                  </Text>
                  <Text style={styles.modalPreviewMeta} numberOfLines={1}>
                    {confirmModal.item.dateTime} • {confirmModal.item.mode}
                  </Text>
                </View>
              </View>
            )}

            <View style={styles.modalActionsRow}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                activeOpacity={0.8}
                disabled={isDeleting}
                onPress={() => setConfirmModal(null)}
              >
                <Text style={styles.modalCancelText}>Batal</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.modalDeleteBtn,
                  isDeleting && { opacity: 0.7 },
                ]}
                activeOpacity={0.85}
                disabled={isDeleting}
                onPress={handleConfirmDeleteAction}
              >
                {isDeleting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons
                      name="trash-outline"
                      size={16}
                      color="#FFFFFF"
                    />
                    <Text style={styles.modalDeleteText}>
                      {confirmModal?.mode === "all" ? "Hapus Semua" : "Hapus"}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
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
    zIndex: 5,
    ...(Platform.OS === "web" ? ({ pointerEvents: "none" } as any) : {}),
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
    zIndex: 20,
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
  },
  clearAllButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#FFF0F0",
    borderWidth: 1,
    borderColor: "#F5C6C6",
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 16,
    zIndex: 25,
    elevation: 2,
  },
  clearAllText: {
    fontSize: 11.5,
    fontFamily: "Poppins_600SemiBold",
    fontWeight: "600",
    color: "#C8201B",
  },

  /* Search Bar */
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#9A1B17",
    borderRadius: 24,
    paddingHorizontal: 16,
    height: 44,
    marginBottom: 12,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    fontFamily: "Poppins_400Regular",
    color: "#1C1C1E",
    ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : {}),
  },

  /* Filter Pills */
  filterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 16,
    flexWrap: "wrap",
  },
  filterPill: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2DADA",
    borderRadius: 18,
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  filterPillActive: {
    backgroundColor: "#FCE8E8",
    borderColor: "#9A1B17",
  },
  filterPillText: {
    fontSize: 12,
    fontFamily: "Poppins_500Medium",
    fontWeight: "500",
    color: "#8E8E93",
  },
  filterPillTextActive: {
    color: "#9A1B17",
    fontFamily: "Poppins_600SemiBold",
    fontWeight: "600",
  },

  /* Empty State */
  emptyCard: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#F0E2E2",
    borderRadius: 18,
    paddingVertical: 36,
    paddingHorizontal: 22,
    alignItems: "center",
    marginTop: 4,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#FCE8E8",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 16,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
    color: "#9A1B17",
    marginBottom: 6,
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 12.5,
    fontFamily: "Poppins_400Regular",
    color: "#666666",
    textAlign: "center",
    lineHeight: 18,
    marginBottom: 20,
  },
  scanNowButton: {
    backgroundColor: "#C8201B",
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 20,
  },
  scanNowButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontFamily: "Poppins_600SemiBold",
    fontWeight: "600",
  },

  /* Kartu Item Riwayat Scan */
  historyCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8E2E2",
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  thumbnailWrapper: {
    width: 68,
    height: 68,
    borderRadius: 6,
    overflow: "hidden",
    backgroundColor: "#FDECEC",
    marginRight: 12,
  },
  thumbnailImage: {
    width: 68,
    height: 68,
  },
  thumbnailFallback: {
    width: 68,
    height: 68,
    justifyContent: "center",
    alignItems: "center",
  },
  cardContent: {
    flex: 1,
    justifyContent: "center",
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
    marginBottom: 5,
  },
  scannedTitle: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
    color: "#1C1C1E",
  },
  freshBadge: {
    paddingVertical: 3,
    paddingHorizontal: 11,
    borderRadius: 12,
  },
  freshBadgeGood: {
    backgroundColor: "#D8F5DC",
  },
  freshBadgeWarn: {
    backgroundColor: "#FCE0E0",
  },
  freshBadgeText: {
    fontSize: 11,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
  },
  freshBadgeTextGood: {
    color: "#32A852",
  },
  freshBadgeTextWarn: {
    color: "#E03A3E",
  },
  dateTimeText: {
    fontSize: 11.5,
    fontFamily: "Poppins_400Regular",
    color: "#333333",
    marginBottom: 5,
  },
  cardBottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  modeText: {
    fontSize: 12,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
    color: "#1C1C1E",
  },
  deleteItemButton: {
    padding: 6,
    borderRadius: 10,
    backgroundColor: "#FFF2F2",
    borderWidth: 1,
    borderColor: "#F9DADA",
  },

  /* Modern Delete Confirmation Modal */
  modalBackdrop: {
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
    borderWidth: 1,
    borderColor: "#F5E6E6",
    shadowColor: "#1A0505",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.22,
    shadowRadius: 24,
    elevation: 14,
  },
  modalCloseBtn: {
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
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: "#FFF0F0",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14,
  },
  modalIconInner: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#FCE0E0",
    justifyContent: "center",
    alignItems: "center",
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
    color: "#1C1C1E",
    textAlign: "center",
    marginBottom: 6,
  },
  modalSubtitle: {
    fontSize: 12.5,
    fontFamily: "Poppins_400Regular",
    color: "#6A5D5D",
    textAlign: "center",
    lineHeight: 19,
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  modalPreviewBox: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#FFF8F8",
    borderWidth: 1,
    borderColor: "#F2DFDF",
    borderRadius: 14,
    padding: 10,
    marginBottom: 18,
  },
  modalPreviewImage: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: "#FCECEC",
  },
  modalPreviewFallback: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: "#FCECEC",
    justifyContent: "center",
    alignItems: "center",
  },
  modalPreviewTitle: {
    fontSize: 13,
    fontFamily: "Poppins_600SemiBold",
    fontWeight: "600",
    color: "#1C1C1E",
  },
  modalPreviewMeta: {
    fontSize: 11,
    fontFamily: "Poppins_400Regular",
    color: "#7A6A6A",
    marginTop: 1,
  },
  modalActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    width: "100%",
    marginTop: 4,
  },
  modalCancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#F6F2F2",
    justifyContent: "center",
    alignItems: "center",
  },
  modalCancelText: {
    fontSize: 13.5,
    fontFamily: "Poppins_600SemiBold",
    fontWeight: "600",
    color: "#5A4D4D",
  },
  modalDeleteBtn: {
    flex: 1.15,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#C8201B",
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    shadowColor: "#C8201B",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 8,
    elevation: 4,
  },
  modalDeleteText: {
    fontSize: 13.5,
    fontFamily: "Poppins_600SemiBold",
    fontWeight: "600",
    color: "#FFFFFF",
  },
});
