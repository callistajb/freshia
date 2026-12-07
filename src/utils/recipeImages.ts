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

const CACHE_KEY = "@freshia_recipe_photo_cache_v1";
const memoryPhotoCache = new Map<string, string | null>();
const inflightRequests = new Map<string, Promise<string | null>>();
let storageHydrated = false;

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
 * Menerjemahkan judul resep Bahasa Indonesia + nama buah ke query pencarian foto kuliner akurat.
 */
export function buildRecipePhotoQuery(
  title: string,
  fruitName?: string,
  kategori?: string,
): string {
  const combined = `${title || ""} ${fruitName || ""}`.toLowerCase();

  let fruitEn = "";
  for (const [id, en] of FRUIT_EN_MAP) {
    if (combined.includes(id)) {
      fruitEn = en;
      break;
    }
  }

  let dishEn = kategori === "minuman" ? "fruit juice drink" : "fruit dessert";
  if (combined.includes("smoothie") || combined.includes("shake") || combined.includes("lassi")) {
    dishEn = "smoothie";
  } else if (combined.includes("infused") || combined.includes("detox")) {
    dishEn = "infused water";
  } else if (combined.includes("jus") || combined.includes("juice") || combined.includes("mocktail") || combined.includes("es ")) {
    dishEn = "juice glass";
  } else if (combined.includes("salad") || combined.includes("rujak") || combined.includes("asinan")) {
    dishEn = "fruit salad";
  } else if (combined.includes("selai") || combined.includes("jam") || combined.includes("marmalade")) {
    dishEn = "jam";
  } else if (combined.includes("oat") || combined.includes("granola") || combined.includes("parfait")) {
    dishEn = "overnight oats";
  } else if (combined.includes("pancake") || combined.includes("waffle")) {
    dishEn = "pancake";
  } else if (combined.includes("pai") || combined.includes("pie") || combined.includes("tart")) {
    dishEn = "pie";
  } else if (combined.includes("bolu") || combined.includes("bread") || combined.includes("roti") || combined.includes("kue") || combined.includes("cake") || combined.includes("muffin")) {
    dishEn = fruitEn === "banana" ? "banana bread" : "cake";
  } else if (combined.includes("puding") || combined.includes("pudding") || combined.includes("sorbet") || combined.includes("mousse")) {
    dishEn = "pudding";
  }

  if (dishEn === "banana bread") return "banana bread";
  return `${fruitEn ? `${fruitEn} ` : ""}${dishEn}`.trim();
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
      if (typeof v === "string" && count < 100) {
        obj[k] = v;
        count++;
      }
    }
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(obj));
  } catch {}
}

/**
 * Mencari foto online yang sesuai dengan nama menu & buahnya melalui Wikimedia Commons API
 * (gratis tanpa API key, di-cache di memori & AsyncStorage, otomatis fallback ke foto lokal saat offline).
 */
export async function fetchOnlineRecipePhoto(
  title: string,
  fruitName?: string,
  kategori?: string,
): Promise<string | null> {
  const query = buildRecipePhotoQuery(title, fruitName, kategori);
  await hydrateCacheFromStorage();

  if (memoryPhotoCache.has(query)) {
    return memoryPhotoCache.get(query) ?? null;
  }

  if (
    Platform.OS === "web" &&
    typeof navigator !== "undefined" &&
    navigator.onLine === false
  ) {
    return null;
  }

  const existing = inflightRequests.get(query);
  if (existing) return existing;

  const task = (async () => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    try {
      const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=5&prop=imageinfo&iiprop=url|mime&iiurlwidth=480&format=json&origin=*&gsrsearch=${encodeURIComponent(`${query} filetype:bitmap`)}`;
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

      const foundUrl: string | null = matched?.imageinfo?.[0]?.thumburl || null;
      memoryPhotoCache.set(query, foundUrl);
      if (foundUrl) {
        void persistCacheToStorage();
      }
      return foundUrl;
    } catch {
      return null;
    } finally {
      clearTimeout(timeoutId);
      inflightRequests.delete(query);
    }
  })();

  inflightRequests.set(query, task);
  return task;
}
