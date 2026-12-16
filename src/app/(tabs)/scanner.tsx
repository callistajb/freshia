import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect, useRouter } from "expo-router";
import * as SystemUI from "expo-system-ui";
import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

// --- IMPORT FIREBASE & SECURE API CLIENT ---
import { saveScanResult } from "../../services/firestoreService";
import { auth } from "../../firebaseConfig";
import { authorizedPost } from "../../utils/apiClient";
import { scheduleFruitExpiryNotifications } from "../../utils/fruitNotifications";

// Membuat fingerprint deterministik dari konten gambar Base64 agar foto yang sama persis selalu menghasilkan persentase kesegaran yang 100% konsisten
const computeImageFingerprint = (rawBase64: string): string => {
  const clean = rawBase64.trim();
  const len = clean.length;
  let hash1 = 2166136261;
  let hash2 = 2166136261;
  const step = Math.max(1, Math.floor(len / 512));
  for (let i = 0; i < len; i += step) {
    const code = clean.charCodeAt(i);
    hash1 ^= code;
    hash1 = Math.imul(hash1, 16777619);
    hash2 ^= clean.charCodeAt(len - 1 - i);
    hash2 = Math.imul(hash2, 16777619);
  }
  return `fp_${len}_${(hash1 >>> 0).toString(16)}_${(hash2 >>> 0).toString(16)}`;
};

// Kompres foto kamera/galeri menjadi maks lebar 640px (~45KB) agar upload ke AI cepat (< 2 detik) & tidak kena timeout/413
const compressImageForAi = async (
  uri: string,
  fallbackBase64: string,
): Promise<string> => {
  try {
    if (Platform.OS !== "web" && uri) {
      const manipulated = await ImageManipulator.manipulateAsync(
        uri,
        [{ resize: { width: 640 } }],
        {
          compress: 0.55,
          format: ImageManipulator.SaveFormat.JPEG,
          base64: true,
        },
      );
      if (manipulated.base64) {
        return manipulated.base64.includes(",")
          ? manipulated.base64.split(",")[1]
          : manipulated.base64;
      }
    }
  } catch (err) {
    console.warn("Kompresi AI dilewati, memakai base64 asli:", err);
  }
  return fallbackBase64;
};

// Kompres gambar ke Base64 kecil agar permanen disimpan di AsyncStorage & Firestore (maks 1MB/dokumen)
const createPersistentThumbnail = async (
  uri: string,
  rawBase64: string,
): Promise<string> => {
  const fallbackDataUrl = `data:image/jpeg;base64,${rawBase64}`;

  if (Platform.OS === "web" && typeof document !== "undefined") {
    return new Promise((resolve) => {
      const img = new window.Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxDim = 320;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", 0.55));
        } else {
          resolve(fallbackDataUrl);
        }
      };
      img.onerror = () => resolve(fallbackDataUrl);
      img.src = uri.startsWith("data:") ? uri : fallbackDataUrl;
    });
  }

  return fallbackDataUrl;
};

