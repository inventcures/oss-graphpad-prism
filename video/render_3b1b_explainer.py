#!/usr/bin/env python3
"""Render a crisp 3Blue1Brown / Manim-inspired 44-second explainer video (1280x720 @ 30fps)
using pycairo + ffmpeg directly from Fieldglass Studio's real mathematical equations & datasets.

Outputs:
  - docs/fieldglass-explainer.mp4  (H.264 yuv420p, +faststart, web-ready)
  - docs/explainer-poster.png      (Hero poster frame from Scene 3: 4PL IC50 shift)
"""

import json
import math
import os
import subprocess
import sys
import tempfile
import cairo

W, H = 1280, 720
FPS = 30
REF_DURS = [8.0, 9.0, 10.0, 8.0, 9.0]  # reference animation durations (total 44s)
SCENE_IDS = ["s1", "s2", "s3", "s4", "s5"]
AUDIO_DIR = "/tmp/fg_audio"
TIMINGS_PATH = os.path.join(AUDIO_DIR, "timings.json")
DURATION = sum(REF_DURS)
TOTAL_FRAMES = int(FPS * DURATION)

# Canonical 3Blue1Brown palette (matte deep slate + luminous mathematical accents)
BG = (0.047, 0.063, 0.090)        # #0C1017
GRID_C = (0.118, 0.149, 0.204)    # #1E2634
AXIS_C = (0.62, 0.67, 0.74)
INK = (0.93, 0.94, 0.96)          # #ECEFF4
MUTED = (0.58, 0.64, 0.72)
BLUE = (0.345, 0.769, 0.867)      # #58C4DD
GOLD = (0.969, 0.816, 0.376)      # #F7D060
GREEN = (0.514, 0.757, 0.404)     # #83C167
RED = (0.988, 0.384, 0.333)       # #FC6255
PURPLE = (0.773, 0.525, 0.753)    # #C586C0
TEAL = (0.29, 0.78, 0.69)

SANS = "DejaVu Sans"
SERIF = "DejaVu Serif"
MONO = "DejaVu Sans Mono"


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def smooth(t):
    """Manim-style smooth cubic/quintic easing."""
    t = clamp(t)
    return t * t * t * (t * (t * 6 - 15) + 10)


def sub(t, a, b):
    return clamp((t - a) / max(1e-6, b - a))


def lerp(a, b, p):
    return a + (b - a) * p


def set_rgb(ctx, c, alpha=1.0):
    ctx.set_source_rgba(c[0], c[1], c[2], alpha)


def draw_text(ctx, text, x, y, size=24, color=INK, alpha=1.0, family=SANS, bold=False, italic=False, align="left"):
    if alpha <= 0.005 or not text:
        return
    slant = cairo.FONT_SLANT_ITALIC if italic else cairo.FONT_SLANT_NORMAL
    weight = cairo.FONT_WEIGHT_BOLD if bold else cairo.FONT_WEIGHT_NORMAL
    ctx.select_font_face(family, slant, weight)
    ctx.set_font_size(size)
    ext = ctx.text_extents(text)
    dx = 0.0
    if align == "center":
        dx = -(ext.width / 2 + ext.x_bearing)
    elif align == "right":
        dx = -(ext.width + ext.x_bearing)
    set_rgb(ctx, color, alpha)
    ctx.move_to(x + dx, y)
    ctx.show_text(text)


def draw_bg(ctx, grid_alpha=0.45):
    set_rgb(ctx, BG)
    ctx.paint()
    # Subtle radial vignette sheen matching 3b1b stage lighting
    grad = cairo.RadialGradient(W * 0.5, H * 0.45, 80, W * 0.5, H * 0.5, W * 0.72)
    grad.add_color_stop_rgba(0, 0.09, 0.13, 0.19, 0.55)
    grad.add_color_stop_rgba(1, 0.03, 0.04, 0.06, 0.65)
    ctx.set_source(grad)
    ctx.paint()
    if grid_alpha > 0.01:
        ctx.set_line_width(1.0)
        set_rgb(ctx, GRID_C, grid_alpha)
        step = 64
        for x in range(0, W + 1, step):
            ctx.move_to(x + 0.5, 0)
            ctx.line_to(x + 0.5, H)
        for y in range(0, H + 1, step):
            ctx.move_to(0, y + 0.5)
            ctx.line_to(W, y + 0.5)
        ctx.stroke()


def draw_progress_bar(ctx, t, total_dur=None):
    dur = total_dur if total_dur is not None else DURATION
    set_rgb(ctx, GRID_C, 0.8)
    ctx.rectangle(0, H - 4, W, 4)
    ctx.fill()
    set_rgb(ctx, BLUE, 0.9)
    ctx.rectangle(0, H - 4, W * clamp(t / max(1e-6, dur)), 4)
    ctx.fill()


