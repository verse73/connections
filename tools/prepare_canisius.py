#!/usr/bin/env python3
"""St. Peter Canisius, A Summe of Christian Doctrine (English, 1592-96) -> groups of verses that he cites together.
Usage: python3 -I prepare_canisius.py A69066.xml OUT_TSV
Input: EEBO-TCP A69066 (github.com/textcreationpartnership/A69066, CC0). The references stand in the margin notes, in Vulgate numbering.
Output: page, text of the passage (spelling lightly modernised), references as b.c.v;... - one line per group.
A group is one margin note, or a run of neighbouring notes in the same sentence with one reference each (three at a time). References with an illegible figure,
and the older style that names only a chapter and a letter (Rom. 5, b), are left out."""
import sys, re, html, collections
src, out = sys.argv[1:3]
s = open(src, encoding="utf-8").read(); s = s[s.index("<body"):]
s = re.sub(r"<gap[\s\S]*?</gap>", "•", s)
s = re.sub(r'<g ref="char:EOL(?:un)?hyphen"/>', "", s)
s = re.sub(r'(\w)<g ref="char:cmbAbbrStroke">[^<]*</g>', lambda m: m.group(1) + "~", s)
# a stroke over a vowel stands for a following m or n
s = re.sub(r"\b([Tt]he|[Ww]ho)~(?!\w)", r"\1m", s); s = re.sub(r"\b([Tt]he)~(?=s[ei]l)", r"\1m", s); s = re.sub(r"\b([Ff]ro)~(?!\w)", r"\1m", s); s = re.sub(r"~(?=\s*[bpm]\w)", "m", s); s = s.replace("~", "n")
s = re.sub(r"<g [^>]*>([^<]*)</g>|<g [^>]*/>", r"\1", s).replace("ſ", "s")
NUMB = {"reg": 8, "sam": 8, "par": 12, "paral": 12, "esd": 14, "esdr": 14, "mac": 44, "mach": 44, "cor": 52, "co": 52, "thes": 58, "thess": 58, "tim": 60, "ti": 60, "io": 0, "ioan": 0, "ioa": 0}
FIRST = {"pet": (1, 2, 66), "io": (1, 3, 68), "ioan": (1, 3, 68), "ioa": (1, 3, 68)}
ONE = {"gen": 0, "exod": 1, "exo": 1, "ex": 1, "leu": 2, "leuit": 2, "num": 3, "deut": 4, "deu": 4, "ios": 5, "iosue": 5, "iud": 6, "iudic": 6, "ruth": 7, "tob": 16, "iudith": 17, "hest": 18, "iob": 19,
       "psal": 20, "ps": 20, "psa": 20, "pro": 21, "prou": 21, "eccles": 22, "eccle": 22, "cant": 23, "sap": 24, "eccli": 25, "esa": 26, "isa": 26, "hier": 27, "ierem": 27, "thren": 28, "baruc": 29, "bar": 29, "ezech": 30, "ezec": 30, "dan": 31,
       "ose": 32, "ioel": 33, "amos": 34, "ionae": 36, "ion": 36, "mich": 37, "abac": 39, "habac": 39, "zach": 42, "mal": 43, "malach": 43, "mat": 46, "matt": 46, "mar": 47, "marc": 47, "luc": 48, "lu": 48, "luk": 48, "io": 49, "ioan": 49, "ioa": 49,
       "act": 50, "ro": 51, "rom": 51, "gal": 54, "eph": 55, "ephes": 55, "phil": 56, "philip": 56, "col": 57, "colos": 57, "tit": 62, "heb": 64, "he": 64, "hebr": 64, "iac": 65, "iacob": 65, "apoc": 72, "apo": 72, "ap": 72}
TOK = re.compile(r"(?:(?P<n>[1-4])\.? ?)?(?P<w>[A-Z][a-z]+)\.? ?(?P<c>\d{1,3}) ?[,.] ?(?P<v>\d{1,3})(?!\d|•)|(?P<amp>(?:&|et)\.? ?)(?P<c2>\d{1,3}) ?, ?(?P<v2>\d{1,3})(?!\d|•)")
MORE = re.compile(r"[ .,]{1,2}(\d{1,3})(?!\d|•| ?, ?\d|\.? ?[A-Z])")
skipped = collections.Counter()
def refs(note):
    note = re.sub(r"\s+", " ", note); res = []; b = None; end = 0
    for m in TOK.finditer(note):
        if m.group("w"):
            w = m.group("w").lower(); n = int(m.group("n") or 0); b = None
            if n and w in FIRST and n <= FIRST[w][1]: b = FIRST[w][2] + n - 1
            elif n and w in NUMB and w not in FIRST and n <= (4 if w == "reg" else 2): b = NUMB[w] + n - 1
            elif w in ONE: b = ONE[w]
            if b is None: skipped[w] += 1; continue
            c, v = int(m.group("c")), int(m.group("v"))
        else:
            if b is None or m.start() - end > 3: b = None; continue           # "& 16, 7" goes on from the reference just before it
            c, v = int(m.group("c2")), int(m.group("v2"))
        res.append((b, c, v)); end = m.end()
        while (k := MORE.match(note, end)): res.append((b, c, int(k.group(1)))); end = k.end()
    return res
