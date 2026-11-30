import {
  makeRedirectUri,
  ResponseType,
  useAuthRequest,
} from "expo-auth-session";
import * as Google from "expo-auth-session/providers/google";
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

  const [extraParams] = useState(() => ({
    nonce: "freshia_nonce_" + Math.random().toString(36).substring(2),
    prompt: "select_account",
  }));

  // Gunakan Expo AuthSession Proxy agar bekerja konsisten baik di LAN (npx expo start) maupun --tunnel
  const [request] = useAuthRequest(
    {
      clientId: WEB_CLIENT_ID,
      redirectUri: PROXY_REDIRECT_URI,
      responseType: ResponseType.IdToken,
      usePKCE: false,
      scopes: ["openid", "profile", "email"],
      extraParams,
    },
    Google.discovery,
  );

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
      } else if (request) {
        // Mobile (Expo Go LAN maupun --tunnel, serta standalone): gunakan proxy auth.expo.io -> returnUrl lokal
        const returnUrl = makeRedirectUri({
          scheme: "freshia",
          path: "expo-auth-session",
        });
        const authUrl = await request.makeAuthUrlAsync(Google.discovery);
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
            showError("Token Google tidak ditemukan pada respons.");
          }
        } else if (result.type === "cancel" || result.type === "dismiss") {
          // User membatalkan jendela login, tidak perlu tampilkan error
        } else {
          showError(
            "Autentikasi Google gagal diselesaikan. Pastikan koneksi internet aktif.",
          );
        }
      } else {
        showError(
          "Google Sign-In belum siap. Pastikan koneksi internet aktif, lalu coba lagi.",
        );
      }
    } catch (error: any) {
      if (error?.code === "auth/unauthorized-domain") {
        const host =
          Platform.OS === "web" && typeof window !== "undefined"
            ? window.location.hostname
            : "domain ini";
        showError(
          `Domain "${host}" belum didaftarkan di Firebase Console (Authentication -> Settings -> Authorized domains).`,
        );
      } else if (error?.code !== "auth/popup-closed-by-user") {
        showError(
          error?.message || "Terjadi kesalahan saat masuk dengan Google.",
        );
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  return {
    handleGoogleSignIn,
    googleLoading,
    disabled: Platform.OS !== "web" && !request,
  };
}
