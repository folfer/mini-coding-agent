import unittest

from words import top_words


class TopWordsTest(unittest.TestCase):
    def test_basic(self):
        self.assertEqual(top_words("a b a", 1), [("a", 2)])
