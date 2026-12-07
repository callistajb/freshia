import AsyncStorage from "@react-native-async-storage/async-storage";
import { ImageSourcePropType, Platform } from "react-native";

const RECIPE_MENU_IMAGES = {
  smoothie: require("../../assets/images/recipes/smoothie.jpg"),
  juice: require("../../assets/images/recipes/juice.jpg"),
  infusedWater: require("../../assets/images/recipes/infused-water.jpg"),
  jam: require("../../assets/images/recipes/jam.jpg"),
  overnightOats: require("../../assets/images/recipes/overnight-oats.jpg"),
  fruitSalad: require("../../assets/images/recipes/fruit-salad.jpg"),
  cake: require("../../assets/images/recipes/cake.jpg"),
  pudding: require("../../assets/images/recipes/pudding.jpg"),
};

const CACHE_KEY = "@freshia_recipe_photo_cache_v2";
const memoryPhotoCache = new Map<string, string | null>();
const inflightRequests = new Map<string, Promise<string | null>>();
let storageHydrated = false;

// Antrean konkurensi (maks 3 request bersamaan) agar 36 kartu resep tidak memicu HTTP 429 rate-limit
const MAX_CONCURRENT = 3;
let activeCount = 0;
const waitQueue: (() => void)[] = [];

async function runWithConcurrencyLimit<T>(fn: () => Promise<T>): Promise<T> {
  if (activeCount >= MAX_CONCURRENT) {
    await new Promise<void>((resolve) => waitQueue.push(resolve));
  }
  activeCount++;
  try {
    return await fn();
  } finally {
    activeCount--;
    const next = waitQueue.shift();
    if (next) next();
  }
}

const FRUIT_EN_MAP: [string, string][] = [
  ["buah naga", "dragon fruit"],
  ["pisang", "banana"],
  ["apel", "apple"],
  ["mangga", "mango"],
  ["jeruk", "orange"],
  ["alpukat", "avocado"],
  ["stroberi", "strawberry"],
  ["strawberry", "strawberry"],
  ["semangka", "watermelon"],
  ["pepaya", "papaya"],
  ["anggur", "grape"],
  ["melon", "melon"],
  ["nanas", "pineapple"],
  ["jambu", "guava"],
  ["kiwi", "kiwi"],
  ["lemon", "lemon"],
  ["pir", "pear"],
  ["delima", "pomegranate"],
  ["blueberry", "blueberry"],
];

/**
 * Mengembalikan foto makanan/minuman lokal (offline-ready) yang sesuai judul menu resep.
 */
export function getRecipeMenuImage(
  title: string,
  kategori?: "makanan" | "minuman" | string,
): ImageSourcePropType {
  const t = (title || "").toLowerCase();

  if (
    t.includes("infused") ||
    t.includes("detox") ||
    t.includes("mint") ||
    t.includes("teh") ||
    t.includes("tea")
  ) {
    return RECIPE_MENU_IMAGES.infusedWater;
  }

  if (
    t.includes("smoothie") ||
    t.includes("milkshake") ||
    t.includes("shake") ||
    t.includes("lassi")
  ) {
    return RECIPE_MENU_IMAGES.smoothie;
  }

  if (
    t.includes("jus") ||
    t.includes("juice") ||
    t.includes("es ") ||
    t.includes("sirup") ||
    t.includes("mocktail") ||
    t.includes("punch")
  ) {
    return RECIPE_MENU_IMAGES.juice;
  }

  if (
    t.includes("salad") ||
    t.includes("rujak") ||
    t.includes("asinan") ||
    t.includes("sup buah") ||
    t.includes("cocktail")
  ) {
    return RECIPE_MENU_IMAGES.fruitSalad;
  }

  if (
    t.includes("oat") ||
    t.includes("granola") ||
    t.includes("chia") ||
    t.includes("muesli") ||
    t.includes("bubur") ||
    t.includes("parfait")
  ) {
    return RECIPE_MENU_IMAGES.overnightOats;
  }

  if (
    t.includes("puding") ||
    t.includes("pudding") ||
    t.includes("agar") ||
    t.includes("jelly") ||
    t.includes("sorbet") ||
    t.includes("mousse") ||
    t.includes("es krim")
  ) {
    return RECIPE_MENU_IMAGES.pudding;
  }

  if (
    t.includes("bolu") ||
    t.includes("kue") ||
    t.includes("cake") ||
    t.includes("roti") ||
    t.includes("bread") ||
    t.includes("pai") ||
    t.includes("pie") ||
    t.includes("muffin") ||
    t.includes("pancake") ||
    t.includes("waffle") ||
    t.includes("brownies") ||
    t.includes("tart") ||
    t.includes("panggang") ||
    t.includes("kukus")
  ) {
    return RECIPE_MENU_IMAGES.cake;
  }

  if (
    t.includes("selai") ||
    t.includes("jam") ||
    t.includes("compote") ||
    t.includes("marmalade")
  ) {
    return RECIPE_MENU_IMAGES.jam;
  }

  return kategori === "minuman"
    ? RECIPE_MENU_IMAGES.juice
    : RECIPE_MENU_IMAGES.fruitSalad;
}

/**
 * Menerjemahkan judul resep Bahasa Indonesia + nama buah ke query pencarian foto kuliner spesifik.
 */
