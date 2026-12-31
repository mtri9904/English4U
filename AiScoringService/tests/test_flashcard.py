import io
import unittest
import wave
from unittest.mock import Mock, patch
from threading import Event

from fastapi import HTTPException
from speaking import flashcard_wav2vec as w2v
from speaking.flashcard import assess, compare, evaluate_recording


class FlashcardTests(unittest.TestCase):
    def test_second_opinion_only_when_two_transcripts_agree(self):
        check = Mock(return_value=["m", "aʊ", "θ"])
        for first, second in [("mouth", "mouse"), ("mouse", "mouth")]:
            result = evaluate_recording("mouth", first, ["m", "s"], lambda: second, check)
            self.assertFalse(result["matched"])
        check.assert_not_called()
        result = evaluate_recording("mouth", "Mouth.", ["m", "s"], lambda: "mouth", check)
        check.assert_called_once()
        self.assertEqual((result["status"], result["score"]), ("correct", 100))
        self.assertTrue(all(s["detected"] for s in result["sounds"]))

    def test_second_opinion_cannot_lower_grade_or_rescue_with_weak_evidence(self):
        for phones in ([], ["f", "ɪ", "ʃ"], ["k", "eɪ"]):
            result = evaluate_recording("cake", "cake", ["k", "s"], lambda: "cake", lambda: phones)
            self.assertEqual(result["status"], "retry")
        check = Mock()
        evaluate_recording("cake", "cake", ["k", "eɪ", "k"], lambda: "cake", check)
        check.assert_not_called()

    def test_memory_guard_and_load_failure(self):
        with patch.object(w2v, "_retry_at", 0), patch.object(w2v, "FLASHCARD_ENABLE_WAV2VEC", True), \
                patch.object(w2v, "available_memory", return_value=0) as memory, \
                patch.object(w2v, "_recognizer", side_effect=OSError) as load:
            self.assertEqual(w2v.second_opinion(None), [])
            self.assertTrue(w2v._loading.acquire(timeout=5))
            w2v._loading.release()
            load.assert_not_called()
            memory.return_value = 4 * 2**30
            w2v._retry_at = 0
            self.assertEqual(w2v.second_opinion(None), [])
            self.assertTrue(w2v._loading.acquire(timeout=5))
            w2v._loading.release()
            self.assertEqual(w2v.second_opinion(None), [])
            load.assert_called_once()

    def test_nonblocking_warmup(self):
        entered, finish = Event(), Event()

        def recognize(samples):
            entered.set()
            finish.wait(5)
            return ["k"]

        with patch.object(w2v, "_ready", None), patch.object(w2v, "_retry_at", 0), \
                patch.object(w2v, "FLASHCARD_ENABLE_WAV2VEC", True), \
                patch.object(w2v, "available_memory", return_value=4 * 2**30), \
                patch.object(w2v, "_recognizer", return_value=recognize) as load:
            w2v.start_warmup()
            self.assertTrue(entered.wait(3))
            try:
                self.assertEqual(w2v.second_opinion(None), [])
                self.assertIsNone(w2v._ready)
            finally:
                finish.set()
            self.assertTrue(w2v._loading.acquire(timeout=5))
            w2v._loading.release()
            self.assertEqual(w2v.second_opinion(None), ["k"])
            load.assert_called_once()

    def test_dictionary_variants_and_accents(self):
        for word, phones in [("read", ["ɹ", "ɛ", "d"]), ("read", ["ɹ", "i", "d"]),
                             ("car", ["k", "ɑː"]), ("go", ["ɡ", "əʊ"])]:
            with self.subTest(word=word, phones=phones):
                self.assertEqual(compare(word, word, phones)["score"], 100)

    def test_second_pass_conflict_on_short_word(self):
        result = evaluate_recording("beach", "Beach.", ["b", "i", "tʃ"], lambda: "Peach.")
        self.assertEqual(result["status"], "retry")
        self.assertIsNone(result["score"])
        self.assertFalse(result["matched"])

    def test_second_pass_needs_support(self):
        for phones, expected in [(["k", "eɪ"], "correct"), (["k", "t", "k", "s"], "word_only"),
                                 (["b", "i", "s"], "retry")]:
            result = evaluate_recording("cake", "cake", phones, lambda: "Cake!")
            self.assertEqual(result["status"], expected)
            if expected != "correct":
                self.assertIsNone(result["score"])

    def test_confident_long_word_only_needs_one_pass(self):
        second = Mock()
        result = evaluate_recording("access", "access", ["æ", "k", "s", "ɛ", "s"], second)
        self.assertEqual(result["score"], 100)
        second.assert_not_called()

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

    def test_split_diphthong_and_tied_affricate(self):
        result = compare("higher", "Higher.", ["h", "a", "j", "ɹ̩"])
        self.assertEqual((result["status"], result["score"]), ("correct", 100))
        self.assertEqual(compare("cheap", "cheap", ["t͡ʃ", "i", "p"])["score"], 100)

    def test_unreliable_transcript_does_not_pass(self):
        for target in ("urban", "open"):
            result = compare(target, "Open.", ["w", "b", "l", "ɪ", "n"])
            self.assertEqual(result["status"], "retry")
            self.assertIsNone(result["score"])
            self.assertFalse(result["matched"])

    def test_partial_and_wrong(self):
        partial = compare("cake", "cake", ["k", "eɪ"])
        self.assertEqual(partial["status"], "close")
        self.assertFalse(partial["matched"])
        wrong = compare("cake", "fish", ["f", "ɪ", "ʃ"])
        self.assertEqual((wrong["status"], wrong["score"]), ("incorrect", 0))

    def test_missing_evidence(self):
        for transcript, status in [("", "retry"), ("cake", "word_only")]:
            result = compare("cake", transcript, [])
            self.assertEqual(result["status"], status)
            self.assertIsNone(result["score"])

    def test_extra_or_missing_words_never_pass(self):
        for target, heard in [("cake", "a cake"), ("cake", "cake cake"),
                              ("good morning", "good"), ("a red apple", "red apple")]:
            with self.subTest(target=target, heard=heard):
                self.assertFalse(compare(target, heard, ["k", "eɪ", "k"])["matched"])

    def test_homophones_are_inconclusive(self):
        for target, heard, phones in [("sea", "see", ["s", "i"]),
                                      ("right", "write", ["ɹ", "a", "j", "t"])]:
            result = compare(target, heard, phones)
            self.assertEqual(result["status"], "retry")
            self.assertIsNone(result["score"])

    def test_case_punctuation_and_apostrophe(self):
        self.assertTrue(compare("don't", "Don’t!", ["d", "oʊ", "n", "t"])["matched"])
        self.assertTrue(compare("ice cream", "Ice-cream.", ["aɪ", "s", "k", "ɹ", "i", "m"])["matched"])

    @staticmethod
    def silent_wav(samples):
        data = io.BytesIO()
        with wave.open(data, "wb") as stream:
            stream.setparams((1, 2, 16000, 0, "NONE", "NONE"))
            stream.writeframes(bytes(samples * 2))
        data.seek(0)
        return data

    def test_invalid_audio_and_silence_skip_inference(self):
        model = Mock()
        for audio, status in [(io.BytesIO(b"junk"), 422), (self.silent_wav(800), 422),
                              (self.silent_wav(13 * 16000), 422),
                              (io.BytesIO(bytes(2_000_001)), 413)]:
            with self.subTest(size=audio.getbuffer().nbytes):
                with self.assertRaises(HTTPException) as err:
                    assess(model, "cake", audio)
                self.assertEqual(err.exception.status_code, status)
        result = assess(model, "cake", self.silent_wav(16000))
        self.assertEqual(result["status"], "retry")
        self.assertIsNone(result["score"])
        model.transcribe.assert_not_called()
