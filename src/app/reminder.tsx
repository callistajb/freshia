import { safeGoBack } from "../utils/navigation";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { collection, doc, getDocs, orderBy, query, serverTimestamp, setDoc, where } from "firebase/firestore";
import { useCallback, useState } from "react";
import {
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { BottomNavBar } from "../components/BottomNavBar";
import { LiveCountdownBadge } from "../components/LiveCountdownBadge";
import { auth, db } from "../firebaseConfig";
import { evaluateFruitLifecycle } from "../utils/fruitLifecycle";

export interface FruitReminder {
  id: string;
  name: string;
  daysLeft: string;
  remainingDaysNum: number;
  scanTimestampMs?: number;
  targetTimestampMs?: number;
  stage?: "unripe" | "ripe" | "overripe" | "spoiled";
  stageColor?: string;
  isExpired?: boolean;
  storageTip: string;
  imageUri?: string;
  mode?: string;
  analysis?: any;
}

// Menghitung fase & sisa hari secara dinamis dari tanggal scan (Mentah -> Matang -> Busuk/Eco-Action)
const calculateDynamicShelfLife = (
  rawShelfLife: string,
  scanDateMs: number,
  fruitName = "Buah",
  analysis?: any,
): {
  label: string;
  remainingDays: number;
  targetTimestampMs: number;
  stage: "unripe" | "ripe" | "overripe" | "spoiled";
  stageColor: string;
  isExpired: boolean;
  stageTip?: string;
} => {
  const lc = evaluateFruitLifecycle({
    fruitName,
    freshnessPercentage: Number(analysis?.freshnessPercentage ?? 70),
    rawShelfLife,
    ripenessStage: analysis?.ripenessStage,
    daysToRipe: analysis?.daysToRipe,
    daysToSpoil: analysis?.daysToSpoil,
    scanTimestampMs: scanDateMs,
  });

  if (lc.isExpired) {
    return {
      label: lc.countdownText,
      remainingDays: 0,
      targetTimestampMs: 0,
      stage: lc.stage,
      stageColor: lc.stageColor,
      isExpired: true,
      stageTip: "Jangan dikonsumsi — olah jadi Eco-Enzyme (3:1:10) atau Pupuk Kompos!",
    };
  }
  if (lc.stage === "unripe") {
    return {
      label: lc.countdownText,
      remainingDays: lc.daysToRipeRemaining,
      targetTimestampMs: lc.targetTimestampMs,
      stage: lc.stage,
      stageColor: lc.stageColor,
      isExpired: false,
      stageTip: "Simpan di suhu ruang dalam kantong kertas agar matang merata",
    };
  }
  return {
    label: lc.countdownText,
    remainingDays: lc.daysToSpoilRemaining,
    targetTimestampMs: lc.targetTimestampMs,
    stage: lc.stage,
    stageColor: lc.stageColor,
    isExpired: false,
  };
};

// Tips penyimpanan otomatis sesuai jenis buah
const getStorageTipByFruit = (fruitName: string): string => {
  const lower = fruitName.toLowerCase();
  if (lower.includes("pisang") || lower.includes("banana")) {
    return "Jangan simpan di kulkas. Simpan di suhu ruangan";
  }
  if (lower.includes("melon") || lower.includes("semangka")) {
    return "Jangan simpan di kulkas utuh. Simpan di suhu ruangan";
  }
  if (lower.includes("blueberry") || lower.includes("anggur")) {
    return "Simpan di kulkas dalam wadah tertutup";
  }
  return "Simpan di kulkas agar lebih awet";
};

export default function ReminderScreen() {
  const router = useRouter();
  const [reminders, setReminders] = useState<FruitReminder[]>([]);
  const [isReminderEnabled, setIsReminderEnabled] = useState<boolean>(true);
  const [brokenImageIds, setBrokenImageIds] = useState<Record<string, boolean>>(
    {},
  );

  const loadReminders = useCallback(async () => {
    // 0. Cek preferensi Reminder Buah Hampir Busuk dari halaman Profile (@freshia_reminder_enabled)
    let enabled = true;
    try {
      const savedReminder = await AsyncStorage.getItem(
        "@freshia_reminder_enabled",
      );
      if (savedReminder !== null) {
        enabled = savedReminder === "true";
      }
    } catch (prefErr) {
      console.warn("Gagal membaca preferensi reminder:", prefErr);
    }

    setIsReminderEnabled(enabled);
    if (!enabled) {
      setReminders([]);
      return;
    }

    const currentUid = auth.currentUser?.uid;
    let items: FruitReminder[] = [];
    const cloudImageById: Record<string, string> = {};

    // 1. Ambil peta gambar permanen (Base64 / URL) dari Cloud Firestore
    try {
      const historyRef = collection(db, "scan_history");
      const q = currentUid
        ? query(
            historyRef,
            where("user_id", "==", currentUid),
            orderBy("timestamp", "desc"),
          )
        : query(historyRef, orderBy("timestamp", "desc"));

      const snapshot = await getDocs(q);
      snapshot.docs.forEach((docSnap) => {
        const data = docSnap.data();
        if (data.imageUrl) {
          cloudImageById[docSnap.id] = String(data.imageUrl);
        }
      });

      // Simpan daftar dari Firestore sebagai sumber utama jika lokal kosong
      const cloudItems = snapshot.docs
        .map((docSnap) => {
          const data = docSnap.data();
          const pct = Number(data.analysis?.freshnessPercentage ?? 0);
          const fruitName = String(data.label || "Buah");
          const isOfflineItem =
            Boolean(data.analysis?.isOfflinePending) ||
            fruitName.toLowerCase().includes("(offline)");
          const isNotFruit =
            pct === 0 &&
            (fruitName.toLowerCase() === "buah" ||
              fruitName.toLowerCase() === "unknown");
          if (isNotFruit || isOfflineItem) return null;

          const scanMs = data.timestamp?.toDate
            ? data.timestamp.toDate().getTime()
            : Date.now();
          const rawShelf = String(data.analysis?.shelfLife || "3 hari");
          const { label, remainingDays, targetTimestampMs, stage, stageColor, isExpired, stageTip } =
            calculateDynamicShelfLife(rawShelf, scanMs, fruitName, data.analysis);

          return {
            id: docSnap.id,
            name: fruitName,
            daysLeft: label,
            remainingDaysNum: remainingDays,
            scanTimestampMs: scanMs,
            targetTimestampMs,
            stage,
            stageColor,
            isExpired,
            storageTip: stageTip || getStorageTipByFruit(fruitName),
            imageUri: data.imageUrl || undefined,
            mode: data.mode,
            analysis: data.analysis,
          };
        })
        .filter(Boolean) as FruitReminder[];

      items = cloudItems;
    } catch (cloudErr) {
      console.warn("Sinkronisasi reminder Firestore dilewati:", cloudErr);
    }

    // 2. Baca dari cache lokal AsyncStorage (@freshia_history)
    try {
      const stored = await AsyncStorage.getItem("@freshia_history");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const localItems = parsed
            .filter((entry: any) => {
              if (currentUid && entry.userId && entry.userId !== currentUid) {
                return false;
              }
              const pct = Number(
                entry.result?.analysis?.freshnessPercentage ?? 0,
              );
              const label = String(entry.result?.label || "Buah").toLowerCase();
              const isOfflineItem =
                Boolean(entry.result?.analysis?.isOfflinePending) ||
                label.includes("(offline)");
              const isNotFruit =
                pct === 0 && (label === "buah" || label === "unknown");
              return !isNotFruit && !isOfflineItem;
            })
            .map((entry: any) => {
              const fruitName = String(entry.result?.label || "Buah");
              const rawShelf = String(
                entry.result?.analysis?.shelfLife || "3 hari",
              );
              const scanTimestamp = Number(entry.id) || Date.now();
              const { label, remainingDays, targetTimestampMs, stage, stageColor, isExpired, stageTip } =
                calculateDynamicShelfLife(
                  rawShelf,
                  scanTimestamp,
                  fruitName,
                  entry.result?.analysis,
                );

              const cloudUrl = entry.firestoreId
                ? cloudImageById[entry.firestoreId]
                : undefined;
              const resolvedUri =
                cloudUrl && !cloudUrl.startsWith("blob:")
                  ? cloudUrl
                  : entry.image || entry.imageUri || cloudUrl;

              return {
                id: String(entry.id),
                name: fruitName,
                daysLeft: label,
                remainingDaysNum: remainingDays,
                scanTimestampMs: scanTimestamp,
                targetTimestampMs,
                stage,
                stageColor,
                isExpired,
                storageTip: stageTip || getStorageTipByFruit(fruitName),
                imageUri: resolvedUri,
                mode: entry.mode,
                analysis: entry.result?.analysis,
              };
            });

          if (localItems.length > 0) {
            items = localItems;
          }
        }
      }
    } catch (e) {
      console.warn("Gagal membaca reminder dari lokal:", e);
    }

    // Urutkan dari sisa hari paling sedikit (paling mendesak) di atas
    items.sort((a, b) => a.remainingDaysNum - b.remainingDaysNum);
    setBrokenImageIds({});
    setReminders(items);

    // Auto-save reminders ke Firestore collection "reminders" (deduplicated by deterministic ID)
    const userId = auth.currentUser?.uid;
    if (userId && items.length > 0) {
      items.slice(0, 10).forEach((item) => {
        // Use deterministic doc ID to prevent duplicates
        const docId = `{userId}_{item.id}`;
        const reminderRef = doc(db, "reminders", docId);
        setDoc(reminderRef, {
          userId,
          fruitName: item.name,
          expiryDate: new Date(Date.now() + item.remainingDaysNum * 86400000).toISOString(),
          shelfLifeDays: item.remainingDaysNum,
          storageTip: item.storageTip,
          isConsumed: false,
          imageUrl: item.imageUri || null,
          createdAt: serverTimestamp(),
        }, { merge: true }).catch(() => {});
      });
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadReminders();
    }, [loadReminders]),
  );

  // Hitung hanya buah yang benar-benar kritis (busuk, terlalu matang, atau <= 1 hari lagi & bukan mentah)
  const urgentCount = reminders.filter(
    (r) =>
      r.isExpired ||
      r.stage === "spoiled" ||
      r.stage === "overripe" ||
      (r.stage !== "unripe" && r.remainingDaysNum <= 1),
  ).length;
  const allFresh = isReminderEnabled && reminders.length > 0 && urgentCount === 0;

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      {/* Header Merah */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => safeGoBack(router, "/(tabs)")}
          activeOpacity={0.75}
          accessibilityLabel="Kembali"
        >
          <Ionicons name="chevron-back" size={26} color="#FFFFFF" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Reminder Buah</Text>

        {/* Spacer agar judul tetap persis di tengah */}
        <View style={styles.headerSpacer} />
      </View>

      {/* Konten Putih Melengkung */}
      <View style={styles.whiteBody}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Banner Ringkasan Status Buah Dinamis */}
          <View
            style={[
              styles.summaryBanner,
              allFresh && { backgroundColor: "#E9F8ED" },
            ]}
          >
            {/* Karakter Kiri */}
            <View style={styles.characterBadge}>
              <MaterialCommunityIcons
                name={allFresh ? "check-circle" : "food-apple"}
                size={34}
                color={allFresh ? "#2E9E47" : "#C8201B"}
              />
            </View>

            <View style={styles.summaryTextBox}>
              <Text
                style={[
                  styles.summaryTitle,
                  allFresh && { color: "#1E7E34" },
                ]}
              >
                {!isReminderEnabled
                  ? "Reminder Buah Dinonaktifkan"
                  : reminders.length === 0
                    ? "Belum ada buah dipantau"
                    : urgentCount > 0
                      ? `${urgentCount} buah perlu segera diolah`
                      : "Semua buahmu masih aman!"}
              </Text>
              <Text style={styles.summarySubtitle}>
                {!isReminderEnabled
                  ? "Aktifkan kembali di halaman Profil untuk memantau masa simpan"
                  : reminders.length === 0
                    ? "Scan buah pertamamu untuk mulai memantau masa simpan."
                    : urgentCount > 0
                      ? "Segera konsumsi atau olah agar tidak terbuang!"
                      : `${reminders.length} buah sedang dipantau — belum ada yang mendekati busuk.`}
              </Text>
            </View>

            {/* Karakter Kanan */}
            <View style={styles.characterBadge}>
              <MaterialCommunityIcons
                name={allFresh ? "leaf" : "food-apple-outline"}
                size={34}
                color={allFresh ? "#2E9E47" : "#9A1B17"}
              />
            </View>
          </View>

          {/* Daftar Kartu Buah atau Empty State */}
          {!isReminderEnabled ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Ionicons
                  name="notifications-off-outline"
                  size={34}
                  color="#9A1B17"
                />
              </View>
              <Text style={styles.emptyTitle}>Notifikasi Reminder Mati</Text>
              <Text style={styles.emptySubtitle}>
                Fitur pengingat buah hampir busuk sedang dimatikan di Preferensi
                Aplikasi. Aktifkan kembali untuk melihat daftar masa simpan buah
                kamu.
              </Text>
              <TouchableOpacity
                style={styles.scanNowButton}
                activeOpacity={0.85}
                onPress={() => router.push("/(tabs)/profile")}
              >
                <Text style={styles.scanNowButtonText}>
                  Buka Pengaturan Profil
                </Text>
              </TouchableOpacity>
            </View>
          ) : reminders.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Ionicons
                  name="notifications-off-outline"
                  size={34}
                  color="#9A1B17"
                />
              </View>
              <Text style={styles.emptyTitle}>Belum Ada Reminder Buah</Text>
              <Text style={styles.emptySubtitle}>
                Mulai pindai buah terlebih dahulu agar sistem dapat memantau
                kesegaran dan masa simpannya di sini.
              </Text>
              <TouchableOpacity
                style={styles.scanNowButton}
                activeOpacity={0.85}
                onPress={() => router.push("/(tabs)/scanner")}
              >
                <Text style={styles.scanNowButtonText}>
                  Pindai Buah Sekarang
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            reminders.map((item) => (
              <View key={item.id} style={styles.fruitCard}>
                {/* Foto Buah */}
                <View style={styles.fruitImageWrapper}>
                  {item.imageUri && !brokenImageIds[item.id] ? (
                    <Image
                      source={{ uri: item.imageUri }}
                      style={styles.fruitImage}
                      resizeMode="cover"
                      onError={() =>
                        setBrokenImageIds((prev) => ({
                          ...prev,
                          [item.id]: true,
                        }))
                      }
                    />
                  ) : (
                    <View style={styles.fruitImageFallback}>
                      <MaterialCommunityIcons
                        name="fruit-cherries"
                        size={30}
                        color="#9A1B17"
                      />
                    </View>
                  )}
                </View>

                {/* Informasi Buah & Tombol Lihat Detail */}
                <View style={styles.fruitDetails}>
                  <View style={styles.fruitTopRow}>
                    <Text style={styles.fruitName}>{item.name}</Text>

                    <TouchableOpacity
                      style={styles.detailButton}
                      activeOpacity={0.85}
                      onPress={() =>
                        router.push({
                          pathname: "/result",
                          params: {
                            id: item.id,
                            detection: item.name,
                            mode: item.mode || "Pribadi",
                            imageUri: item.imageUri || "",
                            scanTimestamp: item.scanTimestampMs ? String(item.scanTimestampMs) : "",
                            analysis: item.analysis
                              ? JSON.stringify(item.analysis)
                              : "",
                          },
                        })
                      }
                    >
                      <Text style={styles.detailButtonText}>
                        Lihat Detail ›
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {/* Badge Waktu Sisa Hari */}
                  <View style={styles.timeBadge}>
                    <Ionicons name="time-outline" size={14} color={item.stageColor || "#C8201B"} />
                    <Text style={styles.timeBadgeText}>{item.daysLeft}</Text>
                  </View>
                  {typeof item.targetTimestampMs === "number" && (
                    <View style={{ marginBottom: 4 }}>
                      <LiveCountdownBadge
                        targetTimestampMs={item.targetTimestampMs}
                        accentColor={item.stageColor || "#C8201B"}
                        isExpired={Boolean(item.isExpired)}
                        compact
                      />
                    </View>
                  )}

                  {/* Tips Penyimpanan */}
                  <Text style={styles.storageTip} numberOfLines={2}>
                    {item.storageTip}
                  </Text>
                </View>
              </View>
            ))
          )}
        </ScrollView>
      </View>
      <BottomNavBar activeTab="home" />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#C8201B",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#C8201B",
    paddingTop: Platform.OS === "ios" ? 56 : 42,
    paddingBottom: 24,
    paddingHorizontal: 18,
  },
  backButton: {
    width: 38,
    height: 38,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 19,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
    color: "#FFFFFF",
    textAlign: "center",
  },
  headerSpacer: {
    width: 38,
  },

  /* Body Putih Melengkung */
  whiteBody: {
    flex: 1,
    backgroundColor: "#FFFBFB",
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingTop: 22,
    paddingHorizontal: 18,
  },
  scrollContent: {
    paddingBottom: 110,
  },

  /* Banner Pink Atas */
  summaryBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FCE8E8",
    borderRadius: 20,
    paddingVertical: 16,
    paddingHorizontal: 14,
    marginBottom: 18,
  },
  characterBadge: {
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  summaryTextBox: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 6,
  },
  summaryTitle: {
    fontSize: 14.5,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
    color: "#9A1B17",
    textAlign: "center",
    marginBottom: 4,
  },
  summarySubtitle: {
    fontSize: 11.5,
    fontFamily: "Poppins_400Regular",
    color: "#333333",
    textAlign: "center",
  },

  /* Empty State */
  emptyCard: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#F0E2E2",
    borderRadius: 20,
    paddingVertical: 36,
    paddingHorizontal: 22,
    alignItems: "center",
    marginTop: 6,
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

  /* Kartu Item Buah */
  fruitCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8E2E2",
    borderRadius: 20,
    padding: 12,
    marginBottom: 14,
  },
  fruitImageWrapper: {
    width: 68,
    height: 68,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "#FDECEC",
    marginRight: 12,
  },
  fruitImage: {
    width: 68,
    height: 68,
  },
  fruitImageFallback: {
    width: 68,
    height: 68,
    justifyContent: "center",
    alignItems: "center",
  },
  fruitDetails: {
    flex: 1,
  },
  fruitTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 5,
  },
  fruitName: {
    fontSize: 15.5,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
    color: "#1C1C1E",
  },
  detailButton: {
    backgroundColor: "#C8201B",
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 14,
  },
  detailButtonText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontFamily: "Poppins_600SemiBold",
    fontWeight: "600",
  },
  timeBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: "#FCE8E8",
    paddingVertical: 3,
    paddingHorizontal: 9,
    borderRadius: 12,
    gap: 4,
    marginBottom: 6,
  },
  timeBadgeText: {
    fontSize: 11.5,
    fontFamily: "Poppins_600SemiBold",
    fontWeight: "600",
    color: "#C8201B",
  },
  storageTip: {
    fontSize: 11.5,
    fontFamily: "Poppins_400Regular",
    color: "#333333",
    lineHeight: 16,
  },
});
