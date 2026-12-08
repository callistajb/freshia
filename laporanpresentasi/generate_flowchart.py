from pathlib import Path

import matplotlib.pyplot as plt
from matplotlib.patches import Ellipse, FancyArrowPatch, FancyBboxPatch, Polygon


RED = "#C8201B"
DARK_RED = "#9A1B17"
SOFT_RED = "#FCE8E8"
WHITE = "#FFFFFF"
INK = "#302424"
MUTED = "#715C5C"
LINE = "#9A1B17"


def rounded_box(
    ax,
    x,
    y,
    width,
    height,
    title,
    detail="",
    *,
    facecolor=WHITE,
    edgecolor=RED,
    title_color=DARK_RED,
    detail_color=INK,
    title_size=11,
    detail_size=8.5,
    radius=0.16,
):
    box = FancyBboxPatch(
        (x - width / 2, y - height / 2),
        width,
        height,
        boxstyle=f"round,pad=0.04,rounding_size={radius}",
        facecolor=facecolor,
        edgecolor=edgecolor,
        linewidth=1.8,
        zorder=3,
    )
    ax.add_patch(box)

    if detail:
        ax.text(
            x,
            y + height * 0.18,
            title,
            ha="center",
            va="center",
            fontsize=title_size,
            fontweight="bold",
            color=title_color,
            linespacing=1.15,
            zorder=4,
        )
        ax.text(
            x,
            y - height * 0.17,
            detail,
            ha="center",
            va="center",
            fontsize=detail_size,
            color=detail_color,
            linespacing=1.3,
            zorder=4,
        )
    else:
        ax.text(
            x,
            y,
            title,
            ha="center",
            va="center",
            fontsize=title_size,
            fontweight="bold",
            color=title_color,
            linespacing=1.15,
            zorder=4,
        )
    return box


def diamond(ax, x, y, width, height, title, detail=""):
    shape = Polygon(
        [
            (x, y + height / 2),
            (x + width / 2, y),
            (x, y - height / 2),
            (x - width / 2, y),
        ],
        closed=True,
        facecolor=SOFT_RED,
        edgecolor=RED,
        linewidth=1.9,
        zorder=3,
    )
    ax.add_patch(shape)
    ax.text(
        x,
        y + (0.12 if detail else 0),
        title,
        ha="center",
        va="center",
        fontsize=10,
        fontweight="bold",
        color=DARK_RED,
        zorder=4,
    )
    if detail:
        ax.text(
            x,
            y - 0.2,
            detail,
            ha="center",
            va="center",
            fontsize=8,
            color=INK,
            zorder=4,
        )
    return shape


def terminator(ax, x, y, width, height, label):
    shape = Ellipse(
        (x, y),
        width,
        height,
        facecolor=DARK_RED,
        edgecolor=DARK_RED,
        linewidth=1.8,
        zorder=3,
    )
    ax.add_patch(shape)
    ax.text(
        x,
        y,
        label,
        ha="center",
        va="center",
        fontsize=10,
        fontweight="bold",
        color=WHITE,
        zorder=4,
    )
    return shape


def connect(ax, points, *, arrow=True, color=LINE, linewidth=1.55):
    for start, end in zip(points, points[1:]):
        if arrow and end == points[-1]:
            patch = FancyArrowPatch(
                start,
                end,
                arrowstyle="-|>",
                mutation_scale=13,
                color=color,
                linewidth=linewidth,
                shrinkA=1,
                shrinkB=2,
                zorder=1,
            )
            ax.add_patch(patch)
        else:
            ax.plot(
                [start[0], end[0]],
                [start[1], end[1]],
                color=color,
                linewidth=linewidth,
                solid_capstyle="round",
                zorder=1,
            )


