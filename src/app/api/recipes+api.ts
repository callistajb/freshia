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

interface RecipesRequestBody {
  fruitName?: string;
  kategori?: "makanan" | "minuman";
  freshness?: number;
}

const GEMINI_MODELS: string[] = [
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
  process.env.GEMINI_MODEL || "",
].filter((name, index, list) => Boolean(name) && list.indexOf(name) === index);

export async function POST(request: Request): Promise<Response> {
  const authResult = await verifyFirebaseRequest(request);
  if (!authResult.ok) {
    return jsonResponse({ error: authResult.error }, authResult.status);
  }

  const rate = checkRateLimit(authResult.user.uid, "recipes", 30, 60_000);
  if (!rate.allowed) {
    return jsonResponse(
      { error: "Terlalu banyak permintaan resep AI. Coba sebentar lagi." },
      429,
      { "Retry-After": String(rate.retryAfterSec) },
    );
  }

  const parsedBody = await parseJsonBody<RecipesRequestBody>(request, 16 * 1024);
  if (!parsedBody.ok) {
    return jsonResponse({ error: parsedBody.error }, parsedBody.status);
  }

  const fruitName = String(parsedBody.data.fruitName || "")
    .replace(/[^a-zA-Z0-9\s()/-]/g, "")
    .trim()
    .slice(0, 48);

  if (!fruitName) {
    return jsonResponse({ error: "Nama buah tidak valid." }, 400);
  }

  const kategori =
    parsedBody.data.kategori === "minuman" ? "minuman" : "makanan";
  const freshnessNum =
    typeof parsedBody.data.freshness === "number" &&
    parsedBody.data.freshness >= 0 &&
    parsedBody.data.freshness <= 100
      ? Math.round(parsedBody.data.freshness)
      : undefined;

  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey) {
    return jsonResponse(
      { error: "Konfigurasi GEMINI_API_KEY di server belum diatur." },
      500,
    );
  }

  const kategoriLabel =
    kategori === "makanan"
      ? "Olahan Makanan (camilan, kue, sarapan, atau hidangan penutup)"
      : "Olahan Minuman (jus, smoothie, infused water, atau mocktail sehat)";

  const freshnessContext =
    freshnessNum !== undefined
      ? `Tingkat kesegaran buah saat di-scan adalah ${freshnessNum}%. Sesuaikan teknik pengolahannya dengan kondisi kesegaran tersebut.`
      : "";

  const prompt = `Buatkan 3 ide resep ${kategoriLabel} berbahan utama buah "${fruitName}" dalam Bahasa Indonesia yang praktis, lezat, dan mendukung konsep zero-waste.
${freshnessContext}
Kembalikan respons MURNI dalam format JSON array berisi 3 objek dengan struktur berikut:
[
  {
    "title": "Nama Resep",
    "subtitle": "Deskripsi singkat 1 kalimat menarik",
    "prepTime": "contoh: 15 Menit",
    "difficulty": "Mudah / Sedang",
    "calories": "contoh: 185 kkal",
    "ingredients": ["bahan 1 dengan takaran", "bahan 2 dengan takaran"],
    "steps": ["langkah 1", "langkah 2", "langkah 3"]
  }
]`;

  for (const model of GEMINI_MODELS) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": geminiKey,
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: "application/json",
            },
          }),
        },
      );
      clearTimeout(timeoutId);

      const data: any = await response.json();
      if (!response.ok) continue;

      const parts = data?.candidates?.[0]?.content?.parts;
      const textResponse = Array.isArray(parts)
        ? parts
            .filter(
              (part: any) => typeof part.text === "string" && !part.thought,
            )
            .map((part: any) => part.text)
            .join("")
        : "";

      if (textResponse) {
        const cleanJson = textResponse
          .replace(/```json/g, "")
          .replace(/```/g, "")
          .trim();
        const parsedList = JSON.parse(cleanJson);
        if (Array.isArray(parsedList) && parsedList.length > 0) {
          return jsonResponse({ recipes: parsedList });
        }
      }
    } catch {
      clearTimeout(timeoutId);
    }
  }

  return jsonResponse({ error: "Gagal membuat resep AI saat ini." }, 502);
}
