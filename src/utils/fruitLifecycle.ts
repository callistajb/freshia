/**
 * fruitLifecycle.ts
 * =================
 * Mesin siklus hidup buah dinamis (Unripe -> Ripe -> Overripe -> Spoiled/Eco-Action).
 * Menghitung countdown otomatis dari tanggal scan hingga hari ini (atau hari simulasi),
 * sekaligus memperbarui rekomendasi resep / aksi zero-waste sesuai fase buah saat ini.
 */

export type RipenessStage = "unripe" | "ripe" | "overripe" | "spoiled";

export interface LifecycleRecipe {
  title: string;
  subtitle: string;
  tag: string;
  isEcoAction?: boolean;
}

export interface LifecycleInput {
  fruitName: string;
  freshnessPercentage: number;
  rawShelfLife?: string;
  ripenessStage?: string;
  daysToRipe?: number;
  daysToSpoil?: number;
  scanTimestampMs?: number;
  /** Opsional untuk simulasi demo di halaman Result (default 0 = waktu nyata hari ini) */
  simulatedExtraDays?: number;
}

export interface LifecycleState {
  stage: RipenessStage;
  stageLabel: string;
  stageColor: string;
  stageBg: string;
  countdownTitle: string;
  countdownText: string;
  nextTransitionNote: string;
  daysToRipeRemaining: number;
  daysToSpoilRemaining: number;
  elapsedDays: number;
  isExpired: boolean;
  /** Timestamp target (ms) untuk live ticking countdown (Hari : Jam : Menit : Detik) */
  targetTimestampMs: number;
  recipes: LifecycleRecipe[];
}

export interface CountdownParts {
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
  compactText: string;
  isZero: boolean;
}

export function getCountdownParts(
  targetTimestampMs: number,
  nowMs: number = Date.now(),
): CountdownParts {
  const diffMs = Math.max(0, targetTimestampMs - nowMs);
  if (diffMs <= 0) {
    return {
      days: "00",
      hours: "00",
      minutes: "00",
      seconds: "00",
      compactText: "00h : 00j : 00m : 00d",
      isZero: true,
    };
  }
  const totalSec = Math.floor(diffMs / 1000);
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (v: number) => String(v).padStart(2, "0");
  return {
    days: pad(d),
    hours: pad(h),
    minutes: pad(m),
    seconds: pad(s),
    compactText: `${pad(d)}h : ${pad(h)}j : ${pad(m)}m : ${pad(s)}d`,
    isZero: false,
  };
}

function parseDaysFromText(raw?: string): number | null {
  if (!raw) return null;
  const lower = raw.toLowerCase();
  if (lower.includes("hari ini") || lower.includes("segera")) return 1;
  const match = lower.match(/(\d+)/);
  return match ? parseInt(match[1], 10) : null;
}

function getCalendarElapsedDays(scanTimestampMs?: number): number {
  if (!scanTimestampMs || Number.isNaN(scanTimestampMs)) return 0;
  const now = new Date();
  const scanDate = new Date(scanTimestampMs);
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();
  const startOfScan = new Date(
    scanDate.getFullYear(),
    scanDate.getMonth(),
    scanDate.getDate(),
  ).getTime();
  return Math.max(
    0,
    Math.floor((startOfToday - startOfScan) / (1000 * 60 * 60 * 24)),
  );
}

function normalizeStage(
  rawStage?: string,
  freshnessPercentage = 70,
  daysToRipe = 0,
  daysToSpoil = 3,
): RipenessStage {
  const s = (rawStage || "").toLowerCase().trim();
  if (s === "unripe" || s.includes("mentah") || s.includes("belum matang")) {
    return "unripe";
  }
  if (s === "spoiled" || s.includes("busuk") || s.includes("expired")) {
    return "spoiled";
  }
  if (s === "overripe" || s.includes("hampir") || s.includes("terlalu matang")) {
    return "overripe";
  }
  if (s === "ripe" || s.includes("matang")) {
    return "ripe";
  }
  if (daysToRipe > 0) return "unripe";
  if (freshnessPercentage <= 15 || daysToSpoil <= 0) return "spoiled";
  if (freshnessPercentage < 45 || daysToSpoil <= 1) return "overripe";
  return "ripe";
}

