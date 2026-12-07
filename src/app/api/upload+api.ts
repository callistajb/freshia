import {
  checkRateLimit,
  corsPreflightResponse,
  jsonResponse,
  parseJsonBody,
  verifyFirebaseRequest,
} from "../../server/authGuard";

export function OPTIONS(request: Request): Response {
  return corsPreflightResponse(request);
}

interface UploadRequestBody {
  imageBase64?: string;
}

async function sha1Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest("SHA-1", bytes);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function POST(request: Request): Promise<Response> {
  const authResult = await verifyFirebaseRequest(request);
  if (!authResult.ok) {
    return jsonResponse({ error: authResult.error }, authResult.status);
  }

  const rate = checkRateLimit(authResult.user.uid, "upload", 20, 60_000);
  if (!rate.allowed) {
    return jsonResponse(
      { error: "Terlalu banyak permintaan unggah foto." },
      429,
      { "Retry-After": String(rate.retryAfterSec) },
    );
  }

  const parsedBody = await parseJsonBody<UploadRequestBody>(
    request,
    6 * 1024 * 1024,
  );
  if (!parsedBody.ok) {
    return jsonResponse({ error: parsedBody.error }, parsedBody.status);
  }

  const rawBase64 = String(parsedBody.data.imageBase64 || "").replace(
    /^data:image\/[a-zA-Z0-9+.-]+;base64,/,
    "",
  );
  if (!rawBase64 || rawBase64.length < 32) {
    return jsonResponse({ error: "Data gambar Base64 tidak valid." }, 400);
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const uploadPreset = process.env.CLOUDINARY_UPLOAD_PRESET;
  const cloudinaryApiKey = process.env.CLOUDINARY_API_KEY;
  const cloudinaryApiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName) {
    return jsonResponse(
      { error: "Konfigurasi CLOUDINARY_CLOUD_NAME di server belum diatur." },
      500,
    );
  }

  const formData = new FormData();
  formData.append("file", `data:image/jpeg;base64,${rawBase64}`);
  formData.append("folder", `freshia/${authResult.user.uid}`);

  // Gunakan signed upload SHA-1 jika API key & secret tersedia, atau preset server-only
  if (cloudinaryApiKey && cloudinaryApiSecret) {
    const timestamp = Math.floor(Date.now() / 1000);
    const paramsToSign = `folder=freshia/${authResult.user.uid}&timestamp=${timestamp}${cloudinaryApiSecret}`;
    const signature = await sha1Hex(paramsToSign);
    formData.append("api_key", cloudinaryApiKey);
    formData.append("timestamp", String(timestamp));
    formData.append("signature", signature);
  } else if (uploadPreset) {
    formData.append("upload_preset", uploadPreset);
  } else {
    return jsonResponse(
      { error: "Konfigurasi kredensial Cloudinary di server belum lengkap." },
      500,
    );
  }

  try {
    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
      {
        method: "POST",
        body: formData,
      },
    );

    const result: any = await response.json();
    if (!response.ok || !result?.secure_url) {
      return jsonResponse(
        { error: result?.error?.message || "Gagal upload ke Cloudinary." },
        502,
      );
    }

    return jsonResponse({ url: String(result.secure_url) });
  } catch {
    return jsonResponse(
      { error: "Gagal terhubung ke layanan penyimpanan gambar." },
      502,
    );
  }
}
