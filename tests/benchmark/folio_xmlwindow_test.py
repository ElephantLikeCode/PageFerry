"""Synthetic cases for the separate publisher comparison. No PDFs are needed."""
import unittest

from folio_xmlwindow import classify, flat, hits, unpack, windows


def sections(first, second, last=""):
    # Inline tags must preserve every tail, including text just after a quote.
    return unpack(f"""<article>
    <front><article-meta><article-id>10.7554/eLife.12345.2</article-id></article-meta></front>
    <body><p>Next ﬁeld, planned for July</p></body>
    <sub-article article-type="referee-report"><body><p>{first}</p></body></sub-article>
    <sub-article article-type="author-comment"><body>
      <disp-quote><p>{second}</p></disp-quote><p>{last}</p>
    </body></sub-article>
    </article>""".encode(), "12345", "2")


def span(start, stop):
    return [(0, i) for i in range(start, stop)]


def layout(*strings):
    return [((1, 0), [(s, None) for s in line]) for line in strings]


class Publisher(unittest.TestCase):
    def test_literal(self):
        book = sections("the <italic>second</italic> crossing", "third edition", "Night falls")
        self.assertEqual(hits(book, [("the", "second", "crossing")]), "R")
        self.assertEqual(hits(book, [("third", "edi", "tion")]), "Q")
        self.assertEqual(hits(book, [("ht", "fa", "lls")]), "A")
        self.assertEqual(hits(book, [("dit", "ionNig", "ht")]), "X")
        self.assertEqual(hits(book, [("Next", "field", ",planned")]), "B")
        self.assertEqual(hits(book, [("Next", "Field", ",planned")]), "?")
        self.assertEqual(flat(" A −\u00a01\u00ad2 "), "A−12")

    def test_two_roles(self):
        line = ("r"*36, "mercury", "z"*36)
        sentence = "".join(line)
        book = sections(sentence, sentence)
        self.assertEqual(classify(book, [layout(sentence)], (0, span(36, 43))), "QR")
        self.assertEqual(classify(book, [layout(sentence)], None), ".")
        # The two halves of the same line cannot straddle a section boundary.
        self.assertEqual(hits(sections("alpha", "omega"), [("al", "phaom", "ega")]), "?")

    def test_only_at_line_end(self):
        spread = layout("x"*36+"ex-", "ample"+"y"*36)
        points = span(36, 39) + [(1, i) for i in range(5)]
        self.assertEqual({mid for _, mid, _ in windows(spread, points)}, {"ex-ample", "example"})
        self.assertEqual(windows(spread, points[:3] + points[4:]), [])
        stay = layout("x"*36+"ex-ample"+"y"*36)
        self.assertEqual({mid for _, mid, _ in windows(stay, span(36, 44))}, {"ex-ample"})
        self.assertEqual(windows(stay, span(3, 4)), [])
        self.assertEqual(windows(stay, []), [])


if __name__ == "__main__":
    unittest.main()
