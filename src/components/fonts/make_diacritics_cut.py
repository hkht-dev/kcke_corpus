#!/usr/bin/env python3
"""
python3 src/components/fonts/make_diacritics_cut.py node_modules src/components/fonts      (from the repository root)

The IAST letters of the three interface and reading faces, cut out of their Latin-Extended files (audit A9c-03, A9c-19).
@fontsource ships each family in subsets: the "latin" file and a "latin-ext" file of 33-85 KB that holds every
European letter. The site needs latin-ext only for the transliteration (ā ī ū ṛ ṝ ḷ ḹ ṅ ñ ṭ ḍ ṇ ś ṣ ḥ ṃ and capitals),
so every page fetched Inter, Source Serif 4 (+ italic) and Fraunces latin-ext — about 200 KB — for these letters.
This script keeps just those letters (each family's own glyphs, its marks, its kerning and its weight axis) in one small
variable file per face. They are declared in src/index.css as "Vani Diacritics Sans / Serif / Display", first in
--font-sans / --font-serif / --font-display, with a unicode-range of exactly the letters each file holds: a letter of the
set comes from the cut, every other letter from its family as before; a rarer European letter (ł, ő …) still fetches
the family's full latin-ext file. The faces are renamed (Source Serif carries a Reserved Font Name under the SIL Open
Font License); copyright and licence records are kept.

Needs fontTools and brotli (pip install fonttools brotli). Run it again when the @fontsource-variable packages change, and
copy the unicode-range it prints into src/index.css.
"""
import os
import sys

from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont

NM, OUT = sys.argv[1], sys.argv[2]
# IAST and the few letters of the corpus's other transliteration (ISO 15919 ē ō, Bengali ń ḿ), upper and lower case
LETTERS = "āĀīĪūŪṛṚṝṜḷḶḹḸṅṄṭṬḍḌṇṆśŚṣṢḥḤṃṂṁṀēĒōŌńŃḿḾḻḺ"
FACES = {
    # output file: (new family name, fontsource latin-ext file)
    "vani-diacritics-sans.woff2": ("Vani Diacritics Sans", "@fontsource-variable/inter/files/inter-latin-ext-wght-normal.woff2"),
    "vani-diacritics-serif.woff2": ("Vani Diacritics Serif", "@fontsource-variable/source-serif-4/files/source-serif-4-latin-ext-wght-normal.woff2"),
    "vani-diacritics-serif-italic.woff2": ("Vani Diacritics Serif", "@fontsource-variable/source-serif-4/files/source-serif-4-latin-ext-wght-italic.woff2"),
    "vani-diacritics-display.woff2": ("Vani Diacritics Display", "@fontsource-variable/fraunces/files/fraunces-latin-ext-wght-normal.woff2"),
}


def ranges(cps):
    cps, out, i = sorted(cps), [], 0
    while i < len(cps):
        j = i
        while j + 1 < len(cps) and cps[j + 1] == cps[j] + 1:
            j += 1
        out.append(f"U+{cps[i]:04X}" if i == j else f"U+{cps[i]:04X}-{cps[j]:04X}")
        i = j + 1
    return ", ".join(out)


def rename(font, family):
    name = font["name"]
    style = name.getDebugName(2) or "Regular"
    ps = family.replace(" ", "") + "-" + style.replace(" ", "")
    for rec in list(name.names):
        if rec.nameID in (1, 16):
            rec.string = family
        elif rec.nameID == 4:
            rec.string = f"{family} {style}"
        elif rec.nameID == 6:
            rec.string = ps
        elif rec.nameID == 3:
            rec.string = f"{ps};cut for Vani Atlas"
        elif rec.nameID == 25:
            rec.string = family.replace(" ", "")
    # named instances keep their style names; their PostScript names follow the new family
    if "fvar" in font:
        for inst in font["fvar"].instances:
            if inst.postscriptNameID not in (None, 0xFFFF):
                sub = name.getDebugName(inst.subfamilyNameID) or ""
                name.setName(family.replace(" ", "") + "-" + sub.replace(" ", ""), inst.postscriptNameID, 3, 1, 0x409)


for out, (family, rel) in FACES.items():
    font = TTFont(os.path.join(NM, rel))
    cmap = font.getBestCmap()
    keep = [ord(c) for c in LETTERS if ord(c) in cmap]
    opts = Options()
    opts.flavor = "woff2"
    opts.layout_features = ["*"]          # kerning and mark positioning between the kept letters
    opts.name_IDs = ["*"]
    opts.name_languages = ["*"]
    opts.notdef_outline = True
    opts.drop_tables += ["DSIG"]
    sub = Subsetter(opts)
    sub.populate(unicodes=keep)
    sub.subset(font)
    rename(font, family)
    path = os.path.join(OUT, out)
    font.flavor = "woff2"
    font.save(path)
    missing = "".join(c for c in LETTERS if ord(c) not in cmap)
    print(f"{out}: {os.path.getsize(path):,} bytes, {len(keep)} letters; not in the family: {missing or '-'}")
    print(f"  unicode-range: {ranges(keep)};")
