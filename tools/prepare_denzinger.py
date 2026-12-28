#!/usr/bin/env python3
"""Denzinger, The Sources of Catholic Dogma (older numbering) -> numbered paragraphs for build_data_catholic.py.
Usage: python3 -I prepare_denzinger.py denzinger.html OUT_TSV      (the page saved from https://patristica.net/denzinger/)
Output: number, label (heading and pope or council), paragraph. The paragraph is used only to find the references: the English is
Deferrari's translation of 1957, whose copyright is uncertain, so the builder never copies its wording into the site.
Condemned propositions are left out, because their use of Scripture is the condemned author's and not the Church's."""
import sys, re, html, collections
src, out = sys.argv[1:3]
CONDEMNED = [(368, 387), (431, 431), (449, 459), (471, 478), (484, 500), (501, 580), (581, 656), (717, 717), (719, 733), (741, 781), (1001, 1080), (1092, 1096), (1101, 1349), (1351, 1451),
             (1491, 1495), (1501, 1599), (1659, 1665), (1701, 1780), (1891, 1930), (2001, 2065), (2183, 2185)]
bad = lambda n: any(a <= n <= b for a, b in CONDEMNED)
s = open(src, encoding="utf-8", errors="replace").read()
s = re.sub(r"[ \t\r\n]+", " ", s); s = re.sub(r"(?:<br\s*/?>\s*){2,}|</?p[^>]*>|<hr ?/?>", "\n\n", s)
P = [re.sub(r"\s+", " ", x).strip() for x in html.unescape(re.sub(r"<[^>]+>", "", s)).replace("\xa0", " ").split("\n\n")]
P = [p for p in P if p]
SMALL = {"of", "the", "and", "in", "at"}
def name(h):
    h = re.sub(r"\(.*?\)|\*|\d.*$|APPROVED.*$|BETWEEN.*$|,.*$|-+$", "", h).strip(" ,.-")
    w = [x if re.fullmatch(r"[IVXL]+", x) else x.lower() if x.lower() in SMALL and i else x.capitalize() for i, x in enumerate(h.split())]
    return " ".join(w)
WHO = re.compile(r"^(?:(?:ST|BL)\. )?(?:[A-Z][A-Z.()' ]+?)(?: [IVXL]+)?,? ?\*? ?(?:I )?\(?\d{2,4}|^COUNCIL OF [A-Z ]+")
rows = []; n = 0; head = who = ""; pend = ""; cnt = collections.Counter(); names = []
nums = [int(m.group(1)) if (m := re.match(r"(\d{1,4})[a-z]?\b", p)) else None for p in P]
start = next(i for i, x in enumerate(P) if x.startswith("1 ") or x.startswith("1.") )
for i, p in enumerate(P):
    k = nums[i]
    if k and n < k <= n + 12 or k == 5000 or (k and k > n + 12 and k <= n + 60 and any(q and k < q <= k + 3 for q in nums[i + 1:i + 12]) and not n >= 5000): n = k
    if len(p) < 130 and not k and not p.startswith("["):
        if re.match(r"(?i)session", p): continue
        if WHO.match(p): who = {"The Vatican Council": "First Vatican Council", "Of the Year": ""}.get(name(p), name(p)); names.append((n, who)); head = pend = ""; continue
        if p.endswith("*"): head = (pend + " " + p).strip(" *"); pend = ""; continue
        pend = p if re.match(r"[A-Z]", p) and p[-1] not in ".:;\"" else ""
        continue
    pend = ""
    if not re.search(r"\d: ?\d", p) and len(p) < 60: continue
    if who == "First Vatican Council" and n > 1840: who = "Pius IX"
    if bad(n): cnt["paragraphs left out as condemned"] += 1; cnt["references in them"] += len(re.findall(r"[A-Z][a-z]+\.? ?\d{1,3}: ?\d", p)); continue
    if not n: continue
    w_ = "St. Celestine I" if 129 <= n <= 142 else "Pius IV" if 994 <= n <= 1000 else who          # documents of the pope printed after his council
    h = re.sub(r"\s+", " ", re.sub(r"\*|SESSION [IVXl]+ ?\([^)]*\)|^Chap\. ?[\dIVX]+\.? ?|^Can\. ?\d+\.? ?", "", head)).strip(" .*[]")
    h = re.sub(r"^(?:Ecumenical [IVXL]+|Confirmed by [A-Z]\w+ [IVXL]+) ?(?:\([^)]*\))? ?", "", h)
    p = re.sub(r"(\d{1,3})\s*:\s*(\d)", r"\1:\2", p)
    # "Matt. 3:2; 4:17" -> "Matt. 3:2; Matt. 4:17"
    for _ in range(4): p = re.sub(r"((?:[1-4] ?)?[A-Z][a-z]+\.?) ?(\d{1,3}:\d[\d ,\-–]*(?:ff?\.?)?) ?([;,]) (?:and |cf\.? )?(\d{1,3}:\d)", r"\1 \2\3 \1 \4", p)
    rows.append((n, f"no. {n}" + (f", “{h}”" if h else "") + (f", {w_}" if w_ else ""), p)); cnt["paragraphs kept"] += 1
with open(out, "w", encoding="utf-8") as o:
    for r in rows: o.write("\t".join(map(str, r)).replace("\n", " ") + "\n")
print(dict(cnt), "| numbers reached:", len({r[0] for r in rows}), "last", rows[-1][0])
if "-v" in sys.argv: print(names)
