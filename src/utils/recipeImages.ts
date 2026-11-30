import { ImageSourcePropType } from "react-native";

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

/**
 * Mengembalikan foto makanan/minuman yang sesuai dengan judul menu resep
 * (bukan foto buah mentah), tersimpan lokal sehingga tetap muncul saat offline.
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
    t.includes("selai") ||
    t.includes("jam") ||
    t.includes("compote") ||
    t.includes("marmalade") ||
    t.includes("saus")
  ) {
    return RECIPE_MENU_IMAGES.jam;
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
    t.includes("salad") ||
    t.includes("rujak") ||
    t.includes("asinan") ||
    t.includes("sup buah") ||
    t.includes("cocktail")
  ) {
    return RECIPE_MENU_IMAGES.fruitSalad;
  }

  return kategori === "minuman"
    ? RECIPE_MENU_IMAGES.juice
    : RECIPE_MENU_IMAGES.fruitSalad;
}
