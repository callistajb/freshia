"""Generate the Freshia Week 14 presentation deck."""

from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Inches, Pt


ROOT = Path(__file__).resolve().parent
OUTPUT = ROOT / "FRESHIA_Week14_Presentation.pptx"

RED = "C8201B"
DARK_RED = "9A1B17"
LIGHT = "FFFBFB"
INK = "2E2020"
MUTED = "765E5E"
PALE = "FCE8E8"
WHITE = "FFFFFF"
GREEN = "2F7A55"
AMBER = "A45A00"
LINE = "EADADA"
FONT = "Aptos"


def rgb(value: str) -> RGBColor:
    return RGBColor.from_string(value)


def add_box(slide, x, y, w, h, fill, *, line=None, radius=True):
    shape_type = MSO_SHAPE.ROUNDED_RECTANGLE if radius else MSO_SHAPE.RECTANGLE
    shape = slide.shapes.add_shape(
        shape_type, Inches(x), Inches(y), Inches(w), Inches(h)
    )
    shape.fill.solid()
    shape.fill.fore_color.rgb = rgb(fill)
    shape.line.color.rgb = rgb(line or fill)
    if radius:
        shape.adjustments[0] = 0.12
    return shape


def add_text(
    slide,
    text,
    x,
    y,
    w,
    h,
    *,
    size=16,
    color=INK,
    bold=False,
    align=PP_ALIGN.LEFT,
    valign=MSO_ANCHOR.TOP,
    margin=0,
    font=FONT,
):
    box = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    frame = box.text_frame
    frame.clear()
    frame.word_wrap = True
    frame.margin_left = Inches(margin)
    frame.margin_right = Inches(margin)
    frame.margin_top = Inches(margin)
    frame.margin_bottom = Inches(margin)
    frame.vertical_anchor = valign
    for index, line in enumerate(text.split("\n")):
        paragraph = frame.paragraphs[0] if index == 0 else frame.add_paragraph()
        paragraph.text = line
        paragraph.alignment = align
        paragraph.space_after = Pt(3)
        paragraph.font.name = font
        paragraph.font.size = Pt(size)
        paragraph.font.bold = bold
        paragraph.font.color.rgb = rgb(color)
    return box


def add_pill(slide, label, x, y, w, *, fill=PALE, color=DARK_RED):
    add_box(slide, x, y, w, 0.32, fill)
    add_text(
        slide,
        label,
        x + 0.08,
        y + 0.035,
        w - 0.16,
        0.23,
        size=9,
        color=color,
        bold=True,
        align=PP_ALIGN.CENTER,
        valign=MSO_ANCHOR.MIDDLE,
    )


def base_slide(prs, section, title, page):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    slide.background.fill.solid()
    slide.background.fill.fore_color.rgb = rgb(LIGHT)
    add_box(slide, 0, 0, 13.333, 0.11, RED, radius=False)
    add_text(slide, section.upper(), 0.62, 0.36, 4.0, 0.25, size=9, color=RED, bold=True)
    add_text(slide, title, 0.62, 0.68, 12.0, 0.52, size=27, color=DARK_RED, bold=True)
    add_box(slide, 0.62, 7.12, 12.08, 0.012, LINE, radius=False)
    add_text(slide, "FRESHIA  •  IF671  •  KELOMPOK 5 UMN", 0.64, 7.18, 8.0, 0.18, size=8, color=MUTED)
    add_text(slide, f"{page:02d}", 12.15, 7.16, 0.52, 0.2, size=9, color=DARK_RED, bold=True, align=PP_ALIGN.RIGHT)
    return slide


def add_card(slide, x, y, w, h, title, body, *, accent=RED, body_size=13):
    add_box(slide, x, y, w, h, WHITE, line=LINE)
    add_box(slide, x, y, 0.08, h, accent, radius=False)
    add_text(slide, title, x + 0.24, y + 0.18, w - 0.46, 0.34, size=15, color=DARK_RED, bold=True)
    add_text(slide, body, x + 0.24, y + 0.62, w - 0.48, h - 0.76, size=body_size, color=INK)


