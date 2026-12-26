"""LaTeX papers store every space as its own span and set section numbers apart from titles."""
import unittest

from app.services.parser_service import ParserService


def span(text, bold=False, size=10):
    return {"text": text, "size": size, "font": "Times-Bold" if bold else "Times", "flags": 16 if bold else 0}


def line(spans, x0=100, x1=300, y=100):
    return {"spans": spans, "bbox": (x0, y, x1, y + 12)}


def texts(*lines):
    return [item.text for item in ParserService._layout_lines_from_dict({"blocks": [{"type": 0, "lines": list(lines)}]}, 800)]


class JustifiedTextTests(unittest.TestCase):
    def test_space_spans_keep_words_apart(self):
        words = [part for word in "Most competitive models have an encoder".split() for part in (span(word), span(" "))]
        self.assertEqual(texts(line(words)), ["Most competitive models have an encoder"])

    def test_blank_lines_and_blank_span_styles_are_still_ignored(self):
        self.assertEqual(texts(line([span(" "), span("  ")])), [])
        styled = ParserService._layout_lines_from_dict({"blocks": [{"type": 0, "lines": [
            line([span("Plain"), span(" ", bold=True, size=30), span("text")])]}]}, 800)[0]
        self.assertEqual((styled.bold, styled.font_size), (False, 10))

    def test_section_number_beside_its_title_is_dropped(self):
        number, title = line([span("3.2.1", bold=True)], 100, 122), line([span("Scaled Routing", bold=True)], 134, 220)
        self.assertEqual(texts(number, title), ["Scaled Routing"])

    def test_other_numbers_are_kept(self):
        for lines in (
            [line([span("3.2")], 100, 115), line([span("Plain body text")], 125, 220)],                        # not bold
            [line([span("3.2", bold=True)], 100, 115), line([span("4.5", bold=True)], 125, 140)],              # table cells
            [line([span("3.2", bold=True)], 100, 115), line([span("Title", bold=True)], 125, 220, y=140)],     # another row
            [line([span("41.8", bold=True)], 100, 118), line([span("Best score", bold=True)], 300, 380)],      # far away
        ):
            self.assertEqual(len(texts(*lines)), 2)


if __name__ == "__main__":
    unittest.main()