export function buildRecipePhotoQuery(
  title: string,
  fruitName?: string,
  kategori?: string,
): { primary: string; secondary: string } {
  const combined = `${title || ""} ${fruitName || ""}`.toLowerCase();

  let fruitEn = "";
  for (const [id, en] of FRUIT_EN_MAP) {
    if (combined.includes(id)) {
      fruitEn = en;
      break;
    }
  }

  let dishEn = kategori === "minuman" ? "juice drink" : "fruit dessert";
  if (combined.includes("smoothie") || combined.includes("shake") || combined.includes("lassi")) {
    dishEn = "smoothie";
  } else if (combined.includes("infused") || combined.includes("detox")) {
    dishEn = "infused water";
  } else if (combined.includes("jus") || combined.includes("juice") || combined.includes("mocktail") || combined.includes("es ")) {
    dishEn = "juice";
  } else if (combined.includes("salad") || combined.includes("rujak") || combined.includes("asinan")) {
    dishEn = "fruit salad";
  } else if (combined.includes("selai") || combined.includes("jam") || combined.includes("marmalade")) {
    dishEn = fruitEn === "orange" ? "marmalade" : "jam";
  } else if (combined.includes("oat") || combined.includes("granola") || combined.includes("parfait")) {
    dishEn = "oatmeal bowl";
  } else if (combined.includes("pancake") || combined.includes("waffle")) {
    dishEn = "pancake";
  } else if (combined.includes("pai") || combined.includes("pie") || combined.includes("tart")) {
    dishEn = "pie";
  } else if (combined.includes("bolu") || combined.includes("bread") || combined.includes("roti") || combined.includes("kue") || combined.includes("cake") || combined.includes("muffin")) {
    dishEn = fruitEn === "banana" ? "banana bread" : "cake";
  } else if (combined.includes("puding") || combined.includes("pudding") || combined.includes("sorbet") || combined.includes("mousse")) {
    dishEn = "pudding";
  }

  const primary =
    dishEn === "banana bread"
      ? "banana bread"
      : `${fruitEn ? `${fruitEn} ` : ""}${dishEn}`.trim();

  // Query cadangan tetap mempertahankan buah aslinya agar misal "dragon fruit jam" jatuh ke "dragon fruit bowl" bukan selai raspberry
  const secondary = fruitEn
    ? `${fruitEn} ${kategori === "minuman" ? "drink" : "dessert bowl"}`
    : dishEn;

  return { primary, secondary };
}

async function hydrateCacheFromStorage() {
  if (storageHydrated) return;
  storageHydrated = true;
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof v === "string") memoryPhotoCache.set(k, v);
        }
      }
    }
  } catch {}
}

async function persistCacheToStorage() {
  try {
    const obj: Record<string, string> = {};
    let count = 0;
    for (const [k, v] of memoryPhotoCache.entries()) {
      if (typeof v === "string" && count < 120) {
        obj[k] = v;
        count++;
      }
    }
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(obj));
  } catch {}
}

async function searchOpenverse(query: string): Promise<string | null> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5500);
  try {
    const url = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&page_size=5&category=photograph`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const data: any = await res.json();
    const results: any[] = Array.isArray(data?.results) ? data.results : [];
    const hit = results.find((item) => {
      const thumb = item?.thumbnail || item?.url;
      const titleLower = String(item?.title || "").toLowerCase();
      return (
        typeof thumb === "string" &&
        thumb.startsWith("http") &&
        !/(logo|icon|map|diagram|vector|clipart)/i.test(titleLower)
      );
    });
    return hit ? String(hit.thumbnail || hit.url) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function searchWikimedia(query: string): Promise<string | null> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);
  try {
    const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=4&prop=imageinfo&iiprop=url|mime&iiurlwidth=480&format=json&origin=*&gsrsearch=${encodeURIComponent(`${query} filetype:bitmap`)}`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const data: any = await res.json();
    const pages: any[] = Object.values(data?.query?.pages || {});
    const matched = pages.find((p) => {
      const info = p?.imageinfo?.[0];
      const titleLower = String(p?.title || "").toLowerCase();
      return (
        info?.thumburl &&
        /image\/(jpeg|jpg|png|webp)/i.test(String(info.mime || "")) &&
        !/(logo|icon|diagram|map|flag|drawing|vector)/i.test(titleLower)
      );
    });
    return matched?.imageinfo?.[0]?.thumburl || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Mencari foto online spesifik sesuai buah & menu resep:
 * 1. Openverse API (antrean maks 3 concurrent agar bebas 429)
 * 2. Fallback query buah spesifik (mis. "dragon fruit dessert bowl")
 * 3. Fallback Wikimedia Commons
 * 4. Offline fallback ke aset lokal di RecipeImage.tsx
 */
export async function fetchOnlineRecipePhoto(
  title: string,
  fruitName?: string,
  kategori?: string,
): Promise<string | null> {
  const { primary, secondary } = buildRecipePhotoQuery(
    title,
    fruitName,
    kategori,
  );
  await hydrateCacheFromStorage();

  if (memoryPhotoCache.has(primary)) {
    return memoryPhotoCache.get(primary) ?? null;
  }

  if (
    Platform.OS === "web" &&
    typeof navigator !== "undefined" &&
    navigator.onLine === false
  ) {
    return null;
  }

  const existing = inflightRequests.get(primary);
  if (existing) return existing;

  const task = runWithConcurrencyLimit(async () => {
    try {
      let foundUrl = await searchOpenverse(primary);
      if (!foundUrl && secondary !== primary) {
        foundUrl = await searchOpenverse(secondary);
      }
      if (!foundUrl) {
        foundUrl = await searchWikimedia(primary);
      }
      if (foundUrl) {
        memoryPhotoCache.set(primary, foundUrl);
        void persistCacheToStorage();
      }
      return foundUrl;
    } finally {
      inflightRequests.delete(primary);
    }
  });

  inflightRequests.set(primary, task);
  return task;
}
