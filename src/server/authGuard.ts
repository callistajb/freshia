/**
 * authGuard.ts
 * ============
 * Utilitas keamanan sisi-server untuk seluruh API Routes (`+api.ts`):
 * - Verifikasi Firebase Auth ID Token (mencegah akses tanpa login)
 * - Validasi audience & issuer proyek Firebase (`freshia-5`)
 * - Pembatasan ukuran body & Rate Limiting per UID pengguna
 */

export interface VerifiedUser {
  uid: string;
  email?: string;
}

const FIREBASE_PROJECT_ID =
  process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ||
  process.env.FIREBASE_PROJECT_ID ||
  "freshia-5";

const FIREBASE_WEB_API_KEY =
  process.env.FIREBASE_WEB_API_KEY ||
  process.env.EXPO_PUBLIC_FIREBASE_API_KEY ||
  "";

// Rate limit store per instance (UID+endpoint -> daftar timestamp ms)
const rateLimitStore = new Map<string, number[]>();

export function corsHeaders(request?: Request): Record<string, string> {
  const reqOrigin = request?.headers.get("origin");
  return {
    "Access-Control-Allow-Origin": reqOrigin || "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
  };
}

export function corsPreflightResponse(request: Request): Response {
  return new Response(null, {
    status: 204,
    headers: corsHeaders(request),
  });
}

export function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...corsHeaders(),
      ...extraHeaders,
    },
  });
}

function decodeJwtPayload(token: string): Record<string, any> | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const jsonStr = atob(padded);
    return JSON.parse(jsonStr);
  } catch {
    return null;
  }
}

/**
 * Memverifikasi Bearer Firebase ID Token dari header Authorization.
 * Token dicek klaim JWT-nya lalu diverifikasi langsung ke Firebase Identity Toolkit.
 */
export async function verifyFirebaseRequest(
  request: Request,
): Promise<
  | { ok: true; user: VerifiedUser }
  | { ok: false; status: number; error: string }
> {
  const authHeader = request.headers.get("authorization") || "";
  if (!authHeader.toLowerCase().startsWith("bearer ")) {
    return {
      ok: false,
      status: 401,
      error: "Akses ditolak. Header Authorization Bearer token diperlukan.",
    };
  }

  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length < 32) {
    return {
      ok: false,
      status: 401,
      error: "Token autentikasi tidak valid.",
    };
  }

  const payload = decodeJwtPayload(idToken);
  const expectedIssuer = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
  if (
    !payload ||
    payload.aud !== FIREBASE_PROJECT_ID ||
    payload.iss !== expectedIssuer ||
    typeof payload.sub !== "string" ||
    !payload.sub ||
    typeof payload.exp !== "number" ||
    payload.exp * 1000 <= Date.now()
  ) {
    return {
      ok: false,
      status: 401,
      error: "Sesi login tidak valid atau telah kedaluwarsa. Silakan login ulang.",
    };
  }

  if (!FIREBASE_WEB_API_KEY) {
    return {
      ok: false,
      status: 500,
      error: "Konfigurasi FIREBASE_WEB_API_KEY server belum diatur.",
    };
  }

  try {
    const verifyRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_WEB_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      },
    );

    if (!verifyRes.ok) {
      return {
        ok: false,
        status: 401,
        error: "Verifikasi token Firebase ditolak. Silakan login ulang.",
      };
    }

    const verifyJson: any = await verifyRes.json();
    const matchedUser = verifyJson?.users?.[0];
    if (!matchedUser?.localId || matchedUser.disabled) {
      return {
        ok: false,
        status: 401,
        error: "Akun pengguna tidak ditemukan atau dinonaktifkan.",
      };
    }

    return {
      ok: true,
      user: {
        uid: String(matchedUser.localId),
        email: matchedUser.email ? String(matchedUser.email) : undefined,
      },
    };
  } catch {
    return {
      ok: false,
      status: 503,
      error: "Gagal memverifikasi sesi ke server Firebase Authentication.",
    };
  }
}

/**
 * Rate limiter sederhana berbasis sliding-window per user & endpoint.
 */
export function checkRateLimit(
  uid: string,
  action: string,
  maxRequests: number,
  windowMs: number,
): { allowed: true } | { allowed: false; retryAfterSec: number } {
  const now = Date.now();
  const key = `${uid}:${action}`;
  const existing = rateLimitStore.get(key) || [];
  const active = existing.filter((ts) => now - ts < windowMs);

  if (active.length >= maxRequests) {
    const oldest = active[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    rateLimitStore.set(key, active);
    return { allowed: false, retryAfterSec };
  }

  active.push(now);
  rateLimitStore.set(key, active);

  // Jaga ukuran map agar tidak membesar tanpa batas
  if (rateLimitStore.size > 2000) {
    for (const [k, timestamps] of rateLimitStore.entries()) {
      const stillValid = timestamps.filter((ts) => now - ts < windowMs);
      if (stillValid.length === 0) rateLimitStore.delete(k);
    }
  }

  return { allowed: true };
}

/**
 * Membaca dan memvalidasi JSON body dengan batas ukuran byte maksimum.
 */
export async function parseJsonBody<T = Record<string, any>>(
  request: Request,
  maxBytes: number,
): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string }> {
  try {
    const text = await request.text();
    if (!text) {
      return { ok: false, status: 400, error: "Request body tidak boleh kosong." };
    }
    if (text.length > maxBytes) {
      return {
        ok: false,
        status: 413,
        error: "Ukuran payload melebihi batas maksimum yang diizinkan.",
      };
    }
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object") {
      return { ok: false, status: 400, error: "Format JSON tidak valid." };
    }
    return { ok: true, data: parsed as T };
  } catch {
    return { ok: false, status: 400, error: "Payload JSON gagal di-parse." };
  }
}
