import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  deleteRecipe,
  getUserSavedRecipes,
  saveRecipe,
} from "../services/firestoreService";

const BOOKMARKS_KEY = "@freshia_saved_recipes_v1";

export interface LocalBookmarkedRecipe {
  id: string;
  firestoreId?: string;
  userId: string;
  title: string;
  subtitle: string;
  fruitName: string;
  prepTime: string;
  difficulty: string;
  calories: string;
  ingredients: string[];
  steps: string[];
  imageUri?: string;
  savedAtMs: number;
}

const makeRecipeKey = (title: string, fruitName: string) =>
  `${title.trim().toLowerCase()}__${fruitName.trim().toLowerCase()}`;

export async function getLocalBookmarks(
  userId?: string | null,
): Promise<LocalBookmarkedRecipe[]> {
  try {
    const raw = await AsyncStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    if (!userId) return parsed;
    return parsed.filter(
      (item: LocalBookmarkedRecipe) =>
        !item.userId || item.userId === userId || item.userId === "offline",
    );
  } catch {
    return [];
  }
}

export async function isRecipeBookmarked(
  userId: string | null,
  title: string,
  fruitName: string,
): Promise<{ saved: boolean; localId?: string; firestoreId?: string }> {
  const local = await getLocalBookmarks(userId);
  const key = makeRecipeKey(title, fruitName);
  const found = local.find((r) => makeRecipeKey(r.title, r.fruitName) === key);
  if (found) {
    return { saved: true, localId: found.id, firestoreId: found.firestoreId };
  }
  return { saved: false };
}

export async function toggleRecipeBookmark(
  userId: string | null,
  recipe: {
    title: string;
    subtitle: string;
    fruitName: string;
    prepTime: string;
    difficulty: string;
    calories: string;
    ingredients: string[];
    steps: string[];
    imageUri?: string;
  },
): Promise<{ saved: boolean; syncedCloud: boolean }> {
  const allLocal = await getLocalBookmarks();
  const key = makeRecipeKey(recipe.title, recipe.fruitName);
  const existingIdx = allLocal.findIndex(
    (r) =>
      makeRecipeKey(r.title, r.fruitName) === key &&
      (!userId || !r.userId || r.userId === userId || r.userId === "offline"),
  );

  // Hapus bookmark jika sudah tersimpan
  if (existingIdx >= 0) {
    const existing = allLocal[existingIdx];
    const updated = allLocal.filter((_, idx) => idx !== existingIdx);
    await AsyncStorage.setItem(BOOKMARKS_KEY, JSON.stringify(updated));

    let syncedCloud = false;
    if (existing.firestoreId && userId) {
      try {
        await deleteRecipe(existing.firestoreId);
        syncedCloud = true;
      } catch {
        // Tetap berhasil hapus secara lokal saat offline
      }
    }
    return { saved: false, syncedCloud };
  }

  // Simpan bookmark ke AsyncStorage terlebih dahulu (100% offline-safe)
  const newEntry: LocalBookmarkedRecipe = {
    id: `bm_${Date.now()}`,
    userId: userId || "offline",
    title: recipe.title,
    subtitle: recipe.subtitle || "",
    fruitName: recipe.fruitName || "Buah",
    prepTime: recipe.prepTime || "15 Menit",
    difficulty: recipe.difficulty || "Mudah",
    calories: recipe.calories || "180 kkal",
    ingredients: Array.isArray(recipe.ingredients) ? recipe.ingredients : [],
    steps: Array.isArray(recipe.steps) ? recipe.steps : [],
    ...(recipe.imageUri ? { imageUri: recipe.imageUri } : {}),
    savedAtMs: Date.now(),
  };

  const nextList = [newEntry, ...allLocal].slice(0, 60);
  await AsyncStorage.setItem(BOOKMARKS_KEY, JSON.stringify(nextList));

  // Sinkronisasi ke Firestore jika sedang online & login
  let syncedCloud = false;
  if (userId) {
    try {
      const docId = await saveRecipe({
        userId,
        title: newEntry.title,
        subtitle: newEntry.subtitle,
        fruitName: newEntry.fruitName,
        prepTime: newEntry.prepTime,
        difficulty: newEntry.difficulty,
        calories: newEntry.calories,
        ingredients: newEntry.ingredients,
        steps: newEntry.steps,
        ...(newEntry.imageUri ? { imageUri: newEntry.imageUri } : {}),
      });
      syncedCloud = true;
      const withCloud = nextList.map((item) =>
        item.id === newEntry.id ? { ...item, firestoreId: docId } : item,
      );
      await AsyncStorage.setItem(BOOKMARKS_KEY, JSON.stringify(withCloud));
    } catch {
      // Tetap aman tersimpan offline di AsyncStorage
    }
  }

  return { saved: true, syncedCloud };
}

/**
 * Mengambil seluruh bookmark milik user (gabungan AsyncStorage offline + Firestore saat online).
 */
export async function loadAllUserBookmarks(
  userId?: string | null,
): Promise<LocalBookmarkedRecipe[]> {
  const local = await getLocalBookmarks(userId);
  if (!userId) return local;

  try {
    const cloud = await getUserSavedRecipes(userId);
    const byKey = new Map<string, LocalBookmarkedRecipe>();
    for (const item of local) {
      byKey.set(makeRecipeKey(item.title, item.fruitName), item);
    }
    for (const c of cloud) {
      const key = makeRecipeKey(c.title, c.fruitName);
      if (!byKey.has(key)) {
        byKey.set(key, {
          id: c.id || `cloud_${key}`,
          firestoreId: c.id,
          userId: c.userId,
          title: c.title,
          subtitle: c.subtitle || "",
          fruitName: c.fruitName || "Buah",
          prepTime: c.prepTime || "15 Menit",
          difficulty: c.difficulty || "Mudah",
          calories: c.calories || "180 kkal",
          ingredients: Array.isArray(c.ingredients) ? c.ingredients : [],
          steps: Array.isArray(c.steps) ? c.steps : [],
          ...(c.imageUri ? { imageUri: c.imageUri } : {}),
          savedAtMs: c.savedAt?.toMillis ? c.savedAt.toMillis() : Date.now(),
        });
      }
    }
    const merged = Array.from(byKey.values()).sort(
      (a, b) => b.savedAtMs - a.savedAtMs,
    );
    await AsyncStorage.setItem(BOOKMARKS_KEY, JSON.stringify(merged.slice(0, 60)));
    return merged;
  } catch {
    return local;
  }
}
