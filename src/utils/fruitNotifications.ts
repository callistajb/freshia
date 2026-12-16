import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

const CHANNEL_ID = "freshia-fruit-reminders";
const NOTIF_MAP_KEY = "@freshia_scheduled_notifs_v1";
const REMINDER_ENABLED_KEY = "@freshia_reminder_enabled";

let handlerConfigured = false;

/**
 * Konfigurasi handler agar notifikasi tetap tampil sebagai banner + suara
 * meskipun aplikasi sedang terbuka di foreground.
 */
export function ensureNotificationHandlerConfigured() {
  if (handlerConfigured || Platform.OS === "web") return;
  handlerConfigured = true;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch (e) {
    console.warn("Gagal mengonfigurasi handler notifikasi:", e);
  }
}

/**
 * Meminta izin notifikasi OS (Android 13+ / iOS) dan membuat channel Android.
 * Mengembalikan true jika izin diberikan.
 */
export async function requestFruitNotificationPermission(): Promise<boolean> {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined" && "Notification" in window) {
      if (window.Notification.permission === "granted") return true;
      if (window.Notification.permission !== "denied") {
        const res = await window.Notification.requestPermission();
        return res === "granted";
      }
    }
    return false;
  }

  ensureNotificationHandlerConfigured();

  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: "Pengingat Kesegaran Buah",
        description:
          "Notifikasi pengingat saat buah sisa 24 jam atau 12 jam sebelum lewat masa layak makan.",
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 200, 250],
        lightColor: "#C8201B",
        sound: "default",
      });
    }

    const { status: existingStatus } =
      await Notifications.getPermissionsAsync();
    if (existingStatus === "granted") return true;

    const { status } = await Notifications.requestPermissionsAsync();
    return status === "granted";
  } catch (e) {
    console.warn("Izin notifikasi dilewati:", e);
    return false;
  }
}

async function readNotifMap(): Promise<Record<string, string[]>> {
  try {
    const raw = await AsyncStorage.getItem(NOTIF_MAP_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

async function writeNotifMap(map: Record<string, string[]>): Promise<void> {
  try {
    await AsyncStorage.setItem(NOTIF_MAP_KEY, JSON.stringify(map));
  } catch {}
}

/**
 * Menghitung perkiraan hari tersisa hingga buah busuk dari hasil analisis AI.
 */
function resolveDaysToSpoil(analysis: any): number {
  const numeric = Number(analysis?.daysToSpoil);
  if (Number.isFinite(numeric) && numeric > 0) return numeric;

  const raw = String(analysis?.shelfLife || "").toLowerCase();
  const match = raw.match(/(\d+(?:[.,]\d+)?)/);
  if (match) {
    const val = parseFloat(match[1].replace(",", "."));
    if (Number.isFinite(val) && val > 0) {
      if (raw.includes("minggu")) return val * 7;
      if (raw.includes("jam")) return val / 24;
      return val;
    }
  }
  return 0;
}

export interface ScheduleFruitAlertParams {
  scanId: string;
  fruitName: string;
  analysis?: any;
  scanTimestampMs?: number;
}

/**
 * Menghitung perkiraan hari tersisa hingga buah matang (jika discan dalam kondisi mentah).
 */
function resolveDaysToRipe(analysis: any): number {
  const stage = String(analysis?.ripenessStage || "").toLowerCase();
  const numeric = Number(analysis?.daysToRipe);
  if (Number.isFinite(numeric) && numeric > 0) return numeric;
  if (stage === "unripe" || stage === "mentah") {
    const daysToSpoil = resolveDaysToSpoil(analysis);
    if (daysToSpoil >= 3) return Math.max(1, Math.round(daysToSpoil * 0.4));
    return 1;
  }
  return 0;
}

/**
 * Menjadwalkan notifikasi lokal di HP secara otomatis setiap kali buah di-scan:
 * 1. Saat buah matang optimal (KHUSUS jika buah saat di-scan masih belum matang / mentah)
 * 2. H-1 (24 jam sebelum melewati masa layak makan)
 * 3. 12 jam sebelum melewati masa layak makan
 */
export async function scheduleFruitExpiryNotifications(
  params: ScheduleFruitAlertParams,
): Promise<number> {
  const { scanId, fruitName, analysis, scanTimestampMs = Date.now() } = params;
  if (!scanId || !fruitName) return 0;

  // Jangan jadwalkan jika scan masih offline pending atau bukan buah
  const lower = fruitName.toLowerCase();
  const pct = Number(analysis?.freshnessPercentage ?? 0);
  if (
    analysis?.isOfflinePending ||
    lower.includes("(offline)") ||
    (pct === 0 && (lower === "buah" || lower === "unknown"))
  ) {
    return 0;
  }

  // Hormati preferensi toggle Reminder di halaman Profile
  try {
    const enabled = await AsyncStorage.getItem(REMINDER_ENABLED_KEY);
    if (enabled === "false") return 0;
  } catch {}

  const daysToSpoil = resolveDaysToSpoil(analysis);
  const daysToRipe = resolveDaysToRipe(analysis);
  const stage = String(analysis?.ripenessStage || "").toLowerCase();
  const isScannedUnripe =
    stage === "unripe" || stage === "mentah" || daysToRipe > 0;

  if (daysToSpoil <= 0 && !isScannedUnripe) return 0;

  const spoilAtMs =
    daysToSpoil > 0
      ? scanTimestampMs + daysToSpoil * 24 * 60 * 60 * 1000
      : 0;
  const ripeAtMs =
    isScannedUnripe && daysToRipe > 0
      ? scanTimestampMs + daysToRipe * 24 * 60 * 60 * 1000
      : 0;
  const now = Date.now();
  if (spoilAtMs <= now + 60 * 1000 && ripeAtMs <= now + 60 * 1000) return 0;

  // Web tidak mendukung background scheduled OS push secara native
  if (Platform.OS === "web") return 0;

  const granted = await requestFruitNotificationPermission();
  if (!granted) return 0;

  // Batalkan jadwal lama untuk scanId yang sama jika ada
  await cancelFruitNotifications(scanId);

  const scheduledIds: string[] = [];
  const oneDayBeforeMs = spoilAtMs > 0 ? spoilAtMs - 24 * 60 * 60 * 1000 : 0;
  const twelveHoursBeforeMs =
    spoilAtMs > 0 ? spoilAtMs - 12 * 60 * 60 * 1000 : 0;

  const reminders: { fireAtMs: number; title: string; body: string }[] = [];

  // 1. Notifikasi Buah Sudah Matang (hanya jika kondisi saat di-scan belum matang)
  if (
    isScannedUnripe &&
    ripeAtMs > now + 60 * 1000 &&
    (spoilAtMs === 0 || ripeAtMs < spoilAtMs - 6 * 60 * 60 * 1000)
  ) {
    reminders.push({
      fireAtMs: ripeAtMs,
      title: `${fruitName} sudah matang optimal!`,
      body: `Buah ${fruitName} yang kamu scan saat mentah kini siap dinikmati di tingkat kesegaran terbaik atau diolah dengan resep Freshia.`,
    });
  }

  // 2. Notifikasi H-1 (24 jam sebelum busuk)
  if (oneDayBeforeMs > now + 60 * 1000) {
    reminders.push({
      fireAtMs: oneDayBeforeMs,
      title: `${fruitName} sisa 1 hari lagi!`,
      body: `Masa layak makan ${fruitName} tinggal 24 jam. Segera konsumsi atau cek resep olahan di Freshia.`,
    });
  }

  // 3. Notifikasi 12 jam sebelum busuk
  if (twelveHoursBeforeMs > now + 60 * 1000) {
    reminders.push({
      fireAtMs: twelveHoursBeforeMs,
      title: `${fruitName} tinggal 12 jam lagi!`,
      body: `Jangan sampai terbuang! Buka Freshia untuk resep penyelamatan ${fruitName} sebelum lewat masa layak makan.`,
    });
  }

  for (const item of reminders) {
    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: item.title,
          body: item.body,
          sound: "default",
          data: { scanId, fruitName, route: "/reminder" },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(item.fireAtMs),
          channelId: CHANNEL_ID,
        },
      });
      scheduledIds.push(id);
    } catch (e) {
      console.warn("Gagal menjadwalkan notifikasi buah:", e);
    }
  }

  if (scheduledIds.length > 0) {
    const map = await readNotifMap();
    map[scanId] = scheduledIds;
    await writeNotifMap(map);
  }

  return scheduledIds.length;
}