def draw_glow_path(ctx, pts, color, width=3.5, progress=1.0, alpha=1.0):
    if len(pts) < 2 or progress <= 0 or alpha <= 0.005:
        return
    n_seg = len(pts) - 1
    end_f = progress * n_seg
    last_i = int(end_f)
    frac = end_f - last_i
    sub_pts = pts[: last_i + 1]
    if last_i < n_seg:
        p0, p1 = pts[last_i], pts[last_i + 1]
        sub_pts.append((lerp(p0[0], p1[0], frac), lerp(p0[1], p1[1], frac)))
    if len(sub_pts) < 2:
        return
    # Soft outer glow pass
    set_rgb(ctx, color, alpha * 0.20)
    ctx.set_line_width(width * 3.4)
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    ctx.set_line_join(cairo.LINE_JOIN_ROUND)
    ctx.move_to(*sub_pts[0])
    for p in sub_pts[1:]:
        ctx.line_to(*p)
    ctx.stroke()
    # Core sharp stroke
    set_rgb(ctx, color, alpha)
    ctx.set_line_width(width)
    ctx.move_to(*sub_pts[0])
    for p in sub_pts[1:]:
        ctx.line_to(*p)
    ctx.stroke()


def generate_superplot_data():
    exp_offsets = [-3.2, 0.4, 2.8]
    groups = [("Vehicle", 24.0), ("Drug A", 36.5), ("Combo", 52.0)]
    data = []
    for gi, (name, base) in enumerate(groups):
        cells = []
        means = []
        for ei in range(3):
            vals = []
            for ci in range(12):
                jitter = math.sin((gi * 37 + ei * 13 + ci * 7) * 1.3) * 5.2 + math.cos(ci * 2.1 + ei) * 2.4
                v = base + exp_offsets[ei] + jitter
                dx = math.sin(ci * 2.7 + ei * 1.9 + gi) * 46
                cells.append((v, ei, dx))
                vals.append(v)
            means.append((sum(vals) / len(vals), ei))
        data.append((name, cells, means))
    return data


SUPERPLOT_DATA = generate_superplot_data()


def draw_axes(ctx, x0, y0, x1, y1, p=1.0, alpha=1.0):
    if p <= 0 or alpha <= 0:
        return
    set_rgb(ctx, AXIS_C, alpha)
    ctx.set_line_width(2.0)
    # Y axis
    ctx.move_to(x0, y1)
    ctx.line_to(x0, lerp(y1, y0, p))
    ctx.stroke()
    # X axis
    ctx.move_to(x0, y1)
    ctx.line_to(lerp(x0, x1, p), y1)
    ctx.stroke()


# --- SCENE 1 (0-8s): The Trap Behind Bar Charts ---
def scene1(ctx, t):
    draw_bg(ctx, grid_alpha=0.35)
    fade_out = 1.0 - smooth(sub(t, 7.2, 8.0))
    title_in = smooth(sub(t, 0.2, 1.0))
    draw_text(ctx, "01 · THE TRAP BEHIND BAR CHARTS", 76, 74, 15, BLUE, title_in * fade_out, MONO, bold=True)
    draw_text(ctx, "Why opaque bars hide the truth of your experiment", 76, 118, 36, INK, title_in * fade_out, SERIF, bold=True)

    x0, y0, x1, y1 = 180, 190, 1100, 560
    draw_axes(ctx, x0, y0, x1, y1, smooth(sub(t, 0.3, 1.2)), fade_out)

    # Bar heights -> dissolve into 108 cells
    bar_grow = smooth(sub(t, 0.8, 2.0))
    bar_fade = (1.0 - smooth(sub(t, 3.2, 4.4))) * fade_out
    xs = [360, 640, 920]
    cols = [BLUE, GOLD, GREEN]
    labels = ["Vehicle", "Drug A", "Combo"]

    def y_map(v):
        return y1 - (v / 80.0) * (y1 - y0)

    for gi, (name, cells, means) in enumerate(SUPERPLOT_DATA):
        mean_all = sum(m[0] for m in means) / 3.0
        bx = xs[gi]
        if bar_fade > 0.01:
            by = lerp(y1, y_map(mean_all), bar_grow)
            set_rgb(ctx, cols[gi], 0.35 * bar_fade)
            ctx.rectangle(bx - 56, by, 112, y1 - by)
            ctx.fill()
            set_rgb(ctx, cols[gi], 0.9 * bar_fade)
            ctx.set_line_width(2.2)
            ctx.rectangle(bx - 56, by, 112, y1 - by)
            ctx.stroke()

        # Reveal raw cells emerging from behind bars
        cell_p = smooth(sub(t, 2.8 + gi * 0.15, 4.4 + gi * 0.15))
        if cell_p > 0.01:
            for v, ei, dx in cells:
                py = lerp(y_map(mean_all), y_map(v), cell_p)
                px = bx + dx * cell_p
                set_rgb(ctx, cols[gi], 0.52 * cell_p * fade_out)
                ctx.arc(px, py, 5.2, 0, 2 * math.pi)
                ctx.fill()

        draw_text(ctx, name, bx, y1 + 36, 20, INK, title_in * fade_out, SANS, bold=True, align="center")

    warn_in = smooth(sub(t, 4.8, 5.8)) * fade_out
    draw_text(ctx, "108 cells  ≠  108 independent samples", W / 2, 636, 26, RED, warn_in, SERIF, bold=True, align="center")
    draw_text(ctx, "Pooling technical cells inflates N falsely (pseudoreplication)", W / 2, 670, 17, MUTED, warn_in, SANS, align="center")


