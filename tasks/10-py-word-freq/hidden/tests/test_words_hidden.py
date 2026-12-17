import unittest

from words import top_words


class TopWordsHiddenTest(unittest.TestCase):
    def test_ties_sorted_alphabetically(self):
        text = "O rato roeu a roupa do rei de Roma; o rei riu."
        self.assertEqual(top_words(text, 2), [("o", 2), ("rei", 2)])

    def test_accents_and_case(self):
        self.assertEqual(top_words("Ação, ação! AÇÃO e reação", 2), [("ação", 3), ("e", 1)])

    def test_digits_split_words(self):
        self.assertEqual(top_words("abc 123 abc4", 5), [("abc", 2)])

    def test_edge_cases(self):
        self.assertEqual(top_words("", 3), [])
        self.assertEqual(top_words("a a b", 0), [])
