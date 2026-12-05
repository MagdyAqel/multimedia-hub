"""Generate the small DEMO files served from public/demo/ (referenced by supabase/seed.sql).

Run:  python3 scripts/generate-demo-files.py   (requires: reportlab, python-pptx)
All content is fictional sample material, clearly marked "DEMO".
"""
from pathlib import Path

from pptx import Presentation
from pptx.util import Pt
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

OUT = Path(__file__).resolve().parent.parent / "public" / "demo"
OUT.mkdir(parents=True, exist_ok=True)
INDIGO = HexColor("#4f46e5")


def pdf(name: str, title: str, lines: list[str]) -> None:
    c = canvas.Canvas(str(OUT / name), pagesize=A4)
    c.setTitle(f"[DEMO] {title}")
    w, h = A4
    c.setFillColor(INDIGO)
    c.rect(0, h - 90, w, 90, fill=1, stroke=0)
    c.setFillColor(HexColor("#ffffff"))
    c.setFont("Helvetica-Bold", 22)
    c.drawString(50, h - 55, title)
    c.setFont("Helvetica", 10)
    c.drawString(50, h - 75, "Multimedia Hub - DEMONSTRATION CONTENT (fictional sample)")
    c.setFillColor(HexColor("#0f172a"))
    c.setFont("Helvetica", 13)
    y = h - 140
    for line in lines:
        c.drawString(50, y, line)
        y -= 24
    c.setFont("Helvetica-Oblique", 9)
    c.setFillColor(HexColor("#64748b"))
    c.drawString(50, 40, "This file is demo data for trying the platform. Replace it with real course material.")
    c.showPage()
    c.save()


pdf("demo-lecture.pdf", "Lecture 1 - Media Types", [
    "1. Discrete media: text, still images, vector graphics.",
    "2. Continuous media: audio, video, animation.",
    "3. Digitization = sampling + quantization.",
    "4. Bit depth n gives 2^n quantization levels.",
    "5. Nyquist: sample at least twice the highest frequency.",
])
pdf("demo-summary.pdf", "Summary - Sampling & Quantization", [
    "- Sampling rate (Hz): how often the signal is measured.",
    "- Quantization: mapping samples to discrete levels.",
    "- Aliasing appears when fs < 2 * fmax.",
    "- 8-bit = 256 levels; 16-bit = 65,536 levels.",
])
pdf("demo-exam.pdf", "Previous Exam (DEMO)", [
    "Q1. Define continuous media and give two examples.  (4 pts)",
    "Q2. State the Nyquist theorem.  (3 pts)",
    "Q3. How many levels does a 10-bit sample have?  (3 pts)",
    "Q4. Compare lossy and lossless compression.  (5 pts)",
])

prs = Presentation()
for title, body in [
    ("[DEMO] Lecture 1 - Media Types", "Multimedia Hub - demonstration slides"),
    ("Discrete vs continuous media", "Text & images are discrete; audio & video are continuous."),
    ("Digitization", "Sampling + quantization turn analog signals into bits."),
]:
    slide = prs.slides.add_slide(prs.slide_layouts[1])
    slide.shapes.title.text = title
    slide.placeholders[1].text = body
    for p in slide.placeholders[1].text_frame.paragraphs:
        for r in p.runs:
            r.font.size = Pt(24)
prs.save(str(OUT / "demo-slides.pptx"))
print("Demo files written to", OUT)