# --- SCENE 2 (8-17s): SuperPlots & Honest Units ---
def scene2(ctx, t):
    lt = t - 8.0
    draw_bg(ctx, grid_alpha=0.35)
    fade_out = 1.0 - smooth(sub(lt, 8.2, 9.0))
    title_in = smooth(sub(lt, 0.0, 0.7))
    draw_text(ctx, "02 · SUPERPLOTS & HONEST UNITS", 76, 74, 15, GREEN, title_in * fade_out, MONO, bold=True)
    draw_text(ctx, "Color by experiment. Test strictly on N = 3.", 76, 118, 36, INK, title_in * fade_out, SERIF, bold=True)

    x0, y0, x1, y1 = 180, 200, 1100, 560
    draw_axes(ctx, x0, y0, x1, y1, 1.0, fade_out)
    xs = [360, 640, 920]
    exp_cols = [BLUE, GOLD, GREEN]

    def y_map(v):
        return y1 - (v / 80.0) * (y1 - y0)

    color_morph = smooth(sub(lt, 0.4, 1.8))
    bio_in = smooth(sub(lt, 1.9, 3.2))
    brk_p = smooth(sub(lt, 3.6, 5.0))

    for gi, (name, cells, means) in enumerate(SUPERPLOT_DATA):
        bx = xs[gi]
        # Background technical cells recolor by biological replicate
        for v, ei, dx in cells:
            c = exp_cols[ei]
            alpha = lerp(0.50, 0.34, color_morph) * fade_out
            set_rgb(ctx, c, alpha)
            ctx.arc(bx + dx, y_map(v), 4.6, 0, 2 * math.pi)
            ctx.fill()

        # Crystallize bold dark-outlined biological replicate means
        if bio_in > 0.01:
            for mval, ei in means:
                mx = bx + (ei - 1) * 20
                my = y_map(mval)
                r = 10.5 * bio_in
                set_rgb(ctx, exp_cols[ei], bio_in * fade_out)
                ctx.arc(mx, my, r, 0, 2 * math.pi)
                ctx.fill()
                set_rgb(ctx, BG, bio_in * fade_out)
                ctx.set_line_width(2.4)
                ctx.arc(mx, my, r, 0, 2 * math.pi)
                ctx.stroke()

            # Group mean bar
            gm = sum(m[0] for m in means) / 3.0
            set_rgb(ctx, INK, bio_in * fade_out)
            ctx.set_line_width(3.0)
            ctx.move_to(bx - 28, y_map(gm))
            ctx.line_to(bx + 28, y_map(gm))
            ctx.stroke()

        draw_text(ctx, name, bx, y1 + 34, 20, INK, fade_out, SANS, bold=True, align="center")
        draw_text(ctx, "N = 3 exp (36 cells)", bx, y1 + 56, 14, MUTED, bio_in * fade_out, MONO, align="center")

    # Progressive Tukey HSD brackets
    if brk_p > 0.01:
        brackets = [(360, 640, 245, "P = 0.0055"), (640, 920, 245, "P = 0.0019"), (360, 920, 205, "P < 0.0001")]
        for i, (a, b, by, lbl) in enumerate(brackets):
            bp = smooth(sub(lt, 3.6 + i * 0.55, 4.4 + i * 0.55))
            if bp <= 0.01:
                continue
            set_rgb(ctx, INK, bp * fade_out)
            ctx.set_line_width(2.0)
            mid = (a + b) / 2
            ctx.move_to(lerp(mid, a, bp), by + 10)
            ctx.line_to(lerp(mid, a, bp), by)
            ctx.line_to(lerp(mid, b, bp), by)
            ctx.line_to(lerp(mid, b, bp), by + 10)
            ctx.stroke()
            draw_text(ctx, lbl, mid, by - 8, 15, GOLD if i == 2 else INK, bp * fade_out, MONO, bold=True, align="center")

    # Experiment legend
    for ei, label in enumerate(["Exp 1", "Exp 2", "Exp 3"]):
        lx = 470 + ei * 125
        set_rgb(ctx, exp_cols[ei], bio_in * fade_out)
        ctx.arc(lx, 654, 7, 0, 2 * math.pi)
        ctx.fill()
        draw_text(ctx, label, lx + 16, 659, 15, INK, bio_in * fade_out, SANS)

    draw_text(ctx, "ANOVA F(2, 6) = 64.3 · Tukey HSD", W / 2, 690, 15, MUTED, brk_p * fade_out, MONO, align="center")


