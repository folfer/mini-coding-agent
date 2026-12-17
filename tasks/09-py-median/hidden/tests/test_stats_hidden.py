import unittest

from stats import median


class MedianHiddenTest(unittest.TestCase):
    def test_even(self):
        self.assertEqual(median([4, 1, 3, 2]), 2.5)

    def test_single(self):
        self.assertEqual(median([5]), 5)

    def test_two(self):
        self.assertEqual(median([1, 2]), 1.5)

    def test_does_not_mutate(self):
        data = [3, 1, 2]
        median(data)
        self.assertEqual(data, [3, 1, 2])

    def test_empty(self):
        with self.assertRaises(ValueError):
            median([])
