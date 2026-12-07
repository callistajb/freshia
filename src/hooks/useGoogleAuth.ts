import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import {
  GoogleAuthProvider,
  signInWithCredential,
  signInWithPopup,
} from "firebase/auth";
import { useState } from "react";
import { Alert, Platform } from "react-native";
import { auth } from "../firebaseConfig";
import { createOrUpdateUserProfile } from "../services/firestoreService";

if (Platform.OS !== "web") {
  WebBrowser.maybeCompleteAuthSession();
}

const WEB_CLIENT_ID =
  "871076206639-ht4gn47j53ug1i0ekq1v7vb655rfgthm.apps.googleusercontent.com";
const PROXY_REDIRECT_URI = "https://auth.expo.io/@sorye/freshia";
const GOOGLE_AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";

/**
 * Ekstrak id_token dari URL kembalian OAuth (mendukung query '?' maupun hash '#').
 */
function extractIdTokenFromUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ""));
    return parsed.searchParams.get("id_token") || hashParams.get("id_token");
  } catch {
    const match = rawUrl.match(/[?#&]id_token=([^&]+)/);
    return match ? decodeURIComponent(match[1]) : null;
  }
}

export function useGoogleAuth() {
  const router = useRouter();
  const [googleLoading, setGoogleLoading] = useState(false);

  const showError = (message: string) => {
    if (Platform.OS === "web") {
      window.alert(`Gagal Login Google: ${message}`);
    } else {
      Alert.alert("Gagal Login Google", message);
    }
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    try {
      if (Platform.OS === "web") {
        // Web: gunakan Firebase popup langsung
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: "select_account" });
        const result = await signInWithPopup(auth, provider);
        createOrUpdateUserProfile({
          uid: result.user.uid,
          displayName: result.user.displayName || "User",
          email: result.user.email || "",
          photoURL: result.user.photoURL || undefined,
          provider: "google",
        }).catch(() => {});
        router.replace("/(tabs)");
      } else {
        // Mobile (Expo Go LAN, --tunnel, maupun standalone) tanpa modul native ExpoCrypto
        const returnUrl = Linking.createURL("expo-auth-session");
        const nonce = `freshia_${Date.now()}_${Math.random().toString(36).slice(2)}`;
        const authUrl = `${GOOGLE_AUTH_ENDPOINT}?${new URLSearchParams({
          client_id: WEB_CLIENT_ID,
          redirect_uri: PROXY_REDIRECT_URI,
          response_type: "id_token",
          scope: "openid profile email",
          nonce,
          prompt: "select_account",
        }).toString()}`;

        const startUrl = `${PROXY_REDIRECT_URI}/start?${new URLSearchParams({
          authUrl,
          returnUrl,
        }).toString()}`;

        const result = await WebBrowser.openAuthSessionAsync(
          startUrl,
          returnUrl,
        );

        if (result.type === "success" && result.url) {
          const idToken = extractIdTokenFromUrl(result.url);
          if (idToken) {
            const credential = GoogleAuthProvider.credential(idToken);
            const userCredential = await signInWithCredential(auth, credential);
            createOrUpdateUserProfile({
              uid: userCredential.user.uid,
              displayName: userCredential.user.displayName || "User",
              email: userCredential.user.email || "",
              photoURL: userCredential.user.photoURL || undefined,
              provider: "google",
            }).catch(() => {});
            router.replace("/(tabs)");
          } else {
            showError(
              "Token autentikasi Google tidak ditemukan. Silakan coba lagi.",
            );
          }
        }
      }
    } catch (error: any) {
      if (
        error?.code !== "auth/popup-closed-by-user" &&
        error?.code !== "auth/cancelled-popup-request"
      ) {
        if (error?.code === "auth/unauthorized-domain") {
          showError(
            "Domain saat ini belum terdaftar di Firebase Authorized Domains. Tambahkan domain di Firebase Console → Authentication → Settings → Authorized domains.",
          );
        } else {
          showError(
            error?.message || "Terjadi kesalahan saat masuk dengan Google.",
          );
        }
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  return {
    handleGoogleSignIn,
    googleLoading,
    disabled: googleLoading,
    isGoogleReady: true,
  };
}