# --- SCENE 3 (17-27s): 4PL Dose-Response & Resistance Shift ---
def scene3(ctx, t):
    lt = t - 17.0
    draw_bg(ctx, grid_alpha=0.4)
    fade_out = 1.0 - smooth(sub(lt, 9.2, 10.0))
    title_in = smooth(sub(lt, 0.0, 0.7))
    draw_text(ctx, "03 · NONLINEAR 4PL IN LOG₁₀ SPACE", 76, 70, 15, GOLD, title_in * fade_out, MONO, bold=True)
    draw_text(ctx, "Strictly positive, asymmetric IC50 confidence bounds", 76, 112, 34, INK, title_in * fade_out, SERIF, bold=True)

    # Floating equation (Manim-style serif math)
    eq_in = smooth(sub(lt, 0.5, 1.4)) * fade_out
    draw_text(ctx, "Y = Bottom + (Top − Bottom) / (1 + 10^( (logIC₅₀ − X) · Hill ))", W / 2, 156, 20, GOLD, eq_in, SERIF, italic=True, align="center")

    x0, y0, x1, y1 = 150, 205, 1060, 565
    draw_axes(ctx, x0, y0, x1, y1, smooth(sub(lt, 0.2, 1.0)), fade_out)

    def x_map(xv):
        return x0 + ((xv - (-10.2)) / (-4.8 - (-10.2))) * (x1 - x0)

    def y_map(yv):
        return y1 - (yv / 112.0) * (y1 - y0)

    # X tick marks
    for tx in [-10, -9, -8, -7, -6, -5]:
        px = x_map(tx)
        set_rgb(ctx, AXIS_C, 0.6 * fade_out)
        ctx.set_line_width(1.2)
        ctx.move_to(px, y1)
        ctx.line_to(px, y1 + 8)
        ctx.stroke()
        draw_text(ctx, f"10^{tx}", px, y1 + 28, 14, MUTED, fade_out, MONO, align="center")
    draw_text(ctx, "Drug concentration (M, log₁₀ scale)", (x0 + x1) / 2, y1 + 56, 16, INK, fade_out, SANS, align="center")

    def f4pl(x, bot, top, log_ic50, hill):
        return bot + (top - bot) / (1 + 10 ** ((log_ic50 - x) * hill))

    xs_grid = [-10.0 + i * 0.05 for i in range(101)]
    wt_pts = [(x_map(x), y_map(f4pl(x, 6, 99, -7.85, -1.15))) for x in xs_grid]
    mut_pts = [(x_map(x), y_map(f4pl(x, 8, 98, -6.70, -1.05))) for x in xs_grid]

    # Confidence ribbons
    rib_a = smooth(sub(lt, 2.2, 3.4)) * fade_out
    if rib_a > 0.01:
        for log_ic, bot, top, hill, col in [(-7.85, 6, 99, -1.15, BLUE), (-6.70, 8, 98, -1.05, RED)]:
            set_rgb(ctx, col, 0.14 * rib_a)
            top_line = [(x_map(x), y_map(f4pl(x, bot, top, log_ic + 0.12, hill))) for x in xs_grid]
            bot_line = [(x_map(x), y_map(f4pl(x, bot, top, log_ic - 0.12, hill))) for x in reversed(xs_grid)]
            ctx.move_to(*top_line[0])
            for p in top_line[1:] + bot_line:
                ctx.line_to(*p)
            ctx.close_path()
            ctx.fill()

    draw_glow_path(ctx, wt_pts, BLUE, 3.8, smooth(sub(lt, 1.0, 3.0)), fade_out)
    draw_glow_path(ctx, mut_pts, RED, 3.8, smooth(sub(lt, 1.6, 3.6)), fade_out)

    # Labels at right ends
    lbl_a = smooth(sub(lt, 3.0, 3.8)) * fade_out
    draw_text(ctx, "Wild-Type", x1 + 16, y_map(f4pl(-5, 6, 99, -7.85, -1.15)) - 10, 18, BLUE, lbl_a, SANS, bold=True)
    draw_text(ctx, "IC50 14.1 nM", x1 + 16, y_map(f4pl(-5, 6, 99, -7.85, -1.15)) + 12, 14, MUTED, lbl_a, MONO)
    draw_text(ctx, "T790M Mutant", x1 + 16, y_map(f4pl(-5, 8, 98, -6.70, -1.05)) - 44, 18, RED, lbl_a, SANS, bold=True)
    draw_text(ctx, "IC50 202 nM", x1 + 16, y_map(f4pl(-5, 8, 98, -6.70, -1.05)) - 22, 14, MUTED, lbl_a, MONO)

    # IC50 drop lines + gold 14.3x shift arrow
    shift_p = smooth(sub(lt, 4.0, 5.5)) * fade_out
    if shift_p > 0.01:
        px_wt = x_map(-7.85)
        px_mut = x_map(-6.70)
        ymid = y_map(52.5)
        ctx.set_dash([6, 5])
        ctx.set_line_width(1.8)
        set_rgb(ctx, BLUE, shift_p)
        ctx.move_to(px_wt, ymid)
        ctx.line_to(px_wt, y1)
        ctx.stroke()
        set_rgb(ctx, RED, shift_p)
        ctx.move_to(px_mut, ymid)
        ctx.line_to(px_mut, y1)
        ctx.stroke()
        ctx.set_dash([])

        # Gold horizontal arrow
        ax_end = lerp(px_wt, px_mut, shift_p)
        set_rgb(ctx, GOLD, shift_p)
        ctx.set_line_width(3.4)
        ctx.move_to(px_wt, ymid)
        ctx.line_to(ax_end, ymid)
        ctx.stroke()
        draw_text(ctx, "14.3× shift", (px_wt + px_mut) / 2, ymid - 16, 22, GOLD, shift_p, SERIF, bold=True, align="center")
        draw_text(ctx, "Extra SS F(1, 58) = 955 · P < 0.0001", W / 2, 668, 17, INK, shift_p, MONO, align="center")


