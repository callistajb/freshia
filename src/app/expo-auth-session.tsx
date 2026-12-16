import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
} from "firebase/auth";
import { useEffect, useRef } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { auth } from "../firebaseConfig";
import { createOrUpdateUserProfile } from "../services/firestoreService";

WebBrowser.maybeCompleteAuthSession();

function extractIdToken(rawUrl: string | null): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ""));
    return parsed.searchParams.get("id_token") || hashParams.get("id_token");
  } catch {
    const match = rawUrl.match(/[?#&]id_token=([^&]+)/);
    return match ? decodeURIComponent(match[1]) : null;
  }
}

/**
 * Menangkap deep link callback OAuth (freshia:///expo-auth-session) pada standalone APK
 * agar Expo Router tidak menampilkan layar "Unmatched Route".
 */
export default function ExpoAuthSessionCallbackScreen() {
  const router = useRouter();
  const incomingUrl = Linking.useURL();
  const handledRef = useRef(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (user && !handledRef.current) {
        handledRef.current = true;
        router.replace("/(tabs)");
      }
    });

    const fallbackTimer = setTimeout(() => {
      if (!handledRef.current) {
        handledRef.current = true;
        router.replace(auth.currentUser ? "/(tabs)" : "/login");
      }
    }, 4500);

    return () => {
      unsub();
      clearTimeout(fallbackTimer);
    };
  }, [router]);

  useEffect(() => {
    const processUrl = async () => {
      const url = incomingUrl || (await Linking.getInitialURL());
      const idToken = extractIdToken(url);
      if (!idToken || handledRef.current || auth.currentUser) return;

      try {
        const credential = GoogleAuthProvider.credential(idToken);
        const userCredential = await signInWithCredential(auth, credential);
        createOrUpdateUserProfile({
          uid: userCredential.user.uid,
          displayName: userCredential.user.displayName || "User",
          email: userCredential.user.email || "",
          photoURL: userCredential.user.photoURL || undefined,
          provider: "google",
        }).catch(() => {});
        if (!handledRef.current) {
          handledRef.current = true;
          router.replace("/(tabs)");
        }
      } catch {
        // Jika useGoogleAuth sudah memproses token atau token kedaluwarsa, biarkan listener/timer mengarahkan
      }
    };

    void processUrl();
  }, [incomingUrl, router]);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color="#FFFFFF" />
      <Text style={styles.text}>Menyelesaikan login Google...</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#C8201B",
    justifyContent: "center",
    alignItems: "center",
    gap: 14,
  },
  text: {
    color: "#FFFFFF",
    fontSize: 15,
    fontFamily: "Poppins_600SemiBold",
    fontWeight: "600",
  },
});
