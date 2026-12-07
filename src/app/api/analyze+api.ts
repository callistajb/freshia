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

interface AnalyzeRequestBody {
  imageBase64?: string;
  mode?: "Bisnis" | "Pribadi";
  parameters?: {
    panjang?: string;
    lebar?: string;
    tinggi?: string;
    berat?: string;
    jumlahBuah?: string;
  };
}

const GEMINI_MODELS: string[] = [
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
  process.env.GEMINI_MODEL || "",
].filter((name, index, list) => Boolean(name) && list.indexOf(name) === index);

const sanitizeShortText = (val: unknown, maxLen = 32): string =>
  String(val ?? "")
    .replace(/[\r\n`<>]/g, " ")
    .trim()
    .slice(0, maxLen);

const callGeminiModel = async (
  model: string,
  apiKey: string,
  prompt: string,
  base64Image: string,
) => {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 11000);

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              { inlineData: { mimeType: "image/jpeg", data: base64Image } },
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
              detectedFruitName: { type: "STRING" },
              freshnessPercentage: { type: "NUMBER" },
              ripenessStage: { type: "STRING" },
              daysToRipe: { type: "NUMBER" },
              daysToSpoil: { type: "NUMBER" },
              estimatedCount: { type: "NUMBER" },
              estimatedWeightGrams: { type: "NUMBER" },
              salvageValue: { type: "STRING" },
              shelfLife: { type: "STRING" },
              recipe: { type: "STRING" },
            },
            required: [
              "detectedFruitName",
              "freshnessPercentage",
              "ripenessStage",
              "daysToRipe",
              "daysToSpoil",
              "estimatedCount",
              "estimatedWeightGrams",
              "salvageValue",
              "shelfLife",
              "recipe",
            ],
          },
        },
      }),
    });
  } catch (err: any) {
    if (err?.name === "AbortError") {
      const timeoutErr: any = new Error("Waktu tunggu Gemini habis (timeout)");
      timeoutErr.status = 503;
      throw timeoutErr;
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }

  const data: any = await response.json();

  if (!response.ok) {
    const error: any = new Error(
      data?.error?.message || `Gemini mengembalikan error ${response.status}`,
    );
    error.status = response.status;
    throw error;
  }

  if (data?.promptFeedback?.blockReason) {
    throw new Error(
      `Permintaan diblokir oleh Gemini (${data.promptFeedback.blockReason})`,
    );
  }

  const parts = data?.candidates?.[0]?.content?.parts;
  const textResponse = Array.isArray(parts)
    ? parts
        .filter((part: any) => typeof part.text === "string" && !part.thought)
        .map((part: any) => part.text)
        .join("")
    : "";

  if (!textResponse) {
    throw new Error("Gemini tidak mengembalikan jawaban (respons kosong).");
  }

  const cleanJsonString = textResponse
    .replace(/```json/g, "")
    .replace(/```/g, "")
    .trim();
  const result = JSON.parse(cleanJsonString);

  const freshness = Number.parseFloat(String(result.freshnessPercentage));
  const rawStage = String(result.ripenessStage ?? "ripe").toLowerCase().trim();
  const validStage = ["unripe", "ripe", "overripe", "spoiled"].includes(rawStage)
    ? rawStage
    : freshness <= 15
      ? "spoiled"
      : freshness < 45
        ? "overripe"
        : "ripe";
  const parsedDaysToRipe = Math.max(
    0,
    Math.min(14, Math.round(Number(result.daysToRipe) || 0)),
  );
  const parsedDaysToSpoil = Math.max(
    0,
    Math.min(30, Math.round(Number(result.daysToSpoil) || 0)),
  );
  const parsedCount = Math.max(
    0,
    Math.min(500, Math.round(Number(result.estimatedCount) || 0)),
  );
  const parsedWeight = Math.max(
    0,
    Math.min(500000, Math.round(Number(result.estimatedWeightGrams) || 0)),
  );

  return {
    detectedFruitName: String(result.detectedFruitName ?? "").trim(),
    freshnessPercentage: Number.isNaN(freshness)
      ? 0
      : Math.min(100, Math.max(0, Math.round(freshness / 5) * 5)),
    ripenessStage: validStage,
    daysToRipe: validStage === "unripe" ? Math.max(1, parsedDaysToRipe) : 0,
    daysToSpoil:
      validStage === "spoiled"
        ? 0
        : validStage === "unripe"
          ? Math.max(parsedDaysToRipe + 2, parsedDaysToSpoil)
          : Math.max(1, parsedDaysToSpoil),
    estimatedCount: parsedCount,
    estimatedWeightGrams: parsedWeight,
    salvageValue: String(result.salvageValue ?? "-"),
    shelfLife: String(result.shelfLife ?? "-"),
    recipe: String(result.recipe ?? "-"),
  };
};

export async function POST(request: Request): Promise<Response> {
  const authResult = await verifyFirebaseRequest(request);
  if (!authResult.ok) {
    return jsonResponse({ error: authResult.error }, authResult.status);
  }

  const rate = checkRateLimit(authResult.user.uid, "analyze", 20, 60_000);
  if (!rate.allowed) {
    return jsonResponse(
      { error: "Terlalu banyak permintaan scan. Silakan tunggu sebentar." },
      429,
      { "Retry-After": String(rate.retryAfterSec) },
    );
  }

  // Batas maksimum ~6 MB base64 JSON
  const parsedBody = await parseJsonBody<AnalyzeRequestBody>(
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

  const mode: "Bisnis" | "Pribadi" =
    parsedBody.data.mode === "Bisnis" ? "Bisnis" : "Pribadi";
  const params = parsedBody.data.parameters || {};

  // 1. Deteksi awal Roboflow Computer Vision (Server-Only Key)
  const roboflowKey = process.env.ROBOFLOW_API_KEY;
  const roboflowModel = process.env.ROBOFLOW_MODEL_ID;

  let rawClass = "Buah";
  let confidenceScore = "0";

  if (roboflowKey && roboflowModel) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);
      const roboResponse = await fetch(
        `https://detect.roboflow.com/${roboflowModel}?api_key=${encodeURIComponent(roboflowKey)}`,
        {
          method: "POST",
          signal: controller.signal,
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: rawBase64,
        },
      );
      clearTimeout(timeoutId);
      const roboData: any = await roboResponse.json();
      if (roboData?.predictions && roboData.predictions.length > 0) {
        rawClass = String(roboData.predictions[0].class || "Buah");
        confidenceScore = (
          Number(roboData.predictions[0].confidence || 0) * 100
        ).toFixed(1);
      }
    } catch {
      rawClass = "Buah";
    }
  }

  // 2. Analisis multimodal Google Gemini Vision (Server-Only Key & System Prompt)
  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey) {
    return jsonResponse(
      { error: "Konfigurasi GEMINI_API_KEY di server belum diatur." },
      500,
    );
  }

  const detailParameter =
    mode === "Bisnis"
      ? `Mode Bisnis (stok komersial/keranjang). Dimensi wadah: Panjang ${sanitizeShortText(params.panjang) || "-"} cm, Lebar ${sanitizeShortText(params.lebar) || "-"} cm, Tinggi ${sanitizeShortText(params.tinggi) || "-"} cm.`
      : `Mode Pribadi (konsumsi rumah tangga). ${params.jumlahBuah ? `Jumlah buah: ${sanitizeShortText(params.jumlahBuah)} buah.` : ""} ${params.berat ? `Estimasi berat buah: ${sanitizeShortText(params.berat)}.` : ""} ${!params.jumlahBuah && !params.berat ? "Tidak ada info berat/jumlah." : ""}`;

  const prompt = `Kamu adalah ahli agronomi dan botani buah profesional untuk aplikasi Freshia.
Analisis gambar buah ini secara visual murni dari nol.
Parameter pengguna: ${detailParameter}

ATURAN PENILAIAN WAJIB:
1. VALIDASI OBJEK BUKAN BUAH:
   - Jika foto berisi benda mati, tembok, wajah, layar, teks, atau bukan buah sama sekali: kembalikan "detectedFruitName": "Bukan Buah", "freshnessPercentage": 0, "salvageValue": "Rp0", "shelfLife": "0 hari", dan "recipe": "Tidak ada buah yang terdeteksi dalam gambar.".

2. IDENTIFIKASI NAMA BUAH SPESIFIK (TERMASUK BUAH LANGKA/EKSOTIS):
   - Amati ciri botani kulit, bentuk, dan tangkai secara teliti.
   - Buah berkulit keras/berkayu kuning kecokelatan berbentuk bulat dengan bercak alami seperti Bael (Maja / Aegle marmelos) WAJIB dinamai "Buah Bael (Maja)", JANGAN disebut Kedondong atau Jeruk.
   - Tulis nama buah yang paling tepat dalam Bahasa Indonesia (contoh: "Buah Bael (Maja)", "Pisang", "Apel Merah", "Kedondong", "Sawo", "Srikaya").

3. RUBRIK PENILAIAN KESEGARAN VISUAL KETAT (0 - 100):
   - 85% - 100% (Sangat Segar): Kulit mulus, warna cerah seragam, tangkai hijau/kokoh, tanpa memar, retak, atau bercak cokelat.
   - 65% - 84% (Segar / Matang Siap Konsumsi): Buah matang optimal dengan kulit kencang. Pada pisang, hanya boleh ada bintik cokelat sangat kecil terpisah (<10% permukaan kulit) dan tangkai masih kuning/hijau.
   - 40% - 64% (Menurun / Harus Segera Diolah): Kulit mulai kusam, keriput ringan, bercak cokelat mulai melebar (15% - 30% permukaan), atau ujung tangkai mulai mengering/menghitam. Sisa masa simpan maksimal 1 hari.
   - 1% - 39% (Tidak Segar / Hampir Busuk / Busuk): Bercak cokelat/hitam sudah melebar dan menyatu (>30% permukaan kulit seperti pisang terlalu matang/busuk), tangkai hitam layu, kulit lembek berair, retak, atau berjamur. Wajib beri skor di bawah 35% dan masa simpan "Hari ini terakhir".

4. SIKLUS KEMATANGAN, SKALA VISUAL, EKONOMI & MASA SIMPAN:
   - "ripenessStage": WAJIB pilih tepat satu nilai: "unripe" (belum matang/mentah, misal pisang hijau, mangga mengkal, alpukat keras), "ripe" (matang optimal siap makan), "overripe" (terlalu matang / hampir busuk, harus diolah hari ini), atau "spoiled" (sudah busuk / berjamur / tidak layak makan).
   - "daysToRipe": Jumlah hari menuju matang (isi 0 jika sudah "ripe"/"overripe"/"spoiled"; isi 1-5 jika "unripe").
   - "daysToSpoil": Total estimasi hari dari HARI INI sampai buah melewati masa layak makan/busuk (isi 0 jika sudah "spoiled"; isi 1 jika "overripe"; jika "unripe" maka daysToSpoil harus lebih besar dari daysToRipe, misal matang 2 hari lagi + layak makan 4 hari = 6).
   - "estimatedCount": Perkiraan jumlah buah yang terlihat di foto (bilangan bulat, 0 jika bukan buah).
   - "estimatedWeightGrams": Perkiraan total berat buah yang terlihat dalam gram (0 jika bukan buah).
   - "salvageValue": Jika Mode Bisnis, hitung estimasi harga jual wajar & estimasi keuntungan dalam format "Rp25.000 | Rp8.000" berdasarkan dimensi wadah (P x L x T) atau kondisi buah. Jika Mode Pribadi, tulis estimasi nilai ekonomisnya seperti "Rp15.000" (turunkan drastis jika skor < 40%).
   - "shelfLife": Prediksi singkat dalam Bahasa Indonesia (contoh: "Matang dalam 2 hari lagi", "4 - 5 hari lagi", "Hari ini terakhir", atau "Melewati masa layak makan").
   - "recipe": Berikan 2 ide olahan sesuai fase kematangan ("unripe" -> rujak/asinan/tips pemeraman; "ripe" -> salad/jus segar; "overripe" -> bolu/smoothie/selai zero-waste; "spoiled" -> Eco-Enzyme 3:1:10 dan Pupuk Kompos Organik, JANGAN sarankan untuk dimakan) dengan format "Nama 1: deskripsi singkat\nNama 2: deskripsi singkat".

Kembalikan respons MURNI dalam format JSON sesuai schema tanpa markdown backticks.`;

  let lastError: any = null;
  for (const model of GEMINI_MODELS) {
    try {
      const analysis = await callGeminiModel(model, geminiKey, prompt, rawBase64);
      const detected =
        analysis.detectedFruitName &&
        analysis.detectedFruitName.toLowerCase() !== "bukan buah"
          ? analysis.detectedFruitName
          : analysis.detectedFruitName?.toLowerCase() === "bukan buah"
            ? "Buah"
            : rawClass;

      return jsonResponse({
        detection: detected,
        confidence: confidenceScore,
        analysis,
      });
    } catch (err: any) {
      lastError = err;
      if (
        /API key not valid|API_KEY_INVALID|invalid API key/i.test(
          String(err?.message || ""),
        )
      ) {
        break;
      }
      if (err?.status === 503 || err?.status === 429) {
        await new Promise((r) => setTimeout(r, 900));
        try {
          const retryAnalysis = await callGeminiModel(
            model,
            geminiKey,
            prompt,
            rawBase64,
          );
          const detected =
            retryAnalysis.detectedFruitName &&
            retryAnalysis.detectedFruitName.toLowerCase() !== "bukan buah"
              ? retryAnalysis.detectedFruitName
              : "Buah";
          return jsonResponse({
            detection: detected,
            confidence: confidenceScore,
            analysis: retryAnalysis,
          });
        } catch (retryErr: any) {
          lastError = retryErr;
        }
      }
      if (![400, 404, 429, 500, 503].includes(err?.status)) break;
    }
  }

  // Fallback jika Roboflow berhasil mendeteksi buah namun Gemini sibuk
  if (rawClass !== "Buah" && Number(confidenceScore) > 30) {
    const lowerRoboflow = rawClass.toLowerCase();
    const isUnfreshFromRoboflow =
      lowerRoboflow.includes("unfresh") ||
      lowerRoboflow.includes("rotten") ||
      lowerRoboflow.includes("busuk");
    const cleanName =
      rawClass
        .replace(/fresh|unfresh|rotten|banana/gi, (m) =>
          m.toLowerCase() === "banana" ? "Pisang" : "",
        )
        .trim() || "Buah";

    return jsonResponse({
      detection: cleanName,
      confidence: confidenceScore,
      analysis: {
        detectedFruitName: cleanName,
        freshnessPercentage: isUnfreshFromRoboflow ? 25 : 80,
        salvageValue: isUnfreshFromRoboflow ? "Rp5.000" : "Rp15.000",
        shelfLife: isUnfreshFromRoboflow
          ? "Hari ini terakhir"
          : "4 - 5 hari lagi",
        recipe: isUnfreshFromRoboflow
          ? "Bolu Kukus Buah: Haluskan buah matang untuk campuran adonan kue\nSmoothie Dingin: Blender dengan susu dan es batu"
          : "Salad Buah Segar: Potong dadu dan sajikan dingin\nJus Alami: Blender dengan sedikit madu",
      },
    });
  }

  const statusCode =
    lastError?.status && [400, 429, 503].includes(lastError.status)
      ? lastError.status
      : 502;
  return jsonResponse(
    { error: lastError?.message || "Server AI sedang sibuk. Coba lagi nanti." },
    statusCode,
  );
}