# --- SCENE 4 (27-35s): Kaplan-Meier Survival & Log-Log CIs ---
def scene4(ctx, t):
    lt = t - 27.0
    draw_bg(ctx, grid_alpha=0.35)
    fade_out = 1.0 - smooth(sub(lt, 7.2, 8.0))
    title_in = smooth(sub(lt, 0.0, 0.6))
    draw_text(ctx, "04 · KAPLAN-MEIER SURVIVAL", 76, 70, 15, PURPLE, title_in * fade_out, MONO, bold=True)
    draw_text(ctx, "Greenwood log-log 95% CIs stay strictly inside [0, 1]", 76, 112, 34, INK, title_in * fade_out, SERIF, bold=True)

    x0, y0, x1, y1 = 215, 185, 1030, 525
    draw_axes(ctx, x0, y0, x1, y1, smooth(sub(lt, 0.1, 0.8)), fade_out)

    def x_map(d):
        return x0 + (d / 125.0) * (x1 - x0)

    def y_map(s):
        return y1 - s * (y1 - y0)

    # Subtle Y-axis labels for clarity
    for yv in [0.0, 0.5, 1.0]:
        draw_text(ctx, f"{int(yv * 100)}%", x0 - 14, y_map(yv) + 5, 13, MUTED, fade_out, MONO, align="right")

    ctrl = [(0, 1.0), (14, 0.94), (18, 0.89), (24, 0.78), (30, 0.65), (38, 0.50), (47, 0.35), (56, 0.21), (68, 0.10), (74, 0.0)]
    tx = [(0, 1.0), (34, 0.93), (48, 0.85), (60, 0.77), (72, 0.68), (85, 0.58), (98, 0.49), (115, 0.40), (120, 0.40)]

    def step_pts(series):
        pts = [(x_map(series[0][0]), y_map(series[0][1]))]
        for i in range(1, len(series)):
            pts.append((x_map(series[i][0]), y_map(series[i - 1][1])))
            pts.append((x_map(series[i][0]), y_map(series[i][1])))
        return pts

    draw_glow_path(ctx, step_pts(ctrl), RED, 3.6, smooth(sub(lt, 0.8, 3.2)), fade_out)
    draw_glow_path(ctx, step_pts(tx), BLUE, 3.6, smooth(sub(lt, 1.2, 3.8)), fade_out)

    # Censoring ticks
    tick_a = smooth(sub(lt, 3.0, 4.0)) * fade_out
    set_rgb(ctx, BLUE, tick_a)
    ctx.set_line_width(2.2)
    for d, s in [(25, 1.0), (42, 0.93), (66, 0.77), (92, 0.58), (104, 0.49), (118, 0.40)]:
        px, py = x_map(d), y_map(s)
        ctx.move_to(px, py - 8)
        ctx.line_to(px, py + 8)
    ctx.stroke()

    draw_text(ctx, "Anti-PD1 + Vaccine", x1 + 14, y_map(0.40) - 8, 17, BLUE, tick_a, SANS, bold=True)
    draw_text(ctx, "Median 115 d", x1 + 14, y_map(0.40) + 14, 14, MUTED, tick_a, MONO)
    draw_text(ctx, "Control", x1 + 14, y_map(0.06) - 8, 17, RED, tick_a, SANS, bold=True)
    draw_text(ctx, "Median 38 d", x1 + 14, y_map(0.06) + 14, 14, MUTED, tick_a, MONO)

    # Aligned Number-at-risk table (labels clearly left of x0=215)
    rt_a = smooth(sub(lt, 4.0, 5.0)) * fade_out
    draw_text(ctx, "Days", (x0 + x1) / 2, 554, 13, MUTED, fade_out, SANS, align="center")
    draw_text(ctx, "No. at risk", 64, 584, 14, INK, rt_a, MONO, bold=True)
    for ti, d in enumerate([0, 25, 50, 75, 100]):
        draw_text(ctx, str(d), x_map(d), 584, 13, MUTED, rt_a, MONO, align="center")
    for ri, (lbl, col, vals) in enumerate([
        ("Control", RED, [18, 14, 5, 0, 0]),
        ("Treated", BLUE, [18, 18, 14, 10, 6]),
    ]):
        ry = 612 + ri * 26
        draw_text(ctx, lbl, 64, ry, 14, col, rt_a, MONO, bold=True)
        for ti, d in enumerate([0, 25, 50, 75, 100]):
            draw_text(ctx, str(vals[ti]), x_map(d), ry, 14, INK, rt_a, MONO, align="center")

    draw_text(ctx, "Log-rank P < 0.0001 · Mantel-Haenszel HR = 5.5 (95% CI 2.2–14)", W / 2, 682, 16, GOLD, rt_a, MONO, align="center")


