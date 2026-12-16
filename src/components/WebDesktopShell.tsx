import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { usePathname, useRouter } from "expo-router";
import type { ReactNode } from "react";
import {
  Image,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

interface WebDesktopShellProps {
  children: ReactNode;
}

type NavEntry = {
  key: string;
  label: string;
  href:
    | "/(tabs)"
    | "/(tabs)/history"
    | "/(tabs)/resep"
    | "/reminder"
    | "/(tabs)/profile";
  matchPaths: string[];
  icon: (active: boolean) => ReactNode;
};

const NAV_ITEMS: NavEntry[] = [
  {
    key: "home",
    label: "Beranda",
    href: "/(tabs)",
    matchPaths: ["/", "/(tabs)", "/index"],
    icon: (active) => (
      <Ionicons
        name={active ? "home" : "home-outline"}
        size={20}
        color={active ? "#C8201B" : "#6B5D5D"}
      />
    ),
  },
  {
    key: "history",
    label: "Riwayat Scan",
    href: "/(tabs)/history",
    matchPaths: ["/history", "/(tabs)/history", "/result"],
    icon: (active) => (
      <MaterialCommunityIcons
        name={active ? "file-document" : "file-document-outline"}
        size={20}
        color={active ? "#C8201B" : "#6B5D5D"}
      />
    ),
  },
  {
    key: "resep",
    label: "Katalog Resep",
    href: "/(tabs)/resep",
    matchPaths: ["/resep", "/(tabs)/resep", "/resep-list", "/resep-detail"],
    icon: (active) => (
      <MaterialCommunityIcons
        name="chef-hat"
        size={20}
        color={active ? "#C8201B" : "#6B5D5D"}
      />
    ),
  },
  {
    key: "reminder",
    label: "Reminder Buah",
    href: "/reminder",
    matchPaths: ["/reminder"],
    icon: (active) => (
      <Ionicons
        name={active ? "notifications" : "notifications-outline"}
        size={20}
        color={active ? "#C8201B" : "#6B5D5D"}
      />
    ),
  },
  {
    key: "profile",
    label: "Profil & Pengaturan",
    href: "/(tabs)/profile",
    matchPaths: [
      "/profile",
      "/(tabs)/profile",
      "/edit-profile",
      "/change-password",
      "/privacy-policy",
    ],
    icon: (active) => (
      <Ionicons
        name={active ? "person" : "person-outline"}
        size={20}
        color={active ? "#C8201B" : "#6B5D5D"}
      />
    ),
  },
];

export function WebDesktopShell({ children }: WebDesktopShellProps) {
  const router = useRouter();
  const pathname = usePathname() || "/";
  const isScannerActive =
    pathname === "/scanner" || pathname === "/(tabs)/scanner";

  return (
    <View style={styles.shell}>
      {/* Sidebar Navigasi Desktop & Tablet */}
      <View style={styles.sidebar}>
        <View>
          {/* Brand Header */}
          <TouchableOpacity
            style={styles.brandBox}
            activeOpacity={0.85}
            onPress={() => router.push("/(tabs)")}
          >
            <View style={styles.brandLogoPill}>
              <Image
                source={require("../../assets/images/freshia-logo.png")}
                style={styles.brandLogo}
                resizeMode="contain"
              />
            </View>
            <Text style={styles.brandTagline}>
              Smart Fruit Freshness Platform
            </Text>
          </TouchableOpacity>

          {/* Primary Scan CTA */}
          <TouchableOpacity
            style={[
              styles.scanCtaButton,
              isScannerActive && styles.scanCtaButtonActive,
            ]}
            activeOpacity={0.85}
            onPress={() => router.push("/(tabs)/scanner")}
          >
            <MaterialCommunityIcons
              name="line-scan"
              size={20}
              color="#FFFFFF"
            />
            <Text style={styles.scanCtaText}>Scan Buah Sekarang</Text>
          </TouchableOpacity>

          {/* Menu Navigasi */}
          <Text style={styles.navSectionLabel}>MENU UTAMA</Text>
          <View style={styles.navList}>
            {NAV_ITEMS.map((item) => {
              const isActive = item.matchPaths.includes(pathname);
              return (
                <TouchableOpacity
                  key={item.key}
                  style={[styles.navItem, isActive && styles.navItemActive]}
                  activeOpacity={0.78}
                  onPress={() => router.push(item.href)}
                >
                  <View
                    style={[
                      styles.navIconBox,
                      isActive && styles.navIconBoxActive,
                    ]}
                  >
                    {item.icon(isActive)}
                  </View>
                  <Text
                    style={[
                      styles.navLabel,
                      isActive && styles.navLabelActive,
                    ]}
                    numberOfLines={1}
                  >
                    {item.label}
                  </Text>
                  {isActive && <View style={styles.activeIndicator} />}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Sidebar Footer */}
        <View style={styles.sidebarFooter}>
          <View style={styles.footerBadge}>
            <Ionicons name="desktop-outline" size={14} color="#C8201B" />
            <Text style={styles.footerBadgeText}>Mode Web Responsif</Text>
          </View>
          <Text style={styles.footerVersion}>Freshia Production v1.0.0</Text>
        </View>
      </View>

      {/* Main Content Workspace */}
      <View style={styles.mainContent}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "#FAF5F5",
    ...(Platform.OS === "web"
      ? ({ minHeight: "100dvh", height: "100dvh" } as any)
      : {}),
  },
  sidebar: {
    width: 256,
    backgroundColor: "#FFFFFF",
    borderRightWidth: 1,
    borderRightColor: "#F0E2E2",
    paddingVertical: 22,
    paddingHorizontal: 16,
    justifyContent: "space-between",
    shadowColor: "#4A1210",
    shadowOffset: { width: 2, height: 0 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 4,
    zIndex: 30,
  },
  brandBox: {
    marginBottom: 18,
    paddingHorizontal: 4,
  },
  brandLogoPill: {
    backgroundColor: "#C8201B",
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: "flex-start",
    marginBottom: 8,
  },
  brandLogo: {
    width: 106,
    height: 36,
  },
  brandTagline: {
    fontSize: 11.5,
    fontFamily: "Poppins_500Medium",
    color: "#7A6A6A",
    paddingHorizontal: 2,
  },
  scanCtaButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#C8201B",
    height: 46,
    borderRadius: 14,
    marginBottom: 22,
    shadowColor: "#C8201B",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  scanCtaButtonActive: {
    backgroundColor: "#9A1B17",
  },
  scanCtaText: {
    color: "#FFFFFF",
    fontSize: 13.5,
    fontFamily: "Poppins_600SemiBold",
    fontWeight: "600",
  },
  navSectionLabel: {
    fontSize: 10.5,
    fontFamily: "Poppins_700Bold",
    color: "#A59494",
    letterSpacing: 0.8,
    marginBottom: 8,
    paddingHorizontal: 8,
  },
  navList: {
    gap: 4,
  },
  navItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 14,
    position: "relative",
  },
  navItemActive: {
    backgroundColor: "#FFF0F0",
  },
  navIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#F8F3F3",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 11,
  },
  navIconBoxActive: {
    backgroundColor: "#FCE0E0",
  },
  navLabel: {
    flex: 1,
    fontSize: 13.5,
    fontFamily: "Poppins_500Medium",
    color: "#4A3E3E",
  },
  navLabelActive: {
    fontFamily: "Poppins_700Bold",
    fontWeight: "700",
    color: "#9A1B17",
  },
  activeIndicator: {
    width: 4,
    height: 22,
    borderRadius: 2,
    backgroundColor: "#C8201B",
  },
  sidebarFooter: {
    borderTopWidth: 1,
    borderTopColor: "#F2E6E6",
    paddingTop: 14,
    paddingHorizontal: 4,
    gap: 6,
  },
  footerBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: "#FFF2F2",
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  footerBadgeText: {
    fontSize: 11,
    fontFamily: "Poppins_600SemiBold",
    color: "#9A1B17",
  },
  footerVersion: {
    fontSize: 11,
    fontFamily: "Poppins_400Regular",
    color: "#A59494",
    paddingHorizontal: 2,
  },
  mainContent: {
    flex: 1,
    backgroundColor: "#FFFBFB",
    overflow: "hidden",
  },
});
