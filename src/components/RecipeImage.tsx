import { useEffect, useState } from "react";
import { Image, ImageStyle, StyleProp } from "react-native";
import {
  fetchOnlineRecipePhoto,
  getRecipeMenuImage,
} from "../utils/recipeImages";

interface RecipeImageProps {
  title: string;
  fruitName?: string;
  kategori?: "makanan" | "minuman" | string;
  style?: StyleProp<ImageStyle>;
}

/**
 * Menampilkan foto resep yang sesuai dengan menu & buahnya:
 * - Memuat foto online akurat (Wikimedia Commons + cache) saat terhubung internet
 * - Langsung tampil dengan fallback foto lokal (offline-ready) tanpa layar kosong
 */
export function RecipeImage({
  title,
  fruitName,
  kategori,
  style,
}: RecipeImageProps) {
  const localFallback = getRecipeMenuImage(title, kategori);
  const lookupKey = `${title}|${fruitName || ""}|${kategori || ""}`;
  const [resolved, setResolved] = useState<{
    key: string;
    url: string | null;
    failed: boolean;
  }>({
    key: lookupKey,
    url: null,
    failed: false,
  });

  useEffect(() => {
    let active = true;
    fetchOnlineRecipePhoto(title, fruitName, kategori)
      .then((url) => {
        if (active) {
          setResolved({ key: lookupKey, url, failed: false });
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [title, fruitName, kategori, lookupKey]);

  const source =
    resolved.key === lookupKey && resolved.url && !resolved.failed
      ? { uri: resolved.url }
      : localFallback;

  return (
    <Image
      source={source}
      style={style}
      resizeMode="cover"
      onError={() =>
        setResolved((prev) => ({ ...prev, key: lookupKey, failed: true }))
      }
    />
  );
}