# --- SCENE 5 (35-44s): 3b1b Neural-Network-Style Architecture Flow & Closing ---
def scene5(ctx, t):
    lt = t - 35.0
    draw_bg(ctx, grid_alpha=0.28)
    title_in = smooth(sub(lt, 0.0, 0.8))
    net_fade = 1.0 - smooth(sub(lt, 5.3, 6.2))
    if net_fade > 0.01:
        draw_text(ctx, "05 · ONE ENGINE FOR SCIENTISTS & AI AGENTS", W / 2, 86, 15, TEAL, title_in * net_fade, MONO, bold=True, align="center")
        draw_text(ctx, "From messy bench data to rigorous truth", W / 2, 130, 34, INK, title_in * net_fade, SERIF, bold=True, align="center")

        inputs = [(230, 250, "Prism .pzfx"), (230, 345, "Excel / CSV"), (230, 440, "qPCR ΔΔCt"), (230, 535, "96-Well Plate")]
        core = [(640, 330, "Verified Engine"), (640, 455, "345 KB Offline")]
        outputs = [(1050, 250, "Nature 183 mm SVG"), (1050, 345, "Saloni SciComm"), (1050, 440, "Socratic Reviewer"), (1050, 535, "CLI & Stdio MCP")]

        # Flowing glowing edges (3b1b _2017/nn aesthetic)
        pulse = (lt * 0.85) % 1.0
        for ix, iy, _ in inputs:
            for cx, cy, _ in core:
                set_rgb(ctx, BLUE, 0.25 * net_fade)
                ctx.set_line_width(1.6)
                ctx.move_to(ix + 24, iy)
                ctx.line_to(cx - 32, cy)
                ctx.stroke()
                # Moving glowing signal dot
                px = lerp(ix + 24, cx - 32, pulse)
                py = lerp(iy, cy, pulse)
                set_rgb(ctx, GOLD, 0.85 * net_fade)
                ctx.arc(px, py, 3.6, 0, 2 * math.pi)
                ctx.fill()
        for cx, cy, _ in core:
            for ox, oy, _ in outputs:
                set_rgb(ctx, GREEN, 0.25 * net_fade)
                ctx.set_line_width(1.6)
                ctx.move_to(cx + 32, cy)
                ctx.line_to(ox - 24, oy)
                ctx.stroke()
                px = lerp(cx + 32, ox - 24, (pulse + 0.5) % 1.0)
                py = lerp(cy, oy, (pulse + 0.5) % 1.0)
                set_rgb(ctx, TEAL, 0.85 * net_fade)
                ctx.arc(px, py, 3.6, 0, 2 * math.pi)
                ctx.fill()

        # Nodes
        for ix, iy, lbl in inputs:
            set_rgb(ctx, BG, net_fade)
            ctx.arc(ix, iy, 22, 0, 2 * math.pi)
            ctx.fill()
            set_rgb(ctx, BLUE, net_fade)
            ctx.set_line_width(2.6)
            ctx.arc(ix, iy, 22, 0, 2 * math.pi)
            ctx.stroke()
            draw_text(ctx, lbl, ix - 34, iy + 6, 17, INK, net_fade, SANS, align="right")

        for cx, cy, lbl in core:
            set_rgb(ctx, GOLD, 0.16 * net_fade)
            ctx.arc(cx, cy, 42, 0, 2 * math.pi)
            ctx.fill()
            set_rgb(ctx, BG, net_fade)
            ctx.arc(cx, cy, 30, 0, 2 * math.pi)
            ctx.fill()
            set_rgb(ctx, GOLD, net_fade)
            ctx.set_line_width(3.0)
            ctx.arc(cx, cy, 30, 0, 2 * math.pi)
            ctx.stroke()
            draw_text(ctx, lbl, cx, cy - 42 if cy < 400 else cy + 56, 16, GOLD, net_fade, MONO, bold=True, align="center")

        for ox, oy, lbl in outputs:
            set_rgb(ctx, BG, net_fade)
            ctx.arc(ox, oy, 22, 0, 2 * math.pi)
            ctx.fill()
            set_rgb(ctx, GREEN, net_fade)
            ctx.set_line_width(2.6)
            ctx.arc(ox, oy, 22, 0, 2 * math.pi)
            ctx.stroke()
            draw_text(ctx, lbl, ox + 34, oy + 6, 17, INK, net_fade, SANS, align="left")

        draw_text(ctx, "64 / 64 automated tests · Machine-epsilon verified · MIT Open Source", W / 2, 650, 16, MUTED, net_fade, MONO, align="center")

    # Closing title card
    close_in = smooth(sub(lt, 5.8, 6.8))
    if close_in > 0.01:
        draw_text(ctx, "Fieldglass Studio", W / 2, 310, 64, INK, close_in, SERIF, bold=True, align="center")
        draw_text(ctx, "Open-source GraphPad Prism alternative & visual science communication", W / 2, 368, 22, BLUE, close_in, SANS, align="center")
        draw_text(ctx, "Try the live playground:  inventcures.github.io/oss-graphpad-prism", W / 2, 434, 20, GOLD, close_in, MONO, bold=True, align="center")
        draw_text(ctx, "MIT License · Offline-First · Zero Telemetry · CLI & MCP Ready", W / 2, 476, 15, MUTED, close_in, SANS, align="center")