def main():
    fig, ax = plt.subplots(figsize=(19, 23), facecolor=WHITE)
    ax.set_facecolor(WHITE)
    ax.set_xlim(0, 24)
    ax.set_ylim(-0.15, 24)
    ax.set_aspect("equal", adjustable="box")
    ax.axis("off")

    ax.text(
        12,
        23.55,
        "FRESHIA  |  APPLICATION FLOW",
        ha="center",
        va="center",
        fontsize=22,
        fontweight="bold",
        color=DARK_RED,
    )
    ax.text(
        12,
        23.12,
        "Alur autentikasi, pemindaian buah, analisis AI, rekomendasi, dan fitur pendukung",
        ha="center",
        va="center",
        fontsize=10,
        color=MUTED,
    )

    # Main flow: welcome and account access.
    terminator(ax, 9.5, 22.45, 2.1, 0.62, "MULAI")
    rounded_box(
        ax,
        9.5,
        21.3,
        5.0,
        0.86,
        "Welcome",
        "Pilih Sign In atau Sign Up",
        facecolor=SOFT_RED,
    )
    diamond(ax, 9.5, 19.95, 3.0, 1.12, "Sudah punya akun?", "Ya / Belum")

    rounded_box(
        ax,
        5.3,
        18.55,
        4.5,
        1.12,
        "Sign In",
        "Email + kata sandi atau Google OAuth",
        facecolor=WHITE,
    )
    rounded_box(
        ax,
        13.7,
        18.55,
        4.7,
        1.12,
        "Sign Up",
        "Nama/email + kata sandi; email kembali ke Sign In\nGoogle OAuth juga tersedia",
        facecolor=WHITE,
        detail_size=7.8,
    )
    rounded_box(
        ax,
        9.5,
        16.75,
        4.1,
        0.82,
        "Autentikasi berhasil",
        facecolor=RED,
        edgecolor=RED,
        title_color=WHITE,
        title_size=10,
    )
    rounded_box(
        ax,
        9.5,
        15.25,
        7.5,
        1.02,
        "Main Tabs",
        "Home  •  History  •  Scanner  •  Resep  •  Profile",
        facecolor=SOFT_RED,
        title_size=12,
        detail_size=8.5,
    )
    rounded_box(
        ax,
        9.5,
        13.75,
        4.9,
        0.88,
        "Scanner",
        "Ambil foto dengan kamera atau pilih dari galeri",
        facecolor=WHITE,
        title_size=11,
        detail_size=8,
    )
    diamond(ax, 9.5, 12.15, 3.0, 1.12, "Pilih mode scan", "Bisnis / Pribadi")

    # Authentication connectors.
    connect(ax, [(9.5, 22.14), (9.5, 21.75)])
    connect(ax, [(9.5, 20.87), (9.5, 20.51)])
    connect(ax, [(8.0, 19.95), (5.3, 19.95), (5.3, 19.13)])
    connect(ax, [(11.0, 19.95), (13.7, 19.95), (13.7, 19.13)])
    ax.text(6.6, 20.12, "Ya", fontsize=8.5, color=DARK_RED, ha="center")
    ax.text(12.4, 20.12, "Belum", fontsize=8.5, color=DARK_RED, ha="center")
    connect(
        ax,
        [(13.7, 17.99), (13.7, 17.65), (8.0, 17.65), (8.0, 18.55), (7.55, 18.55)],
    )
    connect(
        ax,
        [(5.3, 17.99), (5.3, 17.45), (7.1, 17.45), (7.1, 16.75), (7.45, 16.75)],
    )
    connect(ax, [(9.5, 16.34), (9.5, 15.76)])
    connect(ax, [(9.5, 14.74), (9.5, 14.19)])
    connect(ax, [(9.5, 13.31), (9.5, 12.71)])

    # Business and personal input branches converge on the hybrid analysis.
    rounded_box(
        ax,
        4.6,
        10.25,
        6.3,
        1.3,
        "Mode Bisnis",
        "Foto + dimensi krat P×L×T\natau input satuan berat/jumlah",
        facecolor=SOFT_RED,
        title_size=11,
        detail_size=8.4,
    )
    rounded_box(
        ax,
        14.4,
        10.25,
        6.3,
        1.3,
        "Mode Pribadi",
        "Foto + toggle Jumlah Buah / Berat\nserta preset chips",
        facecolor=SOFT_RED,
        title_size=11,
        detail_size=8.4,
    )
    rounded_box(
        ax,
        9.5,
        8.45,
        6.5,
        1.05,
        "Hybrid AI Pipeline",
        "Roboflow untuk deteksi awal → Gemini Vision untuk analisis\nFallback model dan percobaan ulang bila layanan bermasalah",
        facecolor=RED,
        edgecolor=RED,
        title_color=WHITE,
        detail_color=WHITE,
        title_size=11,
        detail_size=8,
    )
    rounded_box(
        ax,
        9.5,
        7.0,
        6.5,
        0.95,
        "Simpan hasil pemindaian",
        "History lokal (AsyncStorage); Firestore + Cloudinary\nsaat tersedia koneksi",
        facecolor=WHITE,
        title_size=10.5,
        detail_size=8,
    )
    rounded_box(
        ax,
        9.5,
        5.6,
        5.3,
        0.86,
        "Hasil Analisis",
        "Tampilkan kondisi buah sesuai mode yang dipilih",
        facecolor=SOFT_RED,
        title_size=11,
        detail_size=8,
    )
    rounded_box(
        ax,
        4.6,
        4.1,
        6.4,
        1.15,
        "Hasil Mode Bisnis",
        "Skor kesegaran • estimasi masa jual\nharga jual dan salvage value",
        facecolor=WHITE,
        title_size=10.5,
        detail_size=8.3,
    )
    rounded_box(
        ax,
        14.4,
        4.1,
        6.4,
        1.15,
        "Hasil Mode Pribadi",
        "Skor kesegaran • masa simpan\nrekomendasi resep zero-waste",
        facecolor=WHITE,
        title_size=10.5,
        detail_size=8.3,
    )
    rounded_box(
        ax,
        14.4,
        2.65,
        5.5,
        0.9,
        "Resep",
        "Buka daftar dan detail rekomendasi",
        facecolor=SOFT_RED,
        title_size=10.5,
        detail_size=8,
    )
    rounded_box(
        ax,
        14.4,
        1.35,
        5.5,
        0.82,
        "Simpan Resep",
        "Bookmark tersedia offline dan tersinkron",
        facecolor=WHITE,
        title_size=10.5,
        detail_size=7.8,
    )
    terminator(ax, 9.5, 0.28, 2.2, 0.56, "SELESAI")

    connect(ax, [(8.0, 12.15), (7.1, 11.65), (4.6, 10.91)])
    connect(ax, [(11.0, 12.15), (11.9, 11.65), (14.4, 10.91)])
    ax.text(5.3, 11.62, "Bisnis", fontsize=8, color=DARK_RED, ha="center")
    ax.text(13.7, 11.62, "Pribadi", fontsize=8, color=DARK_RED, ha="center")
    connect(ax, [(4.6, 9.59), (7.2, 8.98)])
    connect(ax, [(14.4, 9.59), (11.8, 8.98)])
    connect(ax, [(9.5, 7.925), (9.5, 7.475)])
    connect(ax, [(9.5, 6.525), (9.5, 6.03)])
    connect(ax, [(9.5, 5.17), (7.2, 4.76), (4.6, 4.68)])
    connect(ax, [(9.5, 5.17), (11.8, 4.76), (14.4, 4.68)])
    connect(ax, [(14.4, 3.525), (14.4, 3.10)])
    connect(ax, [(14.4, 2.20), (14.4, 1.76)])
    connect(ax, [(4.6, 3.525), (6.6, 1.7), (8.4, 0.28)])
    connect(ax, [(14.4, 0.94), (11.8, 0.56), (10.6, 0.28)])

    # Supporting destinations available from Main Tabs.
    rounded_box(
        ax,
        20.5,
        15.25,
        4.6,
        1.25,
        "History",
        "Riwayat scan dengan filter:\nTerbaru • Diproses • Butuh Perhatian",
        facecolor=WHITE,
        title_size=10.5,
        detail_size=7.8,
    )
    rounded_box(
        ax,
        20.5,
        13.45,
        4.6,
        1.25,
        "Reminder",
        "Hitung mundur masa simpan\nbuah dari hasil pemindaian",
        facecolor=SOFT_RED,
        title_size=10.5,
        detail_size=8,
    )
    rounded_box(
        ax,
        20.5,
        11.65,
        4.6,
        1.25,
        "Profile",
        "Kelola profil, mode bawaan,\nReminder, dan resep tersimpan",
        facecolor=WHITE,
        title_size=10.5,
        detail_size=8,
    )
    connect(ax, [(13.25, 15.25), (18.2, 15.25)])
    connect(ax, [(18.1, 15.25), (18.1, 13.45), (18.2, 13.45)])
    connect(ax, [(18.1, 13.45), (18.1, 11.65), (18.2, 11.65)])
    connect(ax, [(12.75, 7.0), (18.1, 7.0), (18.1, 15.25), (18.2, 15.25)])
    connect(ax, [(20.5, 14.625), (20.5, 14.075)])

    ax.text(
        2.4,
        0.28,
        "Panah menunjukkan navigasi antarlayar atau aliran data utama.",
        ha="left",
        va="center",
        fontsize=8,
        color=MUTED,
    )

    output_path = Path(__file__).resolve().parent / "application_flow.png"
    fig.savefig(
        output_path,
        dpi=300,
        facecolor=WHITE,
        bbox_inches="tight",
        pad_inches=0.25,
    )
    plt.close(fig)
    print(f"Flowchart berhasil dibuat: {output_path}")


if __name__ == "__main__":
    main()