/**
 * Membatalkan notifikasi terjadwal untuk satu item riwayat yang dihapus.
 */
export async function cancelFruitNotifications(scanId: string): Promise<void> {
  if (Platform.OS === "web" || !scanId) return;
  try {
    const map = await readNotifMap();
    const ids = map[scanId];
    if (Array.isArray(ids) && ids.length > 0) {
      await Promise.allSettled(
        ids.map((id) => Notifications.cancelScheduledNotificationAsync(id)),
      );
      delete map[scanId];
      await writeNotifMap(map);
    }
  } catch {}
}

/**
 * Membatalkan seluruh notifikasi pengingat buah (saat Hapus Semua / Reminder OFF).
 */
export async function cancelAllFruitNotifications(): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    await AsyncStorage.removeItem(NOTIF_MAP_KEY);
  } catch {}
}

/**
 * Menjadwalkan ulang notifikasi untuk seluruh buah aktif di riwayat lokal
 * (dipanggil saat user mengaktifkan kembali toggle Reminder di Profile).
 */
export async function rescheduleAllActiveFruitNotifications(
  currentUid?: string | null,
): Promise<number> {
  if (Platform.OS === "web") return 0;
  try {
    const stored = await AsyncStorage.getItem("@freshia_history");
    if (!stored) return 0;
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed)) return 0;

    let totalScheduled = 0;
    for (const entry of parsed) {
      if (currentUid && entry.userId && entry.userId !== currentUid) continue;
      const count = await scheduleFruitExpiryNotifications({
        scanId: String(entry.id),
        fruitName: String(entry.result?.label || ""),
        analysis: entry.result?.analysis,
        scanTimestampMs: Number(entry.id) || undefined,
      });
      totalScheduled += count;
    }
    return totalScheduled;
  } catch {
    return 0;
  }
}

/**
 * Mengirim 1 notifikasi uji instan (delay 2 detik) agar user bisa langsung
 * memastikan notifikasi HP / browser berjalan normal.
 */
export async function sendTestFruitNotification(): Promise<boolean> {
  if (Platform.OS === "web") {
    const granted = await requestFruitNotificationPermission();
    if (granted && typeof window !== "undefined" && "Notification" in window) {
      new window.Notification("Pengingat Freshia Aktif!", {
        body: "Kamu akan otomatis diingatkan saat buah matang optimal (jika discan mentah), sisa 24 jam, dan 12 jam sebelum busuk.",
      });
      return true;
    }
    return false;
  }

  const granted = await requestFruitNotificationPermission();
  if (!granted) return false;

  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Pengingat Freshia Aktif!",
        body: "Kamu akan otomatis mendapat notifikasi HP saat buah matang optimal, sisa 1 hari, dan 12 jam lagi.",
        sound: "default",
        data: { route: "/reminder" },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 2,
        channelId: CHANNEL_ID,
      },
    });
    return true;
  } catch (e) {
    console.warn("Gagal mengirim notifikasi uji:", e);
    return false;
  }
}