REF_STARTS = [0.0, 8.0, 17.0, 27.0, 35.0]
SCENE_FNS = [scene1, scene2, scene3, scene4, scene5]


def load_scene_schedule():
    """Return (durations_list, audio_paths_list_or_none, voice_meta)."""
    if os.path.exists(TIMINGS_PATH):
        with open(TIMINGS_PATH, "r", encoding="utf-8") as f:
            meta = json.load(f)
        durs_map = meta.get("durations", {})
        wavs = [os.path.join(AUDIO_DIR, f"{sid}.wav") for sid in SCENE_IDS]
        if all(sid in durs_map and os.path.exists(p) for sid, p in zip(SCENE_IDS, wavs)):
            durs = []
            for idx, sid in enumerate(SCENE_IDS):
                tail = 3.5 if idx == 4 else 0.8
                durs.append(round(float(durs_map[sid]) + tail, 3))
            return durs, wavs, {"voice": meta.get("voice"), "model": meta.get("model")}
    return list(REF_DURS), None, None


def render_frame_timed(ctx, t, starts, durs, total_dur):
    idx = len(durs) - 1
    for i in range(len(durs)):
        if t < starts[i] + durs[i]:
            idx = i
            break
    lt = clamp(t - starts[idx], 0.0, durs[idx])
    ref_dur = REF_DURS[idx]
    if idx == 4:
        # Hold closing title card gracefully for the last 3.5s
        anim_dur = max(1.0, durs[idx] - 3.5)
        if lt <= anim_dur:
            mapped_lt = (lt / anim_dur) * 6.8
        else:
            mapped_lt = 6.8 + ((lt - anim_dur) / 3.5) * 2.2
    else:
        mapped_lt = (lt / max(1e-6, durs[idx])) * ref_dur
    SCENE_FNS[idx](ctx, REF_STARTS[idx] + mapped_lt)
    draw_progress_bar(ctx, t, total_dur)


