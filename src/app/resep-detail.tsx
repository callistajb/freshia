import { safeGoBack } from "../utils/navigation";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useState } from "react";
import {
    Alert,
    Image,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { BottomNavBar } from "../components/BottomNavBar";
import { auth } from "../firebaseConfig";
import { RecipeImage } from "../components/RecipeImage";
import { isRecipeBookmarked, toggleRecipeBookmark } from "../utils/recipeBookmarks";

export interface RecipeDetailItem {
  id: string;
  title: string;
  subtitle: string;
  fruitName: string;
  prepTime: string;
  difficulty: string;
  calories: string;
  ingredients: string[];
  steps: string[];
  imageUri?: string;
}

export default function ResepDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    recipeData?: string;
    kategori?: string;
  }>();

  const recipe: RecipeDetailItem = useMemo(() => {
    try {
      if (params.recipeData) {
        return JSON.parse(params.recipeData);
      }
    } catch {
      // ignore parse error
    }
    return {
      id: "default",
      title: "Olahan Buah Segar",
      subtitle: "Resep sehat dan praktis dari Freshia",
      fruitName: "Buah Segar",
      prepTime: "15 Menit",
      difficulty: "Mudah",
      calories: "180 kkal",
      ingredients: [
        "200 gram buah segar pilihan",
        "1 sdm madu murni",
        "Air matang atau susu secukupnya",
      ],
      steps: [
        "Cuci bersih buah dan potong sesuai selera.",
        "Campurkan seluruh bahan ke dalam wadah atau blender.",
        "Sajikan segera selagi segar.",
      ],
    };
  }, [params.recipeData]);

  const [checkedIngredients, setCheckedIngredients] = useState<
    Record<number, boolean>
  >({});
  const [isSaved, setIsSaved] = useState(false);
  const [savingRecipe, setSavingRecipe] = useState(false);

  // Cek status bookmark dari cache offline (@freshia_saved_recipes) saat layar dibuka
  useEffect(() => {
    let active = true;
    const checkSaved = async () => {
      const userId = auth.currentUser?.uid || null;
      try {
        const result = await isRecipeBookmarked(
          userId,
          recipe.title,
          recipe.fruitName,
        );
        if (active) setIsSaved(result.saved);
      } catch {}
    };
    void checkSaved();
    return () => {
      active = false;
    };
  }, [recipe.title, recipe.fruitName]);

  const handleToggleSaveRecipe = async () => {
    setSavingRecipe(true);
    try {
      const userId = auth.currentUser?.uid || null;
      const res = await toggleRecipeBookmark(userId, {
        title: recipe.title,
        subtitle: recipe.subtitle,
        fruitName: recipe.fruitName,
        prepTime: recipe.prepTime,
        difficulty: recipe.difficulty,
        calories: recipe.calories,
        ingredients: recipe.ingredients,
        steps: recipe.steps,
        imageUri: recipe.imageUri,
      });
      setIsSaved(res.saved);
      const msg = res.saved
        ? "Resep berhasil di-bookmark dan dapat diakses secara offline di halaman Profile."
        : "Resep dihapus dari daftar bookmark.";
      if (Platform.OS === "web") {
        window.alert(msg);
      } else {
        Alert.alert(res.saved ? "Resep Tersimpan" : "Bookmark Dihapus", msg);
      }
    } catch (err) {
      console.warn("Gagal menyimpan resep:", err);
    } finally {
      setSavingRecipe(false);
    }
  };

  const toggleIngredient = (idx: number) => {
    setCheckedIngredients((prev) => ({
      ...prev,
      [idx]: !prev[idx],
    }));
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      {/* Header Merah */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => safeGoBack(router, "/(tabs)/resep")}
          activeOpacity={0.75}
        >
          <Ionicons name="chevron-back" size={26} color="#FFFFFF" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Detail Resep</Text>

        <TouchableOpacity
          style={styles.saveButton}
          onPress={handleToggleSaveRecipe}
          disabled={savingRecipe}
          activeOpacity={0.75}
        >
          <Ionicons
            name={isSaved ? "bookmark" : "bookmark-outline"}
            size={24}
            color="#FFFFFF"
          />
        </TouchableOpacity>
      </View>

      {/* Body Putih Melengkung */}
      <View style={styles.whiteBody}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Kartu Hero Gambar & Judul Resep */}
          <View style={styles.heroCard}>
            <View style={styles.heroImageBox}>
              <RecipeImage
                title={recipe.title}
                fruitName={recipe.fruitName}
                style={styles.heroImage}
              />
            </View>

            <View style={styles.fruitBadge}>
              <MaterialCommunityIcons
                name="food-apple"
                size={14}
                color="#9A1B17"
              />
              <Text style={styles.fruitBadgeText}>
                Bahan Utama: {recipe.fruitName}
              </Text>
            </View>

            <Text style={styles.recipeTitle}>{recipe.title}</Text>
            <Text style={styles.recipeSubtitle}>{recipe.subtitle}</Text>

            {/* 3 Info Singkat: Waktu | Tingkat | Kalori */}
            <View style={styles.metaRow}>
              <View style={styles.metaItem}>
                <Ionicons name="time-outline" size={18} color="#C8201B" />
                <Text style={styles.metaLabel}>Waktu</Text>
                <Text style={styles.metaValue}>{recipe.prepTime}</Text>
              </View>

              <View style={styles.metaDivider} />

              <View style={styles.metaItem}>
                <Ionicons
                  name="speedometer-outline"
                  size={18}
                  color="#C8201B"
                />
                <Text style={styles.metaLabel}>Tingkat</Text>
                <Text style={styles.metaValue}>{recipe.difficulty}</Text>
              </View>

              <View style={styles.metaDivider} />

              <View style={styles.metaItem}>
                <Ionicons name="flame-outline" size={18} color="#C8201B" />
                <Text style={styles.metaLabel}>Energi</Text>
                <Text style={styles.metaValue}>{recipe.calories}</Text>
              </View>
            </View>
          </View>

          {/* Kartu Bahan-Bahan (Bisa dicentang) */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <MaterialCommunityIcons
                name="basket-outline"
                size={20}
                color="#9A1B17"
              />
              <Text style={styles.sectionTitle}>Bahan-Bahan</Text>
            </View>

            {recipe.ingredients.map((ing: string, index: number) => {
              const checked = !!checkedIngredients[index];
              return (
                <TouchableOpacity
                  key={index}
                  style={styles.ingredientRow}
                  activeOpacity={0.75}
                  onPress={() => toggleIngredient(index)}
                >
                  <Ionicons
                    name={checked ? "checkbox" : "square-outline"}
                    size={20}
                    color={checked ? "#32A852" : "#9A1B17"}
                  />
                  <Text
                    style={[
                      styles.ingredientText,
                      checked && styles.ingredientTextChecked,
                    ]}
                  >
                    {ing}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Kartu Langkah Pembuatan */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <MaterialCommunityIcons
                name="chef-hat"
                size={20}
                color="#9A1B17"
              />
              <Text style={styles.sectionTitle}>Cara Membuat</Text>
            </View>

            {recipe.steps.map((step: string, index: number) => (
              <View key={index} style={styles.stepRow}>
                <View style={styles.stepNumberCircle}>
                  <Text style={styles.stepNumberText}>{index + 1}</Text>
                </View>
                <Text style={styles.stepText}>{step}</Text>
              </View>
            ))}
          </View>
        </ScrollView>
      </View>
      <BottomNavBar activeTab="resep" />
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
  saveButton: {
    padding: 6,
  },
  headerSpacer: {
    width: 38,
  },
  whiteBody: {
    flex: 1,
    backgroundColor: "#FFFBFB",
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingTop: 20,
    paddingHorizontal: 18,
  },
  scrollContent: {
    paddingBottom: 110,
  },
  heroCard: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8E2E2",
    borderRadius: 22,
    padding: 16,
    alignItems: "center",
    marginBottom: 16,
  },
  heroImageBox: {
    width: "100%",
    height: 165,
    borderRadius: 16,
    backgroundColor: "#FCE8E8",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
    marginBottom: 14,
  },
  heroImage: {
    width: "100%",
    height: "100%",
  },
  heroFallback: {
    width: 120,
    height: 120,
  },
  fruitBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FCE8E8",
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 14,
    gap: 5,
    marginBottom: 8,
  },
  fruitBadgeText: {
    fontSize: 11.5,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
    color: "#9A1B17",
  },
  recipeTitle: {
    fontSize: 18,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
    color: "#1C1C1E",
    textAlign: "center",
    marginBottom: 4,
  },
  recipeSubtitle: {
    fontSize: 12.5,
    fontFamily: "Poppins_400Regular",
    color: "#666666",
    textAlign: "center",
    lineHeight: 18,
    marginBottom: 16,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    width: "100%",
    backgroundColor: "#FFF5F5",
    borderRadius: 16,
    paddingVertical: 12,
  },
  metaItem: {
    alignItems: "center",
    flex: 1,
  },
  metaDivider: {
    width: 1,
    height: 28,
    backgroundColor: "#E8D2D2",
  },
  metaLabel: {
    fontSize: 11,
    fontFamily: "Poppins_400Regular",
    color: "#666666",
    marginTop: 3,
  },
  metaValue: {
    fontSize: 12.5,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
    color: "#1C1C1E",
    marginTop: 1,
  },
  sectionCard: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8E2E2",
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 15.5,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
    color: "#9A1B17",
  },
  ingredientRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: "#F5EFEF",
  },
  ingredientText: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
    color: "#1C1C1E",
    lineHeight: 18,
  },
  ingredientTextChecked: {
    textDecorationLine: "line-through",
    color: "#9E9E9E",
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 12,
  },
  stepNumberCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#C8201B",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 1,
  },
  stepNumberText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
  },
  stepText: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Poppins_400Regular",
    color: "#1C1C1E",
    lineHeight: 19,
  },
});