def build_deck():
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    prs.core_properties.title = "FRESHIA — Week 14 Presentation"
    prs.core_properties.subject = "IF671 Mobile Cross Platform Programming"
    prs.core_properties.author = "Kelompok 5 UMN"
    prs.core_properties.keywords = "Freshia, Expo, fruit freshness, zero-waste"

    # 1. Cover
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    slide.background.fill.solid()
    slide.background.fill.fore_color.rgb = rgb(LIGHT)
    add_box(slide, 0, 0, 4.2, 7.5, DARK_RED, radius=False)
    add_box(slide, 0.62, 0.68, 1.05, 0.11, "F4B2AE", radius=False)
    add_text(slide, "WEEK 14\nFINAL PRESENTATION", 0.62, 0.96, 3.05, 0.86, size=14, color=WHITE, bold=True)
    add_text(slide, "FRESHIA", 0.62, 2.45, 3.05, 0.74, size=35, color=WHITE, bold=True)
    add_text(slide, "AI-Powered Fruit\nFreshness & Zero-Waste App", 0.62, 3.28, 3.12, 1.05, size=20, color="FCE8E8", bold=True)
    add_text(slide, "IF671 · Mobile Cross Platform Programming", 0.62, 5.9, 3.2, 0.53, size=12, color="F7D8D6")
    add_text(slide, "KELOMPOK 5 UMN", 4.85, 0.82, 6.2, 0.35, size=12, color=RED, bold=True)
    add_text(
        slide,
        "Mengenali kesegaran.\nMenyelamatkan nilai.\nMengurangi food waste.",
        4.85,
        1.42,
        7.35,
        1.65,
        size=27,
        color=DARK_RED,
        bold=True,
    )
    add_box(slide, 4.85, 3.48, 7.75, 0.02, LINE, radius=False)
    add_text(
        slide,
        "Callista Jasmine Bandono\nAlya Azzahra\nAlya Virgia Aurelline\nRio Hawari Putra Hakim",
        4.85,
        3.82,
        6.3,
        1.52,
        size=16,
        color=INK,
    )
    add_text(slide, "Universitas Multimedia Nusantara  ·  2026", 4.85, 6.3, 6.4, 0.3, size=11, color=MUTED)
    add_box(slide, 11.55, 5.78, 0.82, 0.82, RED)
    add_box(slide, 11.83, 5.48, 0.16, 0.55, GREEN, radius=False)
    add_text(slide, "●", 11.69, 5.88, 0.55, 0.45, size=31, color=WHITE, align=PP_ALIGN.CENTER)

    # 2. Problem and solution
    slide = base_slide(prs, "01 · Case Study", "Masalah nyata, solusi yang bisa dipakai", 2)
    add_card(
        slide,
        0.62,
        1.48,
        5.88,
        2.05,
        "Food loss & waste",
        "Laporan Week 11 merujuk kajian Bappenas: buah dan sayur mengalami kerugian sepanjang rantai pasok hingga konsumsi. Tanpa visibilitas kesegaran, stok layak olah berisiko menjadi dead stock atau dibuang.",
        accent=RED,
        body_size=13,
    )
    add_card(
        slide,
        6.78,
        1.48,
        5.93,
        2.05,
        "Freshia",
        "Scan foto buah → estimasi kesegaran & sisa masa simpan → nilai jual untuk bisnis atau ide olahan zero-waste untuk rumah tangga. Hasil scan dapat ditinjau kembali lewat riwayat dan reminder.",
        accent=GREEN,
        body_size=13,
    )
    add_text(slide, "DUA PERSONA", 0.65, 3.86, 2.0, 0.25, size=10, color=RED, bold=True)
    add_card(
        slide,
        0.62,
        4.22,
        5.88,
        2.13,
        "Pak Budi · Bisnis",
        "Stok krat/palet sulit disortir satu per satu.\nButuh perkiraan harga jual sisa dan keuntungan sebelum buah kehilangan nilai.",
        accent=DARK_RED,
        body_size=13,
    )
    add_card(
        slide,
        6.78,
        4.22,
        5.93,
        2.13,
        "Ibu Dina / Anak Kos · Pribadi",
        "Tidak selalu punya timbangan atau ide mengolah buah.\nButuh input jumlah yang mudah, countdown, resep, dan cara menyimpan buah.",
        accent="D88A83",
        body_size=13,
    )
    add_text(
        slide,
        "Sumber masalah: ringkasan persona dan kajian Bappenas yang dirujuk dalam report-week-11.md; laporan tidak mencantumkan angka FLW spesifik.",
        0.66,
        6.57,
        11.9,
        0.25,
        size=8,
        color=MUTED,
    )

    # 3. Live demo
    slide = base_slide(prs, "02 · Product Walkthrough", "Live Demo Walkthrough · 6 menit", 3)
    steps = [
        ("0:00", "Welcome & autentikasi", "Sign In, tombol Google, form Sign Up"),
        ("0:25", "Scanner Bisnis", "Foto krat + dimensi P×L×T"),
        ("1:35", "Hasil Bisnis", "Gauge, masa jual, harga & keuntungan"),
        ("2:10", "Scanner Pribadi", "Toggle jumlah/berat + preset chips"),
        ("3:20", "Resep zero-waste", "Detail resep, bahan, simpan bookmark"),
        ("4:20", "Fitur pendukung", "History filter → Reminder → Profil"),
    ]
    for index, (time, title, subtitle) in enumerate(steps):
        y = 1.48 + index * 0.78
        add_box(slide, 0.76, y + 0.08, 0.15, 0.15, RED)
        if index < len(steps) - 1:
            add_box(slide, 0.82, y + 0.25, 0.025, 0.53, LINE, radius=False)
        add_text(slide, time, 1.12, y, 0.72, 0.26, size=11, color=RED, bold=True)
        add_text(slide, title, 1.95, y - 0.02, 3.65, 0.29, size=14, color=DARK_RED, bold=True)
        add_text(slide, subtitle, 1.95, y + 0.31, 4.15, 0.32, size=10, color=MUTED)
    add_box(slide, 7.0, 1.56, 5.55, 2.12, PALE)
    add_text(slide, "AKUN DEMO", 7.32, 1.9, 2.2, 0.25, size=10, color=RED, bold=True)
    add_text(slide, "Akun uji tim / Google presenter", 7.32, 2.32, 4.7, 0.45, size=17, color=DARK_RED, bold=True)
    add_text(slide, "Tanpa password di deck. Siapkan sesi sebelum demo; Google Web bergantung pada Authorized Domains.", 7.32, 2.9, 4.7, 0.56, size=11, color=INK)
    add_card(
        slide,
        7.0,
        4.02,
        5.55,
        1.55,
        "Backup",
        "Jika auth/AI gagal: jangan retry berulang. Putar video demo offline atau tunjukkan screenshot latihan yang terverifikasi.",
        accent=AMBER,
        body_size=12,
    )
    add_pill(slide, "LIVE DEMO  ·  6:00", 7.0, 5.88, 1.75)
    add_text(slide, "Urutan: Welcome/Auth → Bisnis → Hasil → Pribadi → Resep → History → Reminder → Profil", 0.8, 6.56, 11.9, 0.26, size=10, color=MUTED)

    # 4. Architecture and stack
    slide = base_slide(prs, "03 · Architecture", "Arsitektur sistem & tech stack", 4)
    add_text(slide, "APLIKASI CROSS-PLATFORM", 0.72, 1.45, 2.65, 0.25, size=9, color=RED, bold=True)
    layers = [
        ("React Native 0.88 · Expo SDK 58 · Expo Router", "UI mobile & web · camera/gallery · file-based routes", RED),
        ("Firebase Authentication + Cloud Firestore", "5 koleksi: users · scan_history · saved_recipes · reminders · app_feedback", DARK_RED),
        ("Server API Proxy · Expo Router", "/api/analyze · /api/recipes · /api/upload · Firebase token guard", "B65B54"),
    ]
    for i, (head, sub, color) in enumerate(layers):
        y = 1.84 + i * 0.92
        add_box(slide, 0.72, y, 5.35, 0.7, WHITE, line=LINE)
        add_box(slide, 0.72, y, 0.08, 0.7, color, radius=False)
        add_text(slide, head, 0.96, y + 0.12, 4.85, 0.22, size=12, color=DARK_RED, bold=True)
        add_text(slide, sub, 0.96, y + 0.39, 4.85, 0.22, size=9, color=MUTED)
        if i < 2:
            add_text(slide, "↓", 3.16, y + 0.68, 0.3, 0.25, size=14, color=RED, bold=True, align=PP_ALIGN.CENTER)
    add_text(slide, "HYBRID AI PIPELINE", 6.65, 1.45, 2.6, 0.25, size=9, color=RED, bold=True)
    add_card(slide, 6.65, 1.84, 2.52, 1.15, "Roboflow", "Deteksi awal objek\nTimeout 8s", accent=RED, body_size=10)
    add_card(slide, 9.48, 1.84, 2.97, 1.15, "Gemini Vision", "Analisis fase, skor, masa simpan & ide olahan", accent=DARK_RED, body_size=10)
    add_text(slide, "→", 9.2, 2.25, 0.25, 0.3, size=17, color=RED, bold=True, align=PP_ALIGN.CENTER)
    add_box(slide, 6.65, 3.25, 5.8, 0.78, PALE)
    add_text(slide, "Multi-model fallback · retry saat 503/429 · deterministic cache", 6.92, 3.43, 5.3, 0.26, size=11, color=DARK_RED, bold=True)
    add_text(slide, "Timeout: laporan Week 11 menyebut 10s; implementasi analyze API memakai AbortController 11s untuk Gemini.", 6.92, 3.73, 5.3, 0.22, size=8, color=MUTED)
    add_card(slide, 6.65, 4.3, 2.78, 1.22, "Media", "Cloudinary via server proxy\nAPI key tidak dikirim client", accent=GREEN, body_size=10)
    add_card(slide, 9.67, 4.3, 2.78, 1.22, "Offline-first", "AsyncStorage cache\nFirestore sync saat online", accent=AMBER, body_size=10)
    add_text(slide, "Keamanan: API proxy memverifikasi Firebase ID token; Firestore rules membatasi akses berbasis UID.", 0.78, 6.42, 11.9, 0.3, size=10, color=MUTED)

    # 5. Testing and deployment
    slide = base_slide(prs, "04 · Quality & Release", "Testing & deployment summary", 5)
    add_card(slide, 0.62, 1.5, 3.85, 1.68, "Automated · repo saat ini", "npm test: 18/18 lulus.\nCoverage runner saat ini: 80,17% line untuk file yang terinstrumentasi.", accent=GREEN, body_size=12)
    add_card(slide, 4.73, 1.5, 3.85, 1.68, "Week 11 · laporan historis", "14 unit + 5 API cases; 8 QA: 7 pass, 1 partial (Google Web OAuth).\n98,68% line coverage untuk modul utilitas inti.", accent=RED, body_size=11)
    add_card(slide, 8.84, 1.5, 3.87, 1.68, "Latency · bukti tersedia", "NFR-01 ≤ 8s.\nReport Week 11 mencatat 3,2–4,5s; angka 3,24s belum dibuktikan log repo.", accent=AMBER, body_size=11)
    add_text(slide, "CI/CD", 0.68, 3.52, 1.0, 0.26, size=10, color=RED, bold=True)
    add_text(slide, "GitHub Actions → install → TypeScript check → npm test → Expo web export → artifact", 1.42, 3.5, 10.7, 0.35, size=12, color=INK, bold=True)
    add_box(slide, 0.65, 4.08, 5.82, 1.45, WHITE, line=LINE)
    add_text(slide, "TERKONFIRMASI DOKUMENTASI", 0.93, 4.33, 3.4, 0.24, size=10, color=GREEN, bold=True)
    add_text(slide, "Web staging Expo EAS Hosting tersedia; aplikasi juga disebut dapat dijalankan melalui Expo Go.", 0.93, 4.73, 5.05, 0.54, size=12, color=INK)
    add_box(slide, 6.78, 4.08, 5.82, 1.45, "FFF3DD", line="F0D8A7")
    add_text(slide, "PERLU BUKTI TAMBAHAN", 7.06, 4.33, 3.4, 0.24, size=10, color=AMBER, bold=True)
    add_text(slide, "Play Store Closed Testing belum memiliki status/link bukti di report atau deployment docs yang ditinjau.", 7.06, 4.73, 5.05, 0.54, size=12, color=INK)
    add_text(slide, "Angka W11 bersifat historis; B14.1–B14.3 di report-week-11.md masih berstatus N/A. Laporkan hasil final hanya setelah bukti rilis/tes diperbarui.", 0.72, 5.92, 11.8, 0.54, size=10, color=MUTED)

    # 6. Retrospective, contributions and future work
    slide = base_slide(prs, "05 · Retrospective", "Lessons learned, kontribusi & 4 minggu ke depan", 6)
    add_card(slide, 0.62, 1.48, 5.88, 1.64, "Tantangan teknis → pembelajaran", "Skor AI berubah → rubrik ketat + cache deterministik.\nOAuth gagal lintas domain → Authorized Domains harus diuji per environment.\nThumbnail besar → kompresi untuk riwayat yang lebih ringan.", accent=RED, body_size=11)
    add_card(slide, 6.78, 1.48, 5.93, 1.64, "Kontribusi (rekap Week 11)", "Callista: arsitektur, Firestore, CI/deployment.\nAlya Azzahra: autentikasi, QA, risiko.\nAlya Virgia: UI, History, Reminder.\nRio: AI pipeline, Result, Resep, Profil.", accent=DARK_RED, body_size=11)
    add_text(slide, "USULAN ROADMAP 4 MINGGU PASCA-PRESENTASI", 0.66, 3.48, 5.5, 0.26, size=10, color=RED, bold=True)
    roadmap = [
        ("01", "OAuth & release readiness", "Validasi domain, build, dan status closed test dengan bukti."),
        ("02", "Regression & AI consistency", "Uji variasi buah, koneksi, fallback, dan latensi lintas perangkat."),
        ("03", "Offline UX & accessibility", "Perbaiki sinkronisasi, thumbnail, reminder, dan aksesibilitas."),
        ("04", "Pilot & feedback", "Uji dengan pengguna, ukur dampak, dokumentasikan rilis berikutnya."),
    ]
    for i, (number, title, body) in enumerate(roadmap):
        x = 0.68 + (i % 2) * 6.08
        y = 3.92 + (i // 2) * 1.12
        add_box(slide, x, y, 5.78, 0.9, WHITE, line=LINE)
        add_text(slide, number, x + 0.2, y + 0.19, 0.5, 0.3, size=14, color=RED, bold=True)
        add_text(slide, title, x + 0.83, y + 0.12, 4.65, 0.27, size=12, color=DARK_RED, bold=True)
        add_text(slide, body, x + 0.83, y + 0.45, 4.65, 0.3, size=9, color=MUTED)

    # 7. Closing
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    slide.background.fill.solid()
    slide.background.fill.fore_color.rgb = rgb(DARK_RED)
    add_box(slide, 0.72, 0.8, 1.18, 0.12, "F4B2AE", radius=False)
    add_text(slide, "FRESHIA", 0.72, 1.3, 7.0, 0.88, size=40, color=WHITE, bold=True)
    add_text(slide, "Scan. Selamatkan. Nikmati.", 0.75, 2.35, 8.6, 0.6, size=24, color="FCE8E8", bold=True)
    add_text(slide, "Terima kasih", 0.75, 4.42, 5.2, 0.55, size=22, color=WHITE, bold=True)
    add_text(slide, "Q&A · IF671 · Kelompok 5 UMN", 0.75, 5.08, 6.8, 0.38, size=15, color="F7D8D6")
    add_box(slide, 10.32, 4.5, 1.24, 1.24, RED)
    add_box(slide, 10.77, 4.08, 0.2, 0.74, GREEN, radius=False)
    add_text(slide, "●", 10.55, 4.72, 0.75, 0.58, size=42, color=WHITE, align=PP_ALIGN.CENTER)

    prs.save(OUTPUT)
    print(f"Generated {OUTPUT}")
    print(f"Slides: {len(prs.slides)}")


if __name__ == "__main__":
    build_deck()
