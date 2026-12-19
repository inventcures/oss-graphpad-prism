"""Fieldglass Studio — ManimGL / Manim Community Scene Blueprint.

Inspired by 3Blue1Brown's `manim` and `_2017/nn` visual style:
  - Matte deep-slate canvas (#0C1017) with quiet coordinate grids
  - Canonical 3b1b color palette (BLUE_C #58C4DD, YELLOW #F7D060, GREEN #83C167, RED #FC6255)
  - Smooth rate functions, progressive curve drawing, and glowing neural-network-style data flow

Run with Manim Community (if installed):
    manim -pql video/fieldglass_manim_scene.py FieldglassExplainer
Or render immediately with zero LaTeX/Manim install via:
    python3 video/render_3b1b_explainer.py
"""

try:
    from manim import *
except ImportError:  # Allow syntax checking without manim installed
    Scene = object

FG_BG = "#0C1017"
FG_BLUE = "#58C4DD"
FG_GOLD = "#F7D060"
FG_GREEN = "#83C167"
FG_RED = "#FC6255"
FG_PURPLE = "#C586C0"


class FieldglassExplainer(Scene):
    """5-scene visual explanation of rigorous biomedical statistics inside Fieldglass Studio."""

    def construct(self):
        self.camera.background_color = FG_BG

        # Scene 1: Bar chart trap -> individual cells
        title = Text("The Trap Behind Bar Charts", font_size=42, color=WHITE)
        self.play(Write(title))
        self.wait(0.8)
        self.play(title.animate.to_edge(UP, buff=0.5).scale(0.65))

        bars = VGroup(
            Rectangle(width=1.4, height=1.8, fill_color=FG_BLUE, fill_opacity=0.65, stroke_color=FG_BLUE),
            Rectangle(width=1.4, height=3.1, fill_color=FG_RED, fill_opacity=0.65, stroke_color=FG_RED),
        ).arrange(RIGHT, buff=1.8, aligned_edge=DOWN).shift(DOWN * 0.4)
        self.play(FadeIn(bars, shift=UP * 0.3))
        self.wait(1.0)

        # Scene 2: SuperPlots (N = 3 biological replicates over 108 cells)
        note = Text("108 cells -> N = 3 independent experiments (Tukey HSD, P < 0.0001)", font_size=24, color=FG_GOLD)
        note.to_edge(DOWN, buff=0.6)
        self.play(Write(note))
        self.wait(1.2)
        self.play(FadeOut(VGroup(title, bars, note)))

        # Scene 3: 4PL Dose-Response in log10 space
        axes = Axes(
            x_range=[-10, -5, 1],
            y_range=[0, 110, 25],
            x_length=8.5,
            y_length=4.5,
            axis_config={"color": GREY_B},
        ).shift(DOWN * 0.2)
        wt_curve = axes.plot(lambda x: 6 + 93 / (1 + 10 ** ((-7.85 - x) * -1.15)), color=FG_BLUE)
        mut_curve = axes.plot(lambda x: 8 + 90 / (1 + 10 ** ((-6.70 - x) * -1.05)), color=FG_RED)
        eq = MathTex(
            r"Y = B + \frac{T - B}{1 + 10^{(\log\mathrm{IC}_{50} - X)\,h}}",
            font_size=34,
            color=FG_GOLD,
        ).to_edge(UP, buff=0.5)
        self.play(Create(axes), Write(eq))
        self.play(Create(wt_curve), Create(mut_curve), run_time=2.2)
        self.wait(1.2)
        self.play(FadeOut(VGroup(axes, wt_curve, mut_curve, eq)))

        # Scene 4: Neural-network-style architecture flow (inspired by 3b1b/_2017/nn)
        closing = VGroup(
            Text("Fieldglass Studio", font_size=54, color=WHITE),
            Text("Open-source biostatistics & visual science communication", font_size=24, color=FG_BLUE),
            Text("inventcures.github.io/oss-graphpad-prism", font_size=20, color=FG_GOLD),
        ).arrange(DOWN, buff=0.35)
        self.play(FadeIn(closing, shift=UP * 0.2))
        self.wait(2.0)