def build_synced_audio(wavs, durs, out_wav):
    """Concatenate per-scene WAVs with exact silence padding to match scene durations."""
    inputs = []
    filters = []
    for i, (wav, dur) in enumerate(zip(wavs, durs)):
        inputs.extend(["-i", wav])
        filters.append(f"[{i}:a]aresample=24000,apad=whole_dur={dur:.3f},atrim=0:{dur:.3f}[a{i}]")
    concat_in = "".join(f"[a{i}]" for i in range(len(wavs)))
    filter_complex = ";".join(filters) + f";{concat_in}concat=n={len(wavs)}:v=0:a=1[aout]"
    cmd = [
        "ffmpeg", "-y",
        *inputs,
        "-filter_complex", filter_complex,
        "-map", "[aout]",
        "-ar", "24000", "-ac", "1", "-c:a", "pcm_s16le",
        out_wav,
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        print(res.stderr, file=sys.stderr)
        sys.exit(res.returncode)


def main():
    os.makedirs("docs", exist_ok=True)
    out_mp4 = "docs/fieldglass-explainer.mp4"
    poster_png = "docs/explainer-poster.png"
    s4_check_png = "docs/explainer-s4-check.png"
    chapters_json = "docs/explainer-chapters.json"

    durs, wavs, voice_meta = load_scene_schedule()
    starts = []
    acc = 0.0
    for d in durs:
        starts.append(round(acc, 3))
        acc += d
    total_dur = round(acc, 3)
    total_frames = int(round(total_dur * FPS))

    with open(chapters_json, "w", encoding="utf-8") as f:
        json.dump(
            {
                "totalDuration": total_dur,
                "voice": voice_meta,
                "chapters": [
                    {"id": sid, "start": starts[i], "duration": durs[i]}
                    for i, sid in enumerate(SCENE_IDS)
                ],
            },
            f,
            indent=2,
        )

    tmpdir = tempfile.mkdtemp(prefix="fg_vid_")
    raw_video = os.path.join(tmpdir, "video.mp4") if wavs else out_mp4
    synced_audio = os.path.join(tmpdir, "narration.wav")

    surface = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
    ctx = cairo.Context(surface)

    ffmpeg_cmd = [
        "ffmpeg", "-y",
        "-f", "rawvideo", "-pix_fmt", "bgra",
        "-s", f"{W}x{H}", "-r", str(FPS),
        "-i", "-",
        "-c:v", "libx264", "-preset", "medium", "-crf", "21",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart",
        raw_video,
    ]
    proc = subprocess.Popen(ffmpeg_cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)
    assert proc.stdin is not None

    poster_frame = int((starts[2] + durs[2] * 0.62) * FPS)
    s4_check_frame = int((starts[3] + durs[3] * 0.68) * FPS)

    for f in range(total_frames):
        t = f / FPS
        render_frame_timed(ctx, t, starts, durs, total_dur)
        if f == poster_frame:
            surface.write_to_png(poster_png)
        elif f == s4_check_frame:
            surface.write_to_png(s4_check_png)
        proc.stdin.write(surface.get_data())

    proc.stdin.close()
    stderr = proc.stderr.read().decode("utf-8", errors="ignore")
    ret = proc.wait()
    if ret != 0:
        print(stderr, file=sys.stderr)
        sys.exit(ret)

    if wavs:
        print(f"Muxing narration ({voice_meta}) across {total_dur:.2f}s…")
        build_synced_audio(wavs, durs, synced_audio)
        mux_cmd = [
            "ffmpeg", "-y",
            "-i", raw_video,
            "-i", synced_audio,
            "-c:v", "copy",
            "-c:a", "aac", "-b:a", "128k",
            "-shortest", "-movflags", "+faststart",
            out_mp4,
        ]
        mres = subprocess.run(mux_cmd, capture_output=True, text=True)
        if mres.returncode != 0:
            print(mres.stderr, file=sys.stderr)
            sys.exit(mres.returncode)
        os.remove(raw_video)
        os.remove(synced_audio)

    size_mb = os.path.getsize(out_mp4) / (1024 * 1024)
    mode_lbl = f"with {voice_meta['voice']} narration" if wavs else "silent"
    print(f"Rendered {out_mp4} ({size_mb:.2f} MB, {total_dur:.1f}s, {total_frames} frames @ {FPS}fps, {mode_lbl})")
    print(f"Starts: {starts} | Durations: {durs}")


if __name__ == "__main__":
    main()
