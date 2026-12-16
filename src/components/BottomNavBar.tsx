import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import {
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";

export type BottomNavTab = "home" | "history" | "scanner" | "resep" | "profile";

interface BottomNavBarProps {
  activeTab?: BottomNavTab;
}

/**
 * Navigation bar bawah konsisten untuk seluruh layar detail di luar grup (tabs)
 * agar pengguna selalu dapat berpindah antar menu utama dengan mudah.
 */
export function BottomNavBar({ activeTab }: BottomNavBarProps) {
  const router = useRouter();
  const { width } = useWindowDimensions();

  // Di layar desktop/tablet web, navigasi sudah ditangani oleh Sidebar kiri
  if (Platform.OS === "web" && width >= 900) {
    return null;
  }

  const navigateTo = (path: "/(tabs)" | "/(tabs)/history" | "/(tabs)/scanner" | "/(tabs)/resep" | "/(tabs)/profile") => {
    router.replace(path);
  };

  return (
    <View style={styles.tabBar}>
      {/* 1. Home */}
      <TouchableOpacity
        style={styles.tabItem}
        activeOpacity={0.75}
        onPress={() => navigateTo("/(tabs)")}
      >
        <Ionicons
          name={activeTab === "home" ? "home" : "home-outline"}
          size={24}
          color={activeTab === "home" ? "#9A1B17" : "#8E8E93"}
        />
        <Text
          style={[
            styles.tabBarLabel,
            { color: activeTab === "home" ? "#9A1B17" : "#8E8E93" },
          ]}
        >
          Home
        </Text>
      </TouchableOpacity>

      {/* 2. History */}
      <TouchableOpacity
        style={styles.tabItem}
        activeOpacity={0.75}
        onPress={() => navigateTo("/(tabs)/history")}
      >
        <MaterialCommunityIcons
          name="file-document-outline"
          size={24}
          color={activeTab === "history" ? "#9A1B17" : "#8E8E93"}
        />
        <Text
          style={[
            styles.tabBarLabel,
            { color: activeTab === "history" ? "#9A1B17" : "#8E8E93" },
          ]}
        >
          History
        </Text>
      </TouchableOpacity>

      {/* 3. Scanner (Tombol Bulat Merah di Tengah) */}
      <TouchableOpacity
        style={styles.tabItem}
        activeOpacity={0.85}
        onPress={() => navigateTo("/(tabs)/scanner")}
      >
        <View style={styles.scanButtonWrapper}>
          <MaterialCommunityIcons name="line-scan" size={28} color="#FFFFFF" />
        </View>
      </TouchableOpacity>

      {/* 4. Resep */}
      <TouchableOpacity
        style={styles.tabItem}
        activeOpacity={0.75}
        onPress={() => navigateTo("/(tabs)/resep")}
      >
        <MaterialCommunityIcons
          name="chef-hat"
          size={24}
          color={activeTab === "resep" ? "#9A1B17" : "#8E8E93"}
        />
        <Text
          style={[
            styles.tabBarLabel,
            { color: activeTab === "resep" ? "#9A1B17" : "#8E8E93" },
          ]}
        >
          Resep
        </Text>
      </TouchableOpacity>

      {/* 5. Profile */}
      <TouchableOpacity
        style={styles.tabItem}
        activeOpacity={0.75}
        onPress={() => navigateTo("/(tabs)/profile")}
      >
        <Ionicons
          name={activeTab === "profile" ? "person" : "person-outline"}
          size={24}
          color={activeTab === "profile" ? "#9A1B17" : "#8E8E93"}
        />
        <Text
          style={[
            styles.tabBarLabel,
            { color: activeTab === "profile" ? "#9A1B17" : "#8E8E93" },
          ]}
        >
          Profile
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: Platform.OS === "ios" ? 84 : 70,
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingTop: 8,
    paddingBottom: Platform.OS === "ios" ? 24 : 10,
    elevation: 14,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    zIndex: 50,
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  tabBarLabel: {
    fontSize: 11,
    fontFamily: "Poppins_600SemiBold",
    fontWeight: "600",
    marginTop: 2,
  },
  scanButtonWrapper: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#9A1B17",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: Platform.OS === "ios" ? 28 : 26,
    elevation: 8,
    shadowColor: "#9A1B17",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
  },
});
