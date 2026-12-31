import unittest
from speaking.flashcard import compare


class FlashcardTests(unittest.TestCase):
    def test_whole_word(self):
        for heard in ("ca", "cupcake", "a cake", "", "cat", "cake cake"):
            self.assertFalse(compare("cake", heard, [])["matched"])
        self.assertTrue(compare("cake", "Cake!", [])["matched"])
        self.assertTrue(compare("one", "1.", [])["matched"])

    def test_repeated_consonant(self):
        result = compare("cake", "cake", ["k", "eɪ"])
        self.assertEqual([s["detected"] for s in result["sounds"]], [True, True, False])

    def test_unknown(self):
        self.assertEqual(compare("xyzxyzxyz", "", [])["sounds"], [])
