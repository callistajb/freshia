import "../global.css";
import { Poppins_400Regular } from "@expo-google-fonts/poppins/400Regular";
import { Poppins_500Medium } from "@expo-google-fonts/poppins/500Medium";
import { Poppins_600SemiBold } from "@expo-google-fonts/poppins/600SemiBold";
import { Poppins_700Bold } from "@expo-google-fonts/poppins/700Bold";
import { useFonts } from "@expo-google-fonts/poppins";
import { Stack, usePathname } from "expo-router";
import { useEffect } from "react";
import { Platform, useWindowDimensions } from "react-native";
import { WebDesktopShell } from "../components/WebDesktopShell";
import { ensureNotificationHandlerConfigured } from "../utils/fruitNotifications";

const FULL_WIDTH_WEB_ROUTES = new Set([
  "/welcome",
  "/signin",
  "/login",
  "/signup2",
  "/forgot-password",
  "/expo-auth-session",
]);

export default function RootLayout() {
  const pathname = usePathname();
  const { width } = useWindowDimensions();

  const [fontsLoaded, fontError] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });

  useEffect(() => {
    ensureNotificationHandlerConfigured();
  }, []);

  if (fontError) {
    throw fontError;
  }

  if (!fontsLoaded) {
    return null;
  }

  const isDesktopWebShell =
    Platform.OS === "web" &&
    width >= 900 &&
    !FULL_WIDTH_WEB_ROUTES.has(pathname || "");

  const stackContent = (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: Platform.OS === "web" ? "none" : "default",
        contentStyle: { flex: 1 },
      }}
    >
      <Stack.Screen name="welcome" />
      <Stack.Screen name="login" />
      <Stack.Screen name="signup2" />
      <Stack.Screen name="signin" />
      <Stack.Screen name="forgot-password" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="reminder" />
      <Stack.Screen name="result" />
      <Stack.Screen name="privacy-policy" />
    </Stack>
  );

  if (!isDesktopWebShell) {
    return stackContent;
  }

  return <WebDesktopShell>{stackContent}</WebDesktopShell>;
}