def modern(t):
    """haue -> have, vnto -> unto, iudge -> judge; other old spellings stay as printed"""
    def f(m):
        w = m.group(0); V = "aeiouy"
        w = re.sub(r"^([vV])(?=[^aeiouyAEIOUY])", lambda k: "u" if k.group(1) == "v" else "U", w)
        w = re.sub(r"(?<=[aeioryl])u(?=[aeiy])", lambda k: "v", w) if not re.match(r"(?i).*(cruel|frui|bruis|true|virtue|vertue|continue|value|vsual|usual|glorie)", w) else w
        w = re.sub(r"^I(?=[AEOU][A-Z])", "J", w).replace("AVL", "AUL")
        return re.sub(r"^([iI])(?=[aeou])", lambda k: "j" if k.group(1) == "i" else "J", w)
    return re.sub(r"[A-Za-z]+", f, re.sub(r"\b(un|sub|ob|in|re|pre)i(?=[aeou])", r"\1j", re.sub(r"\b([Aa])du(?=[aeio])", r"\1dv", re.sub(r"deuo", "devo", t))).replace("VV", "W").replace("vv", "w"))
rows = []; page = "?"; cnt = collections.Counter()
for p in re.finditer(r'<pb n="([^"]+)"[^>]*>|<p\b[^>]*>([\s\S]*?)</p>', s):
    if p.group(1): page = p.group(1); continue
    body = p.group(2); notes = []
    def keep(m): notes.append(html.unescape(re.sub(r"<[^>]+>", "", m.group(1)))); return f"\x01{len(notes) - 1}\x02"
    pg = re.search(r'<pb n="([^"]+)"', body); here = page
    body = re.sub(r"<note\b[^>]*>([\s\S]*?)</note>", keep, body)
    body = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", body))).strip()
    for sent in re.split(r"(?<=[.?!])\s+(?=[A-Z\x01])", body):
        ids = [int(x) for x in re.findall(r"\x01(\d+)\x02", sent)]
        if not ids: continue
        R = [refs(notes[i]) for i in ids]; flat = list(dict.fromkeys(r for x in R for r in x)); cnt["references"] += len(flat)
        plain = modern(re.sub(r"\s+", " ", re.sub(r"\x01\d+\x02", " ", sent)).replace(" ,", ",").replace(" .", ".").strip())
        # keep the part of a long sentence that the note is attached to
        def near(i):
            q = sent.index(f"\x01{i}\x02"); a = modern(re.sub(r"\s+", " ", re.sub(r"\x01\d+\x02", " ", sent[:q]))); z = modern(re.sub(r"\s+", " ", re.sub(r"\x01\d+\x02", " ", sent[q:])))
            a = a if len(a) < 190 else "…" + a[-190:].split(" ", 1)[1]; z = z if len(z) < 110 else z[:110].rsplit(" ", 1)[0] + "…"
            return re.sub(r"\s+", " ", a + " " + z).strip()
        text_ = lambda i: plain if len(plain) <= 300 else near(i)
        run = []                                                                  # neighbouring notes with one reference each
        def close():
            u = list(dict.fromkeys(r for _, r in run))
            if len(u) >= 2:
                for k in range(0, max(1, len(u) - 1), 2): rows.append((here, text_(run[min(k, len(run) - 1)][0]), u[k:k + 3])); cnt["runs of single notes"] += 1
            run.clear()
        for i, x in zip(ids, R):
            x = list(dict.fromkeys(x))
            if len(x) == 1: run.append((i, x[0])); continue
            close()
            if len(x) >= 2: rows.append((here, text_(i), x)); cnt["notes with several references"] += 1
        close()
    if pg: page = re.findall(r'<pb n="([^"]+)"', body)[-1] if '<pb n="' in body else pg.group(1)
with open(out, "w", encoding="utf-8") as o:
    for pgn, t, r in rows: o.write(f"{pgn}\t{t}\t{';'.join('.'.join(map(str, x)) for x in r)}\n")
print("chapter-and-letter references left out:", len(re.findall(r"[A-Z][a-z]+\. \d{1,3}[,.] [a-g]\b", s)));
print(dict(cnt), "groups:", len(rows), "| words before figures that are not Bible books:", skipped.most_common(25))
