#!/usr/bin/env python3
"""
python3 src/components/fonts/make_iast_fallback.py node_modules src/components/fonts      (from the repository root)

Small fallback faces for the IAST letters that the bundled web fonts lack:
  Source Serif 4 (upright and italic): ṁ Ṁ
  Fraunces:                            ṁ Ṁ ṅ Ṅ ṝ Ṝ ḹ Ḹ
Each letter is composed from the family's OWN glyphs — the base letter and the mark the family uses on its other
letters (ṃ / ṅ / ż / ā …), placed where the family places its marks — at fixed weights (static instances of the
variable fonts), then cut down to just those letters. The faces are renamed (Source Serif carries a Reserved Font
Name under the SIL Open Font License); copyright and licence records are kept.
Needs fontTools and brotli (pip install fonttools brotli). The faces are declared in src/index.css ("Vani IAST Serif",
"Vani IAST Display"); run this again only when the @fontsource-variable packages change.
"""
import os
import sys

from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphComponent
from fontTools.varLib.instancer import instantiateVariableFont

NM, OUT = sys.argv[1], sys.argv[2]
WEIGHTS = [400, 500, 600, 700]
SOURCES = {
    # family name, source file, style, letters to make
    "serif": ("Vani IAST Serif", "@fontsource-variable/source-serif-4/files/source-serif-4-latin-ext-wght-normal.woff2", "normal", "ṁṀ"),
    "serif-italic": ("Vani IAST Serif", "@fontsource-variable/source-serif-4/files/source-serif-4-latin-ext-wght-italic.woff2", "italic", "ṁṀ"),
    "display": ("Vani IAST Display", "@fontsource-variable/fraunces/files/fraunces-latin-ext-wght-normal.woff2", "normal", "ṁṀṅṄṝṜḹḸ"),
}
USE_MY_METRICS, ROUND_XY = 0x200, 0x4


def make(key, weight):
    family, rel, style, letters = SOURCES[key]
    font = TTFont(os.path.join(NM, rel))
    font = instantiateVariableFont(font, {"wght": weight}, updateFontNames=False)
    glyf, hmtx = font["glyf"], font["hmtx"]
    cmap = font.getBestCmap()

    def comps(ch):
        g = glyf[cmap[ord(ch)]]
        assert g.isComposite(), ch
        return g.components

    def xcenter(name):
        g = glyf[name]
        g.recalcBounds(glyf)
        return (g.xMin + g.xMax) / 2

    def ymax(name):
        g = glyf[name]
        g.recalcBounds(glyf)
        return g.yMax

    def mark_of(ch, i=1):
        c = comps(ch)[i]
        return c.glyphName, c.x, c.y

    def anchor(ch, i=1):
        """where the family centres the mark of `ch` (its i-th component) — the letter's top or bottom anchor"""
        name, x, _ = mark_of(ch, i)
        return x + xcenter(name)

    def base_of(ch):
        return comps(ch)[0].glyphName

    # the letter whose top and bottom marks both exist gives the slant between the two anchors (italic)
    if key.startswith("serif"):
        ref_lower, ref_upper = ("ṅ", "ṇ"), ("Ṅ", "Ṇ")
    else:
        ref_lower, ref_upper = ("ż", "ẓ"), ("Ż", "Ẓ")
    shift_lower = anchor(ref_lower[0]) - anchor(ref_lower[1])
    shift_upper = anchor(ref_upper[0]) - anchor(ref_upper[1])
    dot_lower, _, dot_lower_y = mark_of(ref_lower[0])
    dot_upper, _, dot_upper_y = mark_of(ref_upper[0])
    macron_lower, _, macron_lower_y = mark_of("ā")
    macron_upper, _, macron_upper_y = mark_of("Ā")

    def top_of(dotbelow_ch, upper):
        """the top anchor of the base letter of `dotbelow_ch` (a letter with a dot below)"""
        return anchor(dotbelow_ch) + (shift_upper if upper else shift_lower)

    plans = {
        "ṁ": ("ṃ", [("dot", False)]),
        "Ṁ": ("Ṃ", [("dot", True)]),
        "ṅ": ("ṇ", [("dot", False)]),
        "Ṅ": ("Ṇ", [("dot", True)]),
        "ṝ": ("ṛ", [("below", None), ("macron", False)]),
        "Ṝ": ("Ṛ", [("below", None), ("macron", True)]),
        "ḹ": ("ḷ", [("below", None), ("macron-tall", None)]),
        "Ḹ": ("Ḷ", [("below", None), ("macron", True)]),
    }
    made = []
    for ch in letters:
        src, marks = plans[ch]
        base = base_of(src)
        parts = [(base, 0, 0, ROUND_XY | USE_MY_METRICS)]
        for kind, upper in marks:
            if kind == "below":                      # the dot below exactly as in the source letter
                name, x, y = mark_of(src)
                parts.append((name, x, y, ROUND_XY))
                continue
            if kind == "dot":
                name, y = (dot_upper, dot_upper_y) if upper else (dot_lower, dot_lower_y)
            elif kind == "macron":
                name, y = (macron_upper, macron_upper_y) if upper else (macron_lower, macron_lower_y)
            else:                                    # macron over an ascender: the capital's, raised to clear the stem
                name = macron_upper
                y = macron_upper_y + max(0, ymax(base) - ymax(base_of("Ā")))
                upper = True
            x = top_of(src, upper) - xcenter(name)
            parts.append((name, round(x), round(y), ROUND_XY))
        g = Glyph()
        g.numberOfContours = -1
        g.components = []
        for name, x, y, flags in parts:
            c = GlyphComponent()
            c.glyphName, c.x, c.y, c.flags = name, x, y, flags
            g.components.append(c)
        new = f"vani{ord(ch):04X}"
        glyf[new] = g
        hmtx[new] = (hmtx[base][0], 0)
        g.recalcBounds(glyf)
        hmtx[new] = (hmtx[base][0], g.xMin)
        for t in font["cmap"].tables:
            if t.isUnicode():
                t.cmap[ord(ch)] = new
        made.append(ord(ch))
    font.setGlyphOrder(glyf.glyphOrder)

    opts = Options()
    opts.layout_features = []
    opts.hinting = False
    opts.notdef_outline = False
    opts.name_IDs = ["*"]
    opts.name_languages = ["*"]
    opts.glyph_names = False
    opts.flavor = "woff2"
    sub = Subsetter(opts)
    sub.populate(unicodes=made)
    sub.subset(font)

    # renamed: the subset is a modified font (OFL); copyright (0), licence (13, 14) and the rest stay as they were
    sub_name = ("Italic" if style == "italic" else "Regular") if weight == 400 else f"{weight}{' Italic' if style == 'italic' else ''}"
    ps = f"{family.replace(' ', '')}-{weight}{'Italic' if style == 'italic' else ''}"
    for rec in font["name"].names:
        if rec.nameID in (1, 16):
            rec.string = family
        elif rec.nameID in (2, 17):
            rec.string = sub_name
        elif rec.nameID == 3:
            rec.string = f"{ps};vani-atlas"
        elif rec.nameID == 4:
            rec.string = f"{family} {sub_name}"
        elif rec.nameID == 6:
            rec.string = ps
    out = os.path.join(OUT, f"vani-iast-{key}-{weight}.woff2")
    font.flavor = "woff2"
    font.save(out)
    return out, os.path.getsize(out)


os.makedirs(OUT, exist_ok=True)
for key in SOURCES:
    for w in WEIGHTS:
        out, size = make(key, w)
        print(f"{size:6d} B  {os.path.basename(out)}")