function buildStageRecipes(
  fruitName: string,
  stage: RipenessStage,
): LifecycleRecipe[] {
  const cleanFruit =
    fruitName && fruitName.toLowerCase() !== "buah" ? fruitName : "Buah";

  if (stage === "unripe") {
    return [
      {
        title: `Rujak & Asinan ${cleanFruit} Mengkal`,
        subtitle: `Tekstur ${cleanFruit.toLowerCase()} yang masih renyah dan asam segar sangat cocok dijadikan rujak bumbu kacang atau asinan dingin.`,
        tag: "Resep Buah Mentah",
      },
      {
        title: `Tips Pemeraman Alami ${cleanFruit}`,
        subtitle: `Simpan di suhu ruang dalam kantong kertas bersama apel/pisang matang untuk mempercepat pematangan merata tanpa memar.`,
        tag: "Panduan Pematangan",
      },
    ];
  }

  if (stage === "ripe") {
    return [
      {
        title: `Salad ${cleanFruit} Segar & Yogurt`,
        subtitle: `Kadar vitamin dan rasa manis alami sedang optimal — potong dadu lalu sajikan dingin dengan madu dan yogurt.`,
        tag: "Resep Matang Optimal",
      },
      {
        title: `Jus & Infused Water ${cleanFruit}`,
        subtitle: `Blender dengan sedikit es batu atau rendam irisan ${cleanFruit.toLowerCase()} dalam air mineral dingin sebagai minuman sehat.`,
        tag: "Olahan Segar",
      },
    ];
  }

  if (stage === "overripe") {
    return [
      {
        title: `Bolu Kukus / Pancake ${cleanFruit} Zero-Waste`,
        subtitle: `Buah terlalu matang memiliki rasa manis alami tinggi — haluskan daging ${cleanFruit.toLowerCase()} ke adonan kue agar tidak terbuang.`,
        tag: "Penyelamatan Zero-Waste",
      },
      {
        title: `Smoothie & Selai ${cleanFruit} Homemade`,
        subtitle: `Blender bersama susu dingin untuk smoothie, atau masak dengan sedikit gula & perasan lemon menjadi selai tahan lama.`,
        tag: "Segera Olah Hari Ini",
      },
    ];
  }

  // Stage 4: Spoiled / Melewati Masa Layak Makan -> Eco-Action Zero-Waste
  return [
    {
      title: `Eco-Enzyme Serbaguna (Rasio 3:1:10)`,
      subtitle: `Jangan dikonsumsi. Fermentasi 3 bagian sisa ${cleanFruit.toLowerCase()}, 1 bagian gula merah, dan 10 bagian air dalam wadah tertutup (3 bulan) menjadi cairan pembersih & pupuk alami.`,
      tag: "Eco-Action #1",
      isEcoAction: true,
    },
    {
      title: `Pupuk Kompos / POC (Pupuk Organik Cair)`,
      subtitle: `Cacah kecil sisa ${cleanFruit.toLowerCase()} dan masukkan ke komposter rumah atau lubang biopori untuk menyuburkan tanaman tanpa mencemari TPA.`,
      tag: "Eco-Action #2",
      isEcoAction: true,
    },
    {
      title: `Pakan Maggot BSF / Bank Sampah Organik`,
      subtitle: `Pisahkan dari kemasan plastik lalu salurkan ke bank sampah organik atau peternak maggot BSF terdekat untuk daur ulang protein alami.`,
      tag: "Eco-Action #3",
      isEcoAction: true,
    },
  ];
}

/**
 * Mengevaluasi fase siklus hidup buah secara dinamis berdasarkan tanggal scan + parameter AI.
 */
