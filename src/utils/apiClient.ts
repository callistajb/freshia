import Constants from "expo-constants";
import { Platform } from "react-native";
import { auth } from "../firebaseConfig";

const DEFAULT_PROD_API_ORIGIN =
  "https://c-callistajb-thig10-mwlvrw6zs1a4lfh1.on.expo.app";

/**
 * Menentukan URL endpoint API secara otomatis pada Web, Expo Go (LAN / --tunnel),
 * maupun build produksi native agar frontend tidak pernah mengakses key rahasia langsung.
 */
export function resolveApiUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const explicitOrigin = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();

  if (Platform.OS === "web") {
    return explicitOrigin
      ? `${explicitOrigin.replace(/\/$/, "")}${normalizedPath}`
      : normalizedPath;
  }

  if (explicitOrigin) {
    return `${explicitOrigin.replace(/\/$/, "")}${normalizedPath}`;
  }

  if (__DEV__) {
    const hostUri = Constants.expoConfig?.hostUri;
    if (hostUri) {
      const cleanHost = hostUri
        .replace(/^https?:\/\//i, "")
        .replace(/\/.*$/, "")
        .replace(/:(80|443)$/, "");
      const isLocalDevHost =
        /^(localhost|127\.0\.0\.1|10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.)/i.test(
          cleanHost,
        ) || /:\d+$/.test(cleanHost);
      const protocol = isLocalDevHost ? "http" : "https";
      return `${protocol}://${cleanHost}${normalizedPath}`;
    }
  }

  return `${DEFAULT_PROD_API_ORIGIN}${normalizedPath}`;
}

/**
 * Mengirim request POST terautentikasi (Bearer Firebase ID Token) ke backend proxy Freshia.
 */
export async function authorizedPost<T = any>(
  endpoint: string,
  payload: unknown,
  timeoutMs = 18000,
): Promise<T> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    const authErr: any = new Error(
      "Sesi login berakhir. Silakan login terlebih dahulu.",
    );
    authErr.status = 401;
    throw authErr;
  }

  const idToken = await currentUser.getIdToken();
  const url = resolveApiUrl(endpoint);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(payload),
    });
  } catch (err: any) {
    if (err?.name === "AbortError") {
      const timeoutErr: any = new Error("Waktu tunggu server habis (timeout)");
      timeoutErr.status = 503;
      throw timeoutErr;
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }

  let data: any = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    console.warn(`[apiClient] HTTP ${response.status} pada ${url}`);
    const err: any = new Error(
      data?.error || `Permintaan server gagal (HTTP ${response.status})`,
    );
    err.status = response.status;
    throw err;
  }

  return data as T;
}
