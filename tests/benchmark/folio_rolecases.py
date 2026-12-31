"""Select exact phrases from published reports and quoted replies.

Frozen before any matcher output. A case asks whether a specific role
and *the same text* survive, not whether a different paraphrase would do.
No fuzzy match or model score participates in constructing the reference.
"""
from dataclasses import dataclass
import hashlib
import re
from collections import Counter, defaultdict

from folio_xmlwindow import flat


def ranges(text, needle):
    lo = 0
    while (i := text.find(needle, lo)) >= 0:
        yield i, i + len(needle)
        lo = i + 1


def roles(xml, phrase):
    """Multiplicity matters. A match across a quote edge is not eligible."""
    result = []
    for part in xml:
        for lo, hi in ranges(part.text, phrase):
            if part.kind == "R":
                result.append("R")
            elif part.kind == "A" and all(part.quoted[lo:hi]):
                result.append("Q")
            else:
                return ""
    if len(result) != len(set(result)):
        return ""
    return "".join(sorted(result))


@dataclass(frozen=True)
class Range:
    page: int
    stops: tuple

    def compact(self):
        return [self.page, [list(pair) for pair in self.stops]]


def markable(lines, points):
    from gold import boxes, points_in
    vals = list(points)
    if len(vals) > 92 or len(vals) < 16:
        return False
    if vals[-1][0] - vals[0][0] not in (0, 1, 2):
        return False
    marks = boxes(lines, vals)
    return 1 <= len(marks) <= 3 and points_in(lines, marks) == [list(v) for v in vals]


class Volume:
    def __init__(self, doc, xml):
        from shuffle import lines
        self.xml = xml
        self.sheets = [lines(p) for p in doc]
        self.index = []
        self.spans = []
        replies = []
        reviewers = []
        titles = []
        for page, sheet in enumerate(self.sheets):
            raw, glyphs = [], []
            for i, (direction, letters) in enumerate(sheet):
                source = "".join(x for x, rect in letters)
                label = flat(source).casefold()
                if label in ("authorresponse:", "authorresponse"):
                    replies.append((page, i))
                if re.fullmatch(r"reviewer#?[1-9][0-9]?\(publicreview\):?", label):
                    reviewers.append((page, i))
                if label in ("publicreviews:", "publicreviews"):
                    titles.append((page, i))
                for col, (char, box) in enumerate(letters):
                    t = flat(char)
                    raw.append(t)
                    glyphs.extend([(i, col)] * len(t))
            self.index.append("".join(raw))
            self.spans.append(glyphs)
        # Printed gates use the whole document, not the app's heading
        # recogniser. XML membership must corroborate *all* occurrences.
        self.valid = (len(replies) == sum(x.kind=="A" for x in xml) <= 1
                      and bool(reviewers or titles))
        self.boundary = min(replies, default=(len(doc), 0))
        self.begin = min(reviewers + titles, default=(len(doc), 0))
        self.valid &= self.begin < self.boundary
        self.packed = "\x00".join(self.index)
        self.cache = {}

    def phrase(self, s):
        if s not in self.cache:
            self.cache[s] = self._phrase(s)
        return self.cache[s]

    def _phrase(self, s):
        evidence = roles(self.xml, s)
        if not evidence or self.packed.count(s) != len(evidence):
            return {}
        byrole = {}
        for p, text in enumerate(self.index):
            for a, b in ranges(text, s):
                grid = self.spans[p]
                if (a and grid[a-1] == grid[a]) or (b < len(text) and grid[b-1] == grid[b]):
                    return {}
                cuts = tuple(dict.fromkeys(grid[a:b]))
                if (p, cuts[0][0]) < self.begin or not markable(self.sheets[p], cuts):
                    return {}
                role = "R" if (p, cuts[0][0]) < self.boundary else "Q"
                if role in byrole or (p,cuts[0][0]) == self.boundary:
                    return {}
                if "".join(flat(self.sheets[p][i][1][j][0]) for i,j in cuts) != s:
                    return {}
                byrole[role] = Range(p, cuts)
        if "".join(sorted(byrole)) != evidence:
            return {}
        return byrole

    def pool(self):
        # Pick ordinary prose over a single line with whole word ends.
        # Request spans without layout digits, references or typography
        # dependent normalization. The revision may wrap over three lines.
        for page in range(self.begin[0],len(self.sheets)):
            for line, (_, cells) in enumerate(self.sheets[page]):
                if (page,line) < self.begin or len(cells)<32:
                    continue
                pieces = []
                for j, (c,box) in enumerate(cells):
                    if j and box[0] - cells[j-1][1][2] > max(.5,.095*(box[3]-box[1])):
                        pieces.append(" ")
                    pieces.append(c)
                text = "".join(pieces)
                words = list(re.finditer(r"(?<!\S)[A-Za-z]{2,}(?=[ ,.?!;:]|$)",text))
                for i in range(0,len(words),3):
                    end = next((w for w in words[i+4:] if w.end()-words[i].start()>=36),None)
                    if not end:
                        continue
                    phrase = text[words[i].start():end.end()]
                    if 36<=len(phrase)<=68 and re.fullmatch(r"[A-Za-z ,;]+",phrase):
                        yield flat(phrase)


def pick(first, revised, seed, cap=2):
    if not first.valid or not revised.valid:
        return None
    selected = []
    used = defaultdict(set)
    tally = Counter()
    order = lambda t: hashlib.sha256((seed + "/" + t).encode("ascii")).digest()
    groups = defaultdict(list)
    for s in sorted(set(first.pool()), key=order):
        if s not in revised.packed:
            continue
        a, b = first.phrase(s), revised.phrase(s)
        if not a or not b:
            continue
        for role, slot in a.items():
            group = role + "-" + "".join(sorted(b))
            groups[group].append((s, slot, b))
    for name in ["R-QR","Q-QR","R-Q","Q-R","R-R","Q-Q"]:
        for s, u, dest in groups[name]:
            if tally[name] >= cap:
                break
            cells = [("a",u)] + [("b",v) for v in dest.values()]
            if any(j in used[side,slot.page,i]
                   for side,slot in cells for i,j in slot.stops):
                continue
            for side,slot in cells:
                for i,j in slot.stops:
                    used[side,slot.page,i].add(j)
            selected.append((name,u,dest))
            tally[name] += 1
    return sorted(selected,key=lambda v:(v[1].page, v[1].stops[0]))