export function evaluateFruitLifecycle(input: LifecycleInput): LifecycleState {
  const baseElapsed = getCalendarElapsedDays(input.scanTimestampMs);
  const extraDays = Math.max(0, Math.floor(input.simulatedExtraDays ?? 0));
  const elapsedDays = baseElapsed + extraDays;

  const parsedShelf = parseDaysFromText(input.rawShelfLife);
  const initialStage = normalizeStage(
    input.ripenessStage,
    input.freshnessPercentage,
    input.daysToRipe ?? 0,
    input.daysToSpoil ?? parsedShelf ?? 3,
  );

  let initialDaysToRipe =
    typeof input.daysToRipe === "number" && !Number.isNaN(input.daysToRipe)
      ? Math.max(0, Math.round(input.daysToRipe))
      : initialStage === "unripe"
        ? 2
        : 0;

  let initialDaysToSpoil =
    typeof input.daysToSpoil === "number" && !Number.isNaN(input.daysToSpoil)
      ? Math.max(0, Math.round(input.daysToSpoil))
      : parsedShelf !== null
        ? parsedShelf
        : initialStage === "spoiled"
          ? 0
          : initialStage === "overripe"
            ? 1
            : initialStage === "unripe"
              ? initialDaysToRipe + 4
              : 4;

  // Pastikan buah mentah selalu punya masa layak makan setelah matang
  if (initialStage === "unripe") {
    if (initialDaysToRipe <= 0) initialDaysToRipe = 2;
    if (initialDaysToSpoil <= initialDaysToRipe) {
      initialDaysToSpoil = initialDaysToRipe + 3;
    }
  }

  const daysToRipeRemaining = Math.max(0, initialDaysToRipe - elapsedDays);
  const daysToSpoilRemaining = Math.max(0, initialDaysToSpoil - elapsedDays);

  let currentStage: RipenessStage;
  if (initialStage === "spoiled" || elapsedDays >= initialDaysToSpoil) {
    currentStage = "spoiled";
  } else if (daysToRipeRemaining > 0) {
    currentStage = "unripe";
  } else if (daysToSpoilRemaining <= 1) {
    currentStage = "overripe";
  } else {
    currentStage = "ripe";
  }

  const recipes = buildStageRecipes(input.fruitName, currentStage);
  const baseScanMs =
    input.scanTimestampMs && !Number.isNaN(input.scanTimestampMs)
      ? input.scanTimestampMs
      : Date.now();
  const DAY_MS = 24 * 60 * 60 * 1000;
  const simOffsetMs = extraDays * DAY_MS;

  if (currentStage === "unripe") {
    const edibleAfterRipe = Math.max(1, initialDaysToSpoil - initialDaysToRipe);
    return {
      stage: "unripe",
      stageLabel: "Belum Matang (Mentah)",
      stageColor: "#5D8A1E",
      stageBg: "#ECF6DC",
      countdownTitle: "Estimasi Menuju Matang",
      countdownText: `Matang dalam ${daysToRipeRemaining} hari lagi`,
      nextTransitionNote: `Setelah matang, buah diperkirakan layak makan sekitar ${edibleAfterRipe} hari sebelum masuk fase terlalu matang.`,
      daysToRipeRemaining,
      daysToSpoilRemaining,
      elapsedDays,
      isExpired: false,
      targetTimestampMs: baseScanMs + initialDaysToRipe * DAY_MS - simOffsetMs,
      recipes,
    };
  }

  if (currentStage === "ripe") {
    return {
      stage: "ripe",
      stageLabel: "Matang Optimal — Siap Santap",
      stageColor: "#2E9E47",
      stageBg: "#DCF8E1",
      countdownTitle: "Sisa Masa Layak Makan",
      countdownText: `Layak makan ${daysToSpoilRemaining} hari lagi`,
      nextTransitionNote: `Buah berada pada puncak kesegaran. Akan masuk fase harus segera diolah dalam ${Math.max(1, daysToSpoilRemaining - 1)} hari.`,
      daysToRipeRemaining: 0,
      daysToSpoilRemaining,
      elapsedDays,
      isExpired: false,
      targetTimestampMs: baseScanMs + initialDaysToSpoil * DAY_MS - simOffsetMs,
      recipes,
    };
  }

  if (currentStage === "overripe") {
    return {
      stage: "overripe",
      stageLabel: "Hampir Busuk — Segera Olah",
      stageColor: "#C86400",
      stageBg: "#FFF0D6",
      countdownTitle: "Batas Akhir Layak Makan",
      countdownText: "Hari ini terakhir — segera olah (< 1 hari)",
      nextTransitionNote:
        "Resep otomatis diubah ke olahan penyelamatan zero-waste (kue, smoothie, selai) agar buah tidak terbuang besok.",
      daysToRipeRemaining: 0,
      daysToSpoilRemaining: 1,
      elapsedDays,
      isExpired: false,
      targetTimestampMs: Math.max(
        Date.now() + 3600_000,
        baseScanMs + initialDaysToSpoil * DAY_MS - simOffsetMs,
      ),
      recipes,
    };
  }

  const overdueDays = Math.max(0, elapsedDays - initialDaysToSpoil);
  return {
    stage: "spoiled",
    stageLabel: "Melewati Masa Layak Makan",
    stageColor: "#9A1B17",
    stageBg: "#FCE0E0",
    countdownTitle: "Status Masa Simpan",
    countdownText:
      overdueDays === 0
        ? "Masa layak makan habis hari ini"
        : `Lewat masa layak makan (${overdueDays} hari lalu)`,
    nextTransitionNote:
      "Jangan dikonsumsi demi keamanan pangan. Resep diganti otomatis dengan panduan Eco-Action (Eco-Enzyme & Kompos).",
    daysToRipeRemaining: 0,
    daysToSpoilRemaining: 0,
    elapsedDays,
    isExpired: true,
    targetTimestampMs: 0,
    recipes,
  };
}