export default function ScannerScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<any>(null);
  const router = useRouter();

  // State foto yang baru dijepret / dipilih
  const [capturedPhoto, setCapturedPhoto] = useState<{
    uri: string;
    base64: string;
  } | null>(null);

  // State Mode & Input sesuai Figma (Bisnis / Pribadi)
  const [defaultModePref, setDefaultModePref] = useState<
    "Bisnis" | "Pribadi" | null
  >(null);
  const [selectedMode, setSelectedMode] = useState<"Bisnis" | "Pribadi" | null>(
    null,
  );
  const [panjang, setPanjang] = useState("");
  const [lebar, setLebar] = useState("");
  const [tinggi, setTinggi] = useState("");
  const [berat, setBerat] = useState("");
  const [jumlahBuah, setJumlahBuah] = useState("");
  const [inputTypePribadi, setInputTypePribadi] = useState<
    "jumlah" | "berat"
  >("jumlah");

  const [isCapturing, setIsCapturing] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  // State Estimasi Skala Otomatis oleh AI (jumlah, berat, & dimensi wadah; tetap bisa diedit user)
  const [inputTypeBisnis, setInputTypeBisnis] = useState<"dimensi" | "satuan">("dimensi");
  const [isEstimatingScale, setIsEstimatingScale] = useState(false);
  const [scaleErrorNote, setScaleErrorNote] = useState<string | null>(null);
  const [isManualScaleEdited, setIsManualScaleEdited] = useState(false);
  const manualEditedRef = useRef(false);
  const [aiScaleEstimate, setAiScaleEstimate] = useState<{
    estimatedCount: number;
    formattedWeight: string;
    dimensionsCm: { panjang: number; lebar: number; tinggi: number };
    scaleSummary: string;
  } | null>(null);

  const applyAiScaleValues = (est: {
    estimatedCount: number;
    formattedWeight: string;
    dimensionsCm: { panjang: number; lebar: number; tinggi: number };
  }) => {
    if (est.estimatedCount > 0) setJumlahBuah(String(est.estimatedCount));
    if (est.formattedWeight) setBerat(est.formattedWeight);
    if (est.dimensionsCm.panjang > 0) setPanjang(String(est.dimensionsCm.panjang));
    if (est.dimensionsCm.lebar > 0) setLebar(String(est.dimensionsCm.lebar));
    if (est.dimensionsCm.tinggi > 0) setTinggi(String(est.dimensionsCm.tinggi));
    manualEditedRef.current = false;
    setIsManualScaleEdited(false);
  };

  const runAiScaleEstimation = async (rawBase64: string) => {
    if (
      Platform.OS === "web" &&
      typeof navigator !== "undefined" &&
      navigator.onLine === false
    ) {
      return;
    }
    setIsEstimatingScale(true);
    setAiScaleEstimate(null);
    setScaleErrorNote(null);
    manualEditedRef.current = false;
    setIsManualScaleEdited(false);
    try {
      const res = await authorizedPost<{
        isFruit: boolean;
        estimatedCount: number;
        formattedWeight: string;
        dimensionsCm: { panjang: number; lebar: number; tinggi: number };
        scaleSummary: string;
      }>("/api/estimate-scale", { imageBase64: rawBase64 }, 18000);

      if (res?.isFruit) {
        setAiScaleEstimate(res);
        if (!manualEditedRef.current) {
          applyAiScaleValues(res);
        }
      } else {
        setScaleErrorNote(
          "AI belum dapat memperkirakan skala/jumlah buah secara otomatis. Silakan isi manual atau gunakan tombol Analisis langsung.",
        );
      }
    } catch {
      setScaleErrorNote(
        "Estimasi skala otomatis sedang sibuk/offline — silakan isi dimensi wadah, berat, atau jumlah buah secara manual.",
      );
    } finally {
      setIsEstimatingScale(false);
    }
  };

  // Sinkronisasi Mode Scan Default dari halaman Profile (@freshia_default_mode)
  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        try {
          const savedMode = await AsyncStorage.getItem("@freshia_default_mode");
          if (!active) return;
          if (savedMode === "Bisnis" || savedMode === "Pribadi") {
            setDefaultModePref(savedMode);
            setSelectedMode(savedMode);
          }
        } catch {}
      })();
      return () => {
        active = false;
      };
    }, []),
  );

  const showAlert = (title: string, message: string) => {
    if (Platform.OS === "web") {
      window.alert(`${title}\n\n${message}`);
    } else {
      Alert.alert(title, message);
    }
  };

  // 1. Fungsi Jepret Foto dari Kamera
  const handleCapturePhoto = async () => {
    if (!cameraRef.current || isCapturing || isProcessing) return;
    setIsCapturing(true);

    try {
      if (Platform.OS === "android") {
        await SystemUI.setBackgroundColorAsync("black");
      }

      const photo = await cameraRef.current.takePictureAsync({
        base64: true,
        quality: 0.4,
        shutterSound: false,
      });

      if (!photo?.base64) {
        throw new Error("Gagal mendapatkan data gambar dari kamera.");
      }

      const originalBase64 = photo.base64.includes(",")
        ? photo.base64.split(",")[1]
        : photo.base64;
      const compactBase64 = await compressImageForAi(photo.uri, originalBase64);

      const persistentUri = await createPersistentThumbnail(
        photo.uri,
        compactBase64,
      );

      setCapturedPhoto({
        uri: persistentUri,
        base64: compactBase64,
      });
      void runAiScaleEstimation(compactBase64);
    } catch (err: any) {
      console.error("Capture Error:", err);
      showAlert(
        "Gagal Mengambil Foto",
        "Pastikan kamera aktif atau gunakan tombol Galeri di samping tombol merah.",
      );
    } finally {
      setIsCapturing(false);
    }
  };

  // 1B. Alternatif Pilih Foto dari Galeri (Sangat membantu di Web/Laptop atau stok foto)
  const handlePickFromGallery = async () => {
    if (isCapturing || isProcessing) return;

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        quality: 0.5,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        if (asset.base64) {
          const originalBase64 = asset.base64.includes(",")
            ? asset.base64.split(",")[1]
            : asset.base64;
          const compactBase64 = await compressImageForAi(asset.uri, originalBase64);

          const persistentUri = await createPersistentThumbnail(
            asset.uri,
            compactBase64,
          );

          setCapturedPhoto({
            uri: persistentUri,
            base64: compactBase64,
          });
          void runAiScaleEstimation(compactBase64);
        }
      }
    } catch (err) {
      console.error("Gallery Error:", err);
      showAlert("Gagal", "Tidak dapat membuka galeri gambar.");
    }
  };

  // Reset foto ("Ulangi Gambar")
  const handleRetake = () => {
    setCapturedPhoto(null);
    setSelectedMode(defaultModePref);
    setPanjang("");
    setLebar("");
    setTinggi("");
    setBerat("");
    setJumlahBuah("");
    setInputTypePribadi("jumlah");
    setAiScaleEstimate(null);
    setScaleErrorNote(null);
    setIsEstimatingScale(false);
    setIsManualScaleEdited(false);
    manualEditedRef.current = false;
  };

  // Simpan ke history lokal (AsyncStorage)
  const saveToHistory = async (photoUri: string, detectionResult: any) => {
    const entryId = Date.now().toString();
    try {
      const newEntry = {
        id: entryId,
        userId: auth.currentUser?.uid || "guest",
        date: new Date().toLocaleString("id-ID", {
          day: "2-digit",
          month: "long",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
        image: photoUri,
        mode: selectedMode || "Pribadi",
        result: detectionResult,
      };

      const existingHistory = await AsyncStorage.getItem("@freshia_history");
      const historyArray = existingHistory ? JSON.parse(existingHistory) : [];
      historyArray.unshift(newEntry);
      // Batasi history maks 50 entry untuk mencegah CursorWindow overflow pada Android
      const trimmedHistory = historyArray.slice(0, 50);
      await AsyncStorage.setItem(
        "@freshia_history",
        JSON.stringify(trimmedHistory),
      );

      // Jadwalkan notifikasi pengingat HP (H-1 / 24 jam & 12 jam sebelum busuk)
      scheduleFruitExpiryNotifications({
        scanId: entryId,
        fruitName: String(detectionResult?.label || ""),
        analysis: detectionResult?.analysis,
        scanTimestampMs: Number(entryId),
      }).catch(() => {});
    } catch (e) {
      console.error("Gagal menyimpan ke history lokal", e);
    }
    return entryId;
  };

  // Tautkan ID Firestore ke entri lokal
  const linkFirestoreId = async (entryId: string, firestoreId: string) => {
    try {
      const stored = await AsyncStorage.getItem("@freshia_history");
      const arr = stored ? JSON.parse(stored) : [];
      const updated = arr.map((item: any) =>
        item.id === entryId ? { ...item, firestoreId } : item,
      );
      await AsyncStorage.setItem("@freshia_history", JSON.stringify(updated));
    } catch (e) {
      console.warn("Gagal menautkan ID Firestore", e);
    }
  };

  // Analisis AI dijalankan aman melalui backend proxy (/api/analyze) tanpa API key di klien

  // 2. Proses Analisis AI & Penyimpanan ke AsyncStorage + Cloudinary + Firestore
  const handleAnalyzePhoto = async () => {
    if (!capturedPhoto) {
      showAlert("Belum Ada Foto", "Silakan jepret atau pilih foto buah dulu.");
      return;
    }
    if (!selectedMode) {
      showAlert(
        "Pilih Mode",
        "Pilih mode 'Bisnis' atau 'Pribadi' terlebih dahulu sebelum menganalisis.",
      );
      return;
    }

    // Validasi input numerik agar tidak diisi huruf/karakter acak
    if (selectedMode === "Bisnis") {
      for (const [labelDim, valDim] of [
        ["Panjang", panjang],
        ["Lebar", lebar],
        ["Tinggi", tinggi],
      ] as const) {
        if (valDim.trim() !== "") {
          const num = Number(valDim);
          if (Number.isNaN(num) || num <= 0 || num > 1000) {
            showAlert(
              "Input Dimensi Tidak Valid",
              `${labelDim} wadah harus berupa angka positif yang wajar (1 - 1000 cm).`,
            );
            return;
          }
        }
      }
    } else if (selectedMode === "Pribadi") {
      if (inputTypePribadi === "jumlah" && jumlahBuah.trim() !== "") {
        const qtyNum = Number(jumlahBuah);
        if (!Number.isInteger(qtyNum) || qtyNum <= 0 || qtyNum > 500) {
          showAlert(
            "Jumlah Buah Tidak Valid",
            "Masukkan jumlah buah berupa angka bulat positif (1 - 500 buah).",
          );
          return;
        }
      }
      if (inputTypePribadi === "berat" && berat.trim() !== "") {
        const hasValidNumber = /^\d+(\.\d+)?\s*(g|gr|gram|kg|kilogram)?$/i.test(
          berat.trim(),
        );
        if (!hasValidNumber || parseFloat(berat) <= 0) {
          showAlert(
            "Berat Buah Tidak Valid",
            "Masukkan berat buah berupa angka diikuti satuan (contoh: 250g, 500 gram, atau 1.5kg).",
          );
          return;
        }
      }
    }

    setIsProcessing(true);

    try {
      const rawBase64 = capturedPhoto.base64;
      const imageFingerprint = computeImageFingerprint(rawBase64);

      // Cek Deterministic Cache agar scan gambar yang sama persis selalu konsisten 100%
      let cachedVisualAnalysis: any = null;
      try {
        const cacheRaw = await AsyncStorage.getItem("@freshia_image_cache");
        const cacheMap = cacheRaw ? JSON.parse(cacheRaw) : {};
        if (cacheMap && cacheMap[imageFingerprint]) {
          cachedVisualAnalysis = cacheMap[imageFingerprint];
        }
      } catch {}

      // A & B. ANALISIS AI VIA SECURE SERVER PROXY (/api/analyze) + DETERMINISTIC CACHE + OFFLINE QUEUE
      let rawClass = "Buah";
      let confidenceScore = "0";
      let geminiAnalysis: any = null;
      let isOfflineQueued = false;

      try {
        if (cachedVisualAnalysis) {
          const basePct = Number(cachedVisualAnalysis.freshnessPercentage ?? 0);
          let resolvedSalvage = String(
            cachedVisualAnalysis.salvageValue ?? "Rp15.000",
          );
          if (selectedMode === "Bisnis" && !resolvedSalvage.includes("|")) {
            const baseNum =
              Number(resolvedSalvage.replace(/[^0-9]/g, "")) || 25000;
            const profitNum = Math.round(baseNum * 0.32);
            resolvedSalvage = `Rp${baseNum.toLocaleString("id-ID")} | Rp${profitNum.toLocaleString("id-ID")}`;
          } else if (
            selectedMode === "Pribadi" &&
            resolvedSalvage.includes("|")
          ) {
            resolvedSalvage = resolvedSalvage.split("|")[0].trim();
          }
          geminiAnalysis = {
            ...cachedVisualAnalysis,
            freshnessPercentage: basePct,
            salvageValue: resolvedSalvage,
          };
        } else {
          const isOfflineNow =
            Platform.OS === "web" &&
            typeof navigator !== "undefined" &&
            navigator.onLine === false;
          if (isOfflineNow) {
            throw new Error("OFFLINE_DEVICE");
          }

          const proxyRes = await authorizedPost<{
            detection: string;
            confidence: string;
            analysis: any;
          }>("/api/analyze", {
            imageBase64: rawBase64,
            mode: selectedMode,
            parameters:
              selectedMode === "Bisnis"
                ? inputTypeBisnis === "satuan"
                  ? { berat, jumlahBuah }
                  : { panjang, lebar, tinggi }
                : { berat, jumlahBuah },
          });

          rawClass = proxyRes.detection || "Buah";
          confidenceScore = proxyRes.confidence || "0";
          geminiAnalysis = proxyRes.analysis;

          // Simpan ke Deterministic Cache agar scan foto yang sama persis selalu konsisten 100%
          if (
            geminiAnalysis &&
            geminiAnalysis.detectedFruitName?.toLowerCase() !== "bukan buah"
          ) {
            try {
              const cacheRaw = await AsyncStorage.getItem(
                "@freshia_image_cache",
              );
              const cacheMap = cacheRaw ? JSON.parse(cacheRaw) : {};
              cacheMap[imageFingerprint] = geminiAnalysis;
              await AsyncStorage.setItem(
                "@freshia_image_cache",
                JSON.stringify(cacheMap),
              );
            } catch {}
          }
        }

        if (
          geminiAnalysis.detectedFruitName &&
          geminiAnalysis.detectedFruitName.toLowerCase() !== "bukan buah"
        ) {
          rawClass = geminiAnalysis.detectedFruitName;
        } else if (
          geminiAnalysis.detectedFruitName?.toLowerCase() === "bukan buah"
        ) {
          rawClass = "Buah";
        }
      } catch (err: any) {
        const errorMessage = String(err?.message || "");
        console.warn("Analisis AI gagal:", errorMessage);

        if (err?.status === 401) {
          showAlert(
            "Sesi Berakhir",
            "Sesi login Anda tidak valid atau berakhir. Silakan login ulang.",
          );
          return;
        }

        if (
          /API key not valid|API_KEY_INVALID|invalid API key/i.test(
            errorMessage,
          )
        ) {
          showAlert(
            "Kunci Gemini Tidak Valid",
            "Kunci Gemini di server tidak valid. Periksa GEMINI_API_KEY pada konfigurasi server lokal atau deployment, lalu mulai ulang server. Jangan gunakan EXPO_PUBLIC_GEMINI_API_KEY karena kunci akan ikut dibundle ke aplikasi.",
          );
          return;
        }

        if (err?.status === 429) {
          showAlert(
            "Terlalu Banyak Permintaan",
            "Batas pemindaian sementara tercapai. Silakan tunggu beberapa detik lalu coba lagi.",
          );
          return;
        }

        const isNetworkOffline =
          err.message === "OFFLINE_DEVICE" ||
          (Platform.OS === "web" &&
            typeof navigator !== "undefined" &&
            !navigator.onLine) ||
          /network|failed to fetch|timeout|abort/i.test(
            String(err?.message || ""),
          );

        if (isNetworkOffline) {
          // Offline Mode: tetap simpan foto & parameter ke Riwayat Lokal agar tidak hilang
          isOfflineQueued = true;
          rawClass = "Menunggu Analisis AI (Offline)";
          geminiAnalysis = {
            detectedFruitName: "Menunggu Analisis AI (Offline)",
            freshnessPercentage: 0,
            salvageValue: "Menunggu Koneksi",
            shelfLife: "Simpan sementara di tempat sejuk",
            recipe:
              "Perangkat sedang offline. Foto & parameter tetap tersimpan di Riwayat Lokal Anda — silakan hubungkan internet untuk analisis AI penuh atau buka tab Resep offline.",
            isOfflinePending: true,
          };
        } else {
          showAlert(
            "Server AI Sedang Sibuk",
            err?.message ||
              "Server AI sedang mengalami lonjakan trafik. Silakan tekan tombol Analisis sekali lagi.",
          );
          return;
        }
      }

      // C. SIMPAN KE HISTORY LOKAL (AsyncStorage dengan Base64 permanen)
      const entryId = await saveToHistory(capturedPhoto.uri, {
        label: rawClass,
        confidence: confidenceScore,
        analysis: geminiAnalysis,
      });

      // D. LANGSUNG PINDAH KE HALAMAN RESULT
      router.push({
        pathname: "/result",
        params: {
          id: entryId,
          detection: rawClass,
          mode: selectedMode,
          imageUri: capturedPhoto.uri,
          scanTimestamp: entryId,
          analysis: JSON.stringify(geminiAnalysis),
        },
      });

      // E. UPLOAD CLOUDINARY (OPSIONAL) & SIMPAN PERMANEN KE FIRESTORE (Lewati jika offline)
      const currentUserId = auth.currentUser?.uid || null;
      const metadataInput =
        selectedMode === "Bisnis" ? { panjang, lebar, tinggi } : { berat, jumlahBuah };

      if (!isOfflineQueued) (async () => {
        try {
          let finalImageUrl = capturedPhoto.uri;
          try {
            const uploadRes = await authorizedPost<{ url: string }>(
              "/api/upload",
              { imageBase64: rawBase64 },
            );
            if (uploadRes?.url) {
              finalImageUrl = uploadRes.url;
            }
          } catch (cloudErr) {
            console.warn(
              "Upload Cloudinary via proxy dilewati, lanjut simpan thumbnail lokal:",
              cloudErr,
            );
          }

          const firestoreId = await saveScanResult({
            userId: currentUserId,
            imageUrl: finalImageUrl,
            label: rawClass,
            confidence: confidenceScore,
            analysis: geminiAnalysis,
            mode: selectedMode || "Pribadi",
            parameters: metadataInput,
          });

          await linkFirestoreId(entryId, firestoreId);
          console.log("Berhasil tersimpan ke Firestore ID:", firestoreId);
        } catch (dbError) {
          console.warn("Gagal menyimpan ke Firestore:", dbError);
        }
      })();
    } catch (error) {
      console.error(error);
      showAlert("Gagal", "Terjadi kesalahan saat memproses gambar.");
    } finally {
      setIsProcessing(false);
    }
  };

  if (!permission) return <View style={styles.root} />;

  if (!permission.granted) {
    return (
      <View style={styles.permissionContainer}>
        <Ionicons name="camera-outline" size={54} color="#C8201B" />
        <Text style={styles.permissionTitle}>Izin Kamera Diperlukan</Text>
        <Text style={styles.permissionDesc}>
          Freshia memerlukan akses kamera untuk memindai tingkat kesegaran buah
          Anda.
        </Text>
        <TouchableOpacity
          style={styles.permissionButton}
          onPress={requestPermission}
          activeOpacity={0.85}
        >
          <Text style={styles.permissionButtonText}>Izinkan Kamera</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.galleryFallbackBtn}
          onPress={handlePickFromGallery}
          activeOpacity={0.85}
        >
          <Text style={styles.galleryFallbackText}>
            Atau Pilih Foto dari Galeri
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {/* BAGIAN ATAS: LIVE CAMERA PREVIEW */}
      <View style={styles.cameraSection}>
        <CameraView style={styles.camera} facing="back" ref={cameraRef} />

        {/* Overlay Header & Panduan (pointerEvents="box-none" agar tidak memblokir klik) */}
        <View style={styles.cameraOverlay} pointerEvents="box-none">
          {/* Top Navigation Bar */}
          <View style={styles.topBar}>
            <TouchableOpacity
              style={styles.iconCircleBtn}
              onPress={() => router.push("/(tabs)")}
              activeOpacity={0.8}
            >
              <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.iconCircleBtn}
              onPress={() =>
                showAlert(
                  "Panduan Scan Buah",
                  "1. Arahkan kamera ke buah atau pilih foto dari galeri.\n2. Tekan tombol merah di tengah untuk menjepret.\n3. Pilih mode Bisnis atau Pribadi lalu tekan Analisis.",
                )
              }
              activeOpacity={0.8}
            >
              <Ionicons name="help-circle-outline" size={26} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          {/* Instruksi Tengah Kamera */}
          <View style={styles.centerGuide} pointerEvents="none">
            <Text style={styles.scanTitle}>Scan Buah</Text>
            <Text style={styles.scanSubtitle}>
              Arahkan kamera pada buah Anda
            </Text>
            <View style={styles.viewfinderFrame}>
              <Ionicons
                name="camera-outline"
                size={54}
                color="rgba(255,255,255,0.9)"
              />
            </View>
          </View>
        </View>
      </View>

      {/* BAGIAN BAWAH: PANEL PUTIH MELENGKUNG (BOTTOM SHEET) */}
      <View style={styles.bottomSheet}>
        {/* Tombol Bulat Merah Utama di Tengah Perbatasan (Jepret Foto) */}
        <TouchableOpacity
          style={styles.shutterButton}
          onPress={handleCapturePhoto}
          disabled={isCapturing || isProcessing}
          activeOpacity={0.85}
        >
          {isCapturing ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <MaterialCommunityIcons
              name="line-scan"
              size={30}
              color="#FFFFFF"
            />
          )}
        </TouchableOpacity>

        {/* Tombol Kecil Pilih dari Galeri di Kiri Atas Panel */}
        <TouchableOpacity
          style={styles.galleryMiniBtn}
          onPress={handlePickFromGallery}
          disabled={isCapturing || isProcessing}
          activeOpacity={0.8}
        >
          <Ionicons name="images-outline" size={16} color="#9A1B17" />
          <Text style={styles.galleryMiniText}>Galeri</Text>
        </TouchableOpacity>

        {/* Tombol Ulangi Gambar di Kanan Atas Panel */}
        {capturedPhoto && (
          <TouchableOpacity
            style={styles.retakeBtn}
            onPress={handleRetake}
            disabled={isProcessing}
            activeOpacity={0.8}
          >
            <Text style={styles.retakeText}>Ulangi Gambar</Text>
            <Ionicons name="refresh" size={15} color="#1C1C1E" />
          </TouchableOpacity>
        )}

        <ScrollView
          style={styles.sheetScroll}
          contentContainerStyle={styles.sheetScrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Kotak Pratinjau Foto Hasil Jepretan */}
          {capturedPhoto ? (
            <View style={styles.previewWrapper}>
              <Image
                source={{ uri: capturedPhoto.uri }}
                style={styles.previewImage}
                resizeMode="cover"
              />
            </View>
          ) : (
            <TouchableOpacity
              style={styles.emptyPreviewBox}
              onPress={handleCapturePhoto}
              activeOpacity={0.85}
            >
              <Ionicons name="camera" size={28} color="#9A1B17" />
              <Text style={styles.emptyPreviewText}>
                Tekan tombol merah di atas untuk menjepret buah, atau pilih dari
                Galeri
              </Text>
            </TouchableOpacity>
          )}

          {/* Pilihan Mode: Bisnis / Pribadi */}
          <Text style={styles.modeQuestion}>Mode apa yang ingin digunakan</Text>

          <View style={styles.modeRow}>
            <TouchableOpacity
              style={[
                styles.modePill,
                selectedMode === "Bisnis" && styles.modePillActive,
              ]}
              onPress={() => setSelectedMode("Bisnis")}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.modePillText,
                  selectedMode === "Bisnis" && styles.modePillTextActive,
                ]}
              >
                Bisnis
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.modePill,
                selectedMode === "Pribadi" && styles.modePillActive,
              ]}
              onPress={() => setSelectedMode("Pribadi")}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.modePillText,
                  selectedMode === "Pribadi" && styles.modePillTextActive,
                ]}
              >
                Pribadi
              </Text>
            </TouchableOpacity>
          </View>

          {/* Banner Status Auto-Estimasi Skala AI (Bisa Diedit Manual) */}
          {capturedPhoto && selectedMode && (isEstimatingScale || aiScaleEstimate || scaleErrorNote) && (
            <View style={styles.aiScaleBanner}>
              {isEstimatingScale ? (
                <View style={styles.aiScaleRow}>
                  <ActivityIndicator size="small" color="#9A1B17" />
                  <Text style={styles.aiScaleText}>
                    AI sedang membaca skala, jumlah & berat buah...
                  </Text>
                </View>
              ) : aiScaleEstimate ? (
                <View style={styles.aiScaleRowBetween}>
                  <View style={styles.aiScaleRow}>
                    <MaterialCommunityIcons
                      name={isManualScaleEdited ? "pencil-outline" : "auto-fix"}
                      size={15}
                      color="#9A1B17"
                    />
                    <Text style={styles.aiScaleText}>
                      {isManualScaleEdited
                        ? "Skala disesuaikan manual"
                        : `${aiScaleEstimate.scaleSummary} (bisa diedit)`}
                    </Text>
                  </View>
                  {isManualScaleEdited && (
                    <TouchableOpacity
                      onPress={() => applyAiScaleValues(aiScaleEstimate)}
                      activeOpacity={0.75}
                    >
                      <Text style={styles.aiScaleResetText}>Pakai AI</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ) : scaleErrorNote ? (
                <View style={styles.aiScaleRow}>
                  <Ionicons name="information-circle-outline" size={16} color="#9A1B17" />
                  <Text style={styles.aiScaleText}>{scaleErrorNote}</Text>
                </View>
              ) : null}
            </View>
          )}

          {/* Feedback Khusus Mode Bisnis Jika AI Mendeteksi Hanya Sedikit Buah (1-3 buah) */}
          {capturedPhoto &&
            selectedMode === "Bisnis" &&
            aiScaleEstimate &&
            aiScaleEstimate.estimatedCount > 0 &&
            aiScaleEstimate.estimatedCount <= 3 && (
              <View
                style={{
                  width: "100%",
                  backgroundColor: "#FFF6E5",
                  borderWidth: 1,
                  borderColor: "#F2D096",
                  borderRadius: 12,
                  padding: 10,
                  marginBottom: 12,
                  gap: 6,
                }}
              >
                <Text style={{ fontSize: 11.5, color: "#7A4A00", lineHeight: 16, fontFamily: "Poppins_400Regular" }}>
                  AI mendeteksi hanya ~{aiScaleEstimate.estimatedCount} buah (bukan
                  skala krat/palet besar). Anda bisa beralih ke Mode Pribadi atau
                  tetap lanjut di Mode Bisnis memakai opsi Berat / Jumlah di bawah.
                </Text>
                <TouchableOpacity
                  onPress={() => setSelectedMode("Pribadi")}
                  activeOpacity={0.8}
                  style={{
                    alignSelf: "flex-start",
                    backgroundColor: "#C8201B",
                    paddingVertical: 5,
                    paddingHorizontal: 12,
                    borderRadius: 14,
                  }}
                >
                  <Text style={{ color: "#FFFFFF", fontSize: 11, fontWeight: "700", fontFamily: "Poppins_700Bold" }}>
                    Pindah ke Mode Pribadi
                  </Text>
                </TouchableOpacity>
              </View>
            )}

          {/* Input Dinamis Berdasarkan Mode Sesuai Figma */}
          {selectedMode === "Bisnis" && (
            <View style={{ width: "100%" }}>
              <View style={styles.inputToggleRow}>
                <TouchableOpacity
                  style={[
                    styles.inputTogglePill,
                    inputTypeBisnis === "dimensi" && styles.inputTogglePillActive,
                  ]}
                  onPress={() => setInputTypeBisnis("dimensi")}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.inputToggleText,
                      inputTypeBisnis === "dimensi" && styles.inputToggleTextActive,
                    ]}
                  >
                    Dimensi Krat (P×L×T)
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.inputTogglePill,
                    inputTypeBisnis === "satuan" && styles.inputTogglePillActive,
                  ]}
                  onPress={() => setInputTypeBisnis("satuan")}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.inputToggleText,
                      inputTypeBisnis === "satuan" && styles.inputToggleTextActive,
                    ]}
                  >
                    Berat / Jumlah Buah
                  </Text>
                </TouchableOpacity>
              </View>

              {inputTypeBisnis === "satuan" ? (
                <View style={{ gap: 8, marginBottom: 10 }}>
                  <TextInput
                    style={styles.weightInput}
                    placeholder="Jumlah buah (cth: 3)"
                    placeholderTextColor="#A0A0A0"
                    keyboardType="numeric"
                    value={jumlahBuah}
                    maxLength={4}
                    onChangeText={(t) => {
                      manualEditedRef.current = true;
                      setIsManualScaleEdited(true);
                      setJumlahBuah(t.replace(/[^0-9]/g, ""));
                    }}
                  />
                  <TextInput
                    style={styles.weightInput}
                    placeholder="Estimasi berat (cth: 500g atau 2kg)"
                    placeholderTextColor="#A0A0A0"
                    value={berat}
                    maxLength={15}
                    onChangeText={(t) => {
                      manualEditedRef.current = true;
                      setIsManualScaleEdited(true);
                      setBerat(t.replace(/[^0-9.gGkKrRaAmMsS\s]/g, ""));
                    }}
                  />
                </View>
              ) : (
                <View style={styles.dimensionRow}>
              <View style={styles.dimensionCol}>
                <Text style={styles.inputLabel}>Panjang</Text>
                <TextInput
                  style={styles.dimensionInput}
                  placeholder="cm"
                  placeholderTextColor="#A0A0A0"
                  keyboardType="numeric"
                  value={panjang}
                  maxLength={6}
                  onChangeText={(t) => {
                    manualEditedRef.current = true;
                    setIsManualScaleEdited(true);
                    setPanjang(t.replace(/[^0-9.]/g, ""));
                  }}
                />
              </View>

              <View style={styles.dimensionCol}>
                <Text style={styles.inputLabel}>Lebar</Text>
                <TextInput
                  style={styles.dimensionInput}
                  placeholder="cm"
                  placeholderTextColor="#A0A0A0"
                  keyboardType="numeric"
                  value={lebar}
                  maxLength={6}
                  onChangeText={(t) => {
                    manualEditedRef.current = true;
                    setIsManualScaleEdited(true);
                    setLebar(t.replace(/[^0-9.]/g, ""));
                  }}
                />
              </View>

              <View style={styles.dimensionCol}>
                <Text style={styles.inputLabel}>Tinggi</Text>
                <TextInput
                  style={styles.dimensionInput}
                  placeholder="cm"
                  placeholderTextColor="#A0A0A0"
                  keyboardType="numeric"
                  value={tinggi}
                  maxLength={6}
                  onChangeText={(t) => {
                    manualEditedRef.current = true;
                    setIsManualScaleEdited(true);
                    setTinggi(t.replace(/[^0-9.]/g, ""));
                  }}
                />
              </View>
            </View>
              )}
            </View>
          )}

          {selectedMode === "Pribadi" && (
            <View style={styles.weightContainer}>
              {/* Toggle: Jumlah Buah vs Berat */}
              <View style={styles.inputToggleRow}>
                <TouchableOpacity
                  style={[
                    styles.inputTogglePill,
                    inputTypePribadi === "jumlah" && styles.inputTogglePillActive,
                  ]}
                  onPress={() => setInputTypePribadi("jumlah")}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons
                    name="fruit-cherries"
                    size={14}
                    color={inputTypePribadi === "jumlah" ? "#9A1B17" : "#A0A0A0"}
                  />
                  <Text
                    style={[
                      styles.inputToggleText,
                      inputTypePribadi === "jumlah" && styles.inputToggleTextActive,
                    ]}
                  >
                    Jumlah Buah
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.inputTogglePill,
                    inputTypePribadi === "berat" && styles.inputTogglePillActive,
                  ]}
                  onPress={() => setInputTypePribadi("berat")}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons
                    name="weight-gram"
                    size={14}
                    color={inputTypePribadi === "berat" ? "#9A1B17" : "#A0A0A0"}
                  />
                  <Text
                    style={[
                      styles.inputToggleText,
                      inputTypePribadi === "berat" && styles.inputToggleTextActive,
                    ]}
                  >
                    Berat
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Input Jumlah Buah */}
              {inputTypePribadi === "jumlah" && (
                <View>
                  <Text style={styles.inputLabel}>Berapa buah yang dimiliki?</Text>
                  <View style={styles.quantityChipsRow}>
                    {["1", "2", "3", "5", "10"].map((qty) => (
                      <TouchableOpacity
                        key={qty}
                        style={[
                          styles.quantityChip,
                          jumlahBuah === qty && styles.quantityChipActive,
                        ]}
                        onPress={() => {
                          manualEditedRef.current = true;
                          setIsManualScaleEdited(true);
                          setJumlahBuah(jumlahBuah === qty ? "" : qty);
                        }}
                        activeOpacity={0.8}
                      >
                        <Text
                          style={[
                            styles.quantityChipText,
                            jumlahBuah === qty && styles.quantityChipTextActive,
                          ]}
                        >
                          {qty} buah
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TextInput
                    style={styles.weightInput}
                    placeholder="Atau ketik jumlah lain..."
                    placeholderTextColor="#A0A0A0"
                    keyboardType="numeric"
                    value={jumlahBuah}
                    maxLength={4}
                    onChangeText={(t) => {
                      manualEditedRef.current = true;
                      setIsManualScaleEdited(true);
                      setJumlahBuah(t.replace(/[^0-9]/g, ""));
                    }}
                  />
                </View>
              )}

              {/* Input Berat */}
              {inputTypePribadi === "berat" && (
                <View>
                  <Text style={styles.inputLabel}>Estimasi berat buah</Text>
                  <View style={styles.quantityChipsRow}>
                    {["100g", "250g", "500g", "1kg", "2kg"].map((w) => (
                      <TouchableOpacity
                        key={w}
                        style={[
                          styles.quantityChip,
                          berat === w && styles.quantityChipActive,
                        ]}
                        onPress={() => {
                          manualEditedRef.current = true;
                          setIsManualScaleEdited(true);
                          setBerat(berat === w ? "" : w);
                        }}
                        activeOpacity={0.8}
                      >
                        <Text
                          style={[
                            styles.quantityChipText,
                            berat === w && styles.quantityChipTextActive,
                          ]}
                        >
                          {w}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TextInput
                    style={styles.weightInput}
                    placeholder="Atau ketik berat lain (cth: 300 gram)"
                    placeholderTextColor="#A0A0A0"
                    value={berat}
                    maxLength={15}
                    onChangeText={(t) => {
                      manualEditedRef.current = true;
                      setIsManualScaleEdited(true);
                      setBerat(t.replace(/[^0-9.gGkKrRaAmMsS\s]/g, ""));
                    }}
                  />
                </View>
              )}
            </View>
          )}

          {/* Tombol Eksekusi Analisis AI */}
          {capturedPhoto && selectedMode && (
            <TouchableOpacity
              style={styles.analyzeButton}
              onPress={handleAnalyzePhoto}
              disabled={isProcessing}
              activeOpacity={0.85}
            >
              {isProcessing ? (
                <View style={styles.processingRow}>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                  <Text style={styles.analyzeButtonText}>
                    Menganalisis Buah...
                  </Text>
                </View>
              ) : (
                <Text style={styles.analyzeButtonText}>
                  Analisis Kesegaran Buah
                </Text>
              )}
            </TouchableOpacity>
          )}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  aiScaleBanner: {
    width: "100%",
    backgroundColor: "#FFF2F2",
    borderWidth: 1,
    borderColor: "#F2C6C5",
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  aiScaleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flex: 1,
  },
  aiScaleRowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  aiScaleText: {
    fontSize: 11.5,
    fontFamily: "Poppins_600SemiBold",
    fontWeight: "600",
    color: "#7A1815",
    flexShrink: 1,
  },
  aiScaleResetText: {
    fontSize: 11.5,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
    color: "#C8201B",
    textDecorationLine: "underline",
  },
  root: {
    flex: 1,
    backgroundColor: "#1C1C1E",
  },
  permissionContainer: {
    flex: 1,
    backgroundColor: "#FFFBFB",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 28,
  },
  permissionTitle: {
    fontSize: 18,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
    color: "#9A1B17",
    marginTop: 14,
    marginBottom: 8,
  },
  permissionDesc: {
    fontSize: 13.5,
    fontFamily: "Poppins_400Regular",
    color: "#555555",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 22,
  },
  permissionButton: {
    backgroundColor: "#C8201B",
    paddingVertical: 12,
    paddingHorizontal: 28,
    borderRadius: 24,
    marginBottom: 12,
  },
  permissionButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
  },
  galleryFallbackBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  galleryFallbackText: {
    color: "#9A1B17",
    fontSize: 13,
    fontFamily: "Poppins_600SemiBold",
    fontWeight: "600",
    textDecorationLine: "underline",
  },

  /* Kamera Atas */
  cameraSection: {
    height: "47%",
    width: "100%",
    position: "relative",
    backgroundColor: "#000000",
  },
  camera: {
    flex: 1,
  },
  cameraOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.28)",
    paddingTop: Platform.OS === "ios" ? 50 : 32,
    paddingHorizontal: 18,
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  iconCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: "center",
    alignItems: "center",
  },
  centerGuide: {
    alignItems: "center",
    marginTop: 10,
  },
  scanTitle: {
    fontSize: 18,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
    color: "#FFFFFF",
    marginBottom: 4,
  },
  scanSubtitle: {
    fontSize: 12.5,
    fontFamily: "Poppins_400Regular",
    color: "#F2F2F7",
    marginBottom: 18,
  },
  viewfinderFrame: {
    width: 110,
    height: 96,
    justifyContent: "center",
    alignItems: "center",
  },

  /* Bottom Sheet Putih */
  bottomSheet: {
    flex: 1,
    backgroundColor: "#FFFBFB",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    marginTop: -24,
    paddingTop: 36,
    paddingHorizontal: 20,
    position: "relative",
  },
  shutterButton: {
    position: "absolute",
    top: -32,
    alignSelf: "center",
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#C8201B",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 20,
    elevation: 8,
    shadowColor: "#9A1B17",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
  },
  galleryMiniBtn: {
    position: "absolute",
    top: 12,
    left: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#FCE8E8",
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 14,
    zIndex: 15,
  },
  galleryMiniText: {
    fontSize: 11,
    fontFamily: "Poppins_600SemiBold",
    fontWeight: "600",
    color: "#9A1B17",
  },
  retakeBtn: {
    position: "absolute",
    top: 12,
    right: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    zIndex: 15,
  },
  retakeText: {
    fontSize: 11,
    fontFamily: "Poppins_600SemiBold",
    fontWeight: "600",
    color: "#1C1C1E",
  },
  sheetScroll: {
    flex: 1,
    marginTop: 6,
  },
  sheetScrollContent: {
    paddingBottom: 115,
  },
  previewWrapper: {
    width: "100%",
    height: 155,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#F2EAEA",
    marginBottom: 16,
  },
  previewImage: {
    width: "100%",
    height: "100%",
  },
  emptyPreviewBox: {
    width: "100%",
    height: 140,
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#E0CACA",
    backgroundColor: "#FCE8E8",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
    marginBottom: 16,
  },
  emptyPreviewText: {
    fontSize: 12,
    fontFamily: "Poppins_400Regular",
    color: "#9A1B17",
    textAlign: "center",
    marginTop: 8,
    lineHeight: 17,
  },

  /* Mode Bisnis / Pribadi */
  modeQuestion: {
    fontSize: 13.5,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
    color: "#1C1C1E",
    marginBottom: 10,
  },
  modeRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 14,
  },
  modePill: {
    flex: 1,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: "#E5DADA",
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
  },
  modePillActive: {
    borderColor: "#9A1B17",
    backgroundColor: "#FFF5F5",
  },
  modePillText: {
    fontSize: 12.5,
    fontFamily: "Poppins_600SemiBold",
    fontWeight: "600",
    color: "#A0A0A0",
  },
  modePillTextActive: {
    color: "#9A1B17",
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
  },

  /* Input Dimensi & Berat */
  dimensionRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 16,
  },
  dimensionCol: {
    flex: 1,
  },
  inputLabel: {
    fontSize: 12,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
    color: "#1C1C1E",
    marginBottom: 6,
  },
  dimensionInput: {
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: "#E5DADA",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 14,
    fontSize: 12.5,
    fontFamily: "Poppins_400Regular",
    color: "#1C1C1E",
    ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : {}),
  },
  weightContainer: {
    marginBottom: 16,
  },
  weightInput: {
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E5DADA",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    fontSize: 12.5,
    fontFamily: "Poppins_400Regular",
    color: "#1C1C1E",
    ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : {}),
  },

  /* Toggle Jumlah/Berat */
  inputToggleRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 12,
  },
  inputTogglePill: {
    flex: 1,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: "#E5DADA",
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 5,
  },
  inputTogglePillActive: {
    borderColor: "#9A1B17",
    backgroundColor: "#FFF5F5",
  },
  inputToggleText: {
    fontSize: 11.5,
    fontFamily: "Poppins_600SemiBold",
    fontWeight: "600",
    color: "#A0A0A0",
  },
  inputToggleTextActive: {
    color: "#9A1B17",
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
  },
  quantityChipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 10,
  },
  quantityChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E5DADA",
    backgroundColor: "#FFFFFF",
  },
  quantityChipActive: {
    borderColor: "#9A1B17",
    backgroundColor: "#FFF0F0",
  },
  quantityChipText: {
    fontSize: 12,
    fontFamily: "Poppins_600SemiBold",
    fontWeight: "600",
    color: "#A0A0A0",
  },
  quantityChipTextActive: {
    color: "#9A1B17",
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
  },

  /* Tombol Analisis */
  analyzeButton: {
    backgroundColor: "#C8201B",
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 4,
  },
  processingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  analyzeButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
  },
});
