"""Subset Recursive for the homepage introduction and quote."""

from html import unescape
from pathlib import Path
from re import sub

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

root = Path(__file__).resolve().parents[1]
intro = (root / "src/content/intro.html").read_text(encoding="utf-8")
profile = intro.partition('<div class="profile">')[2].partition("</div>")[0]
text = unescape(sub("<[^>]+>", "", profile)).strip()
if not text:
    raise SystemExit("Missing profile text in src/content/intro.html")

font = TTFont(root / "static/fonts/Recursive.woff2", recalcTimestamp=False)
options = subset.Options()
options.layout_features = ["kern", "liga", "calt", "rlig"]
options.hinting = False
options.recalc_timestamp = False
glyphs = subset.Subsetter(options=options)
glyphs.populate(text=text)
glyphs.subset(font)

axes = dict(MONO=0, slnt=0, CRSV=0.5, CASL=0, wght=(400, 510))
result = instantiateVariableFont(font, axes, inplace=True)
result.flavor = "woff2"
result.save(root / "art/RecursiveIntro.woff2")
