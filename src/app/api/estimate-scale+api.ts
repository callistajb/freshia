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

interface EstimateScaleRequest {
  imageBase64?: string;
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

  const rate = checkRateLimit(authResult.user.uid, "estimate-scale", 30, 60_000);
  if (!rate.allowed) {
    return jsonResponse(
      { error: "Terlalu banyak permintaan estimasi skala." },
      429,
      { "Retry-After": String(rate.retryAfterSec) },
    );
  }

  const parsedBody = await parseJsonBody<EstimateScaleRequest>(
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

  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey) {
    return jsonResponse(
      { error: "Konfigurasi GEMINI_API_KEY di server belum diatur." },
      500,
    );
  }

  const prompt = `Analisis foto ini secara cepat untuk memperkirakan skala buah yang terlihat.
Jika tidak ada buah di foto, kembalikan isFruit=false dan angka 0.
Jika ada buah:
1. Hitung perkiraan jumlah buah terlihat (estimatedCount, bilangan bulat 1-200).
2. Perkirakan total berat semua buah yang terlihat dalam gram berdasarkan ukuran rata-rata jenis buah tersebut (estimatedWeightGrams, misal 1 apel ~180g, 1 sisir pisang ~900g).
3. Perkirakan dimensi wadah/keranjang atau area tumpukan buah dalam cm (panjangCm, lebarCm, tinggiCm, bilangan bulat realistis).
4. Berikan ringkasan sangat singkat dalam Bahasa Indonesia pada scaleSummary (contoh: "Estimasi AI: ~3 buah (±500g)").

Kembalikan JSON murni sesuai schema.`;

  for (const model of GEMINI_MODELS) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 13000);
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
            contents: [
              {
                parts: [
                  { text: prompt },
                  { inlineData: { mimeType: "image/jpeg", data: rawBase64 } },
                ],
              },
            ],
            generationConfig: {
              temperature: 0,
              topP: 0.01,
              topK: 1,
              responseMimeType: "application/json",
              responseSchema: {
                type: "OBJECT",
                properties: {
                  isFruit: { type: "BOOLEAN" },
                  estimatedCount: { type: "NUMBER" },
                  estimatedWeightGrams: { type: "NUMBER" },
                  panjangCm: { type: "NUMBER" },
                  lebarCm: { type: "NUMBER" },
                  tinggiCm: { type: "NUMBER" },
                  scaleSummary: { type: "STRING" },
                },
                required: [
                  "isFruit",
                  "estimatedCount",
                  "estimatedWeightGrams",
                  "panjangCm",
                  "lebarCm",
                  "tinggiCm",
                  "scaleSummary",
                ],
              },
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

      if (!textResponse) continue;
      const cleanJson = textResponse
        .replace(/```json/g, "")
        .replace(/```/g, "")
        .trim();
      const parsed = JSON.parse(cleanJson);

      const isFruit = Boolean(parsed.isFruit);
      const estimatedCount = isFruit
        ? Math.min(500, Math.max(1, Math.round(Number(parsed.estimatedCount) || 1)))
        : 0;
      const estimatedWeightGrams = isFruit
        ? Math.min(
            500000,
            Math.max(20, Math.round((Number(parsed.estimatedWeightGrams) || 200) / 10) * 10),
          )
        : 0;
      const panjangCm = isFruit
        ? Math.min(300, Math.max(5, Math.round(Number(parsed.panjangCm) || 20)))
        : 0;
      const lebarCm = isFruit
        ? Math.min(300, Math.max(5, Math.round(Number(parsed.lebarCm) || 15)))
        : 0;
      const tinggiCm = isFruit
        ? Math.min(200, Math.max(5, Math.round(Number(parsed.tinggiCm) || 10)))
        : 0;

      const formattedWeight =
        estimatedWeightGrams >= 1000
          ? `${Number((estimatedWeightGrams / 1000).toFixed(1))}kg`
          : `${estimatedWeightGrams}g`;

      return jsonResponse({
        isFruit,
        estimatedCount,
        estimatedWeightGrams,
        formattedWeight,
        dimensionsCm: {
          panjang: panjangCm,
          lebar: lebarCm,
          tinggi: tinggiCm,
        },
        scaleSummary:
          String(parsed.scaleSummary || "").trim() ||
          (isFruit
            ? `Estimasi AI: ~${estimatedCount} buah (${formattedWeight})`
            : "Tidak ada buah terdeteksi"),
      });
    } catch {
      clearTimeout(timeoutId);
    }
  }

  return jsonResponse(
    { error: "Estimasi skala AI sedang sibuk; Anda tetap bisa mengisi manual." },
    502,
  );
}
