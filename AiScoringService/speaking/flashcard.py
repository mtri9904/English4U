import io
import re
import tempfile
import threading
import wave
from difflib import SequenceMatcher
from functools import lru_cache
from itertools import islice, product
from pathlib import Path

import av
import cmudict
import numpy as np
from fastapi import HTTPException
from speaking.pronunciation import run_allosaurus_phone_recognition
from speaking.flashcard_wav2vec import second_opinion
from settings import SPEAKING_ENABLE_ALLOSAURUS

_gate = threading.BoundedSemaphore(1)
IPA = dict(zip(
    "AA AE AH AO AW AY B CH D DH EH ER EY F G HH IH IY JH K L M N NG OW OY P R S SH T TH UH UW V W Y Z ZH".split(),
    "ɑ æ ʌ ɔ aʊ aɪ b tʃ d ð ɛ ɝ eɪ f ɡ h ɪ i dʒ k l m n ŋ oʊ ɔɪ p ɹ s ʃ t θ ʊ u v w j z ʒ".split(),
))
DIGITS = "zero one two three four five six seven eight nine".split()


def tokens(text):
    return [DIGITS[int(w)] if re.fullmatch("[0-9]", w) else w
            for w in re.findall(r"[a-z0-9]+(?:'[a-z]+)?", text.lower().replace("’", "'"))]


@lru_cache(maxsize=1)
def lexicon():
    return cmudict.dict()


def reference(words, actual=()):
    choices = []
    for word in words:
        variants = lexicon().get(word)
        if not variants:
            return []
        choices.append(variants)

    # Bound dictionary combinations even for multi-word cards.
    candidates = []
    for variant in islice(product(*choices), 16):
        ipa = ["ə" if p == "AH0" else IPA[p.rstrip("012")] for part in variant for p in part]
        candidates.append(ipa)
        # Allow non-rhotic /r/ after a vowel at word end or before a consonant.
        vowels = {"ɑ", "æ", "ʌ", "ɔ", "aʊ", "aɪ", "ɛ", "ɝ", "eɪ", "ɪ", "i", "oʊ", "ɔɪ", "ʊ", "u", "ə"}
        if "ɹ" in ipa:
            candidates.append([p for i, p in enumerate(ipa) if not (
                p == "ɹ" and i and ipa[i-1] in vowels and
                (i+1 == len(ipa) or ipa[i+1] not in vowels))])
    return max(candidates, key=lambda c: SequenceMatcher(None, c, actual, autojunk=False).ratio())


def normalize_phones(phones):
    # eng2102 emits tied affricates, syllabic r and split diphthongs.
    pairs = {("a", "j"): "aɪ", ("e", "j"): "eɪ", ("ɔ", "j"): "ɔɪ",
             ("a", "w"): "aʊ", ("o", "w"): "oʊ"}
    result = []
    for raw in phones:
        phone = raw.rstrip("ʰː").replace("͡", "").replace("ɹ̩", "ɝ")
        phone = {"ɜ": "ɝ", "əʊ": "oʊ", "ɒ": "ɑ"}.get(phone, phone)
        merged = pairs.get((result[-1], phone)) if result else None
        if merged:
            result[-1] = merged
        else:
            result.append(phone)
    return result


def compare(target, transcript, phones, confirmation=None):
    words, heard = tokens(target), tokens(transcript)
    actual = normalize_phones(phones)
    expected = reference(words, actual)
    exact = bool(words and words == heard)
    confirmed = exact and confirmation is not None and words == tokens(confirmation)
    blocks = SequenceMatcher(None, expected, actual, autojunk=False).get_matching_blocks()
    aligned = {i for start, _, size in blocks for i in range(start, start + size)}
    # An agreement estimate, not a calibrated probability. Extra sounds count too.
    overlap = len(aligned) / max(len(expected), len(actual), 1)
    score = None
    status = "retry"
    if heard and words:
        heard_phones = expected if exact else reference(heard, actual)
        heard_matches = SequenceMatcher(None, heard_phones, actual, autojunk=False)
        heard_overlap = sum(b.size for b in heard_matches.get_matching_blocks()) / max(
            len(heard_phones), len(actual), 1)
        if not expected or not actual:
            status = "word_only" if exact else "retry"
        elif confirmed and 0.4 <= overlap < 0.6:
            # Repeated word agreement can credit recall, not a precise sound score.
            status = "word_only"
        elif heard_overlap < 0.5 and overlap < 0.6:
            # Neither candidate explains enough of the audio to give a verdict.
            status = "retry"
        elif not exact and (overlap >= 0.85 or heard_phones == expected):
            # A homophone or conflicting recognizers cannot establish spelling.
            status = "retry"
        else:
            score = round(70 * overlap + (30 if exact else 0))
            if exact and (overlap >= 0.7 or (confirmed and overlap >= 0.6)):
                status = "correct"
            elif overlap >= 0.6 or exact:
                status = "close"
            else:
                status = "incorrect"
    return dict(transcript=transcript, matched=status in ("correct", "word_only"),
                status=status, score=score, phonesAvailable=bool(actual),
                sounds=[dict(ipa=p, detected=i in aligned) for i, p in enumerate(expected)])


def decode(data):
    samples = []
    length = 0
    with av.open(io.BytesIO(data), options={"protocol_whitelist": "file,pipe", "format_whitelist": "matroska,webm,wav,mov,mp4,m4a,3gp,3g2,mj2,ogg"}) as audio:
        resampler = av.AudioResampler(format="s16", layout="mono", rate=16000)
        for frame in audio.decode(audio=0):
            for chunk in resampler.resample(frame):
                length += chunk.samples
                if length > 16000 * 12:
                    raise ValueError()
                samples.append(chunk.to_ndarray().flatten())
    if length < 1600:
        raise ValueError()
    return np.concatenate(samples)


def reduce_noise(samples):
    # Estimate stationary background power from the quietest 20 ms frames.
    frames = samples[:len(samples) // 320 * 320].reshape(-1, 320)
    power = np.mean(frames ** 2, axis=1)
    floor = np.percentile(power, 15)
    peak = np.percentile(power, 95)
    if floor < peak * 0.005 or floor >= peak * 0.5:
        return samples
    window = np.hanning(320)
    noise = np.mean(abs(np.fft.rfft(frames[power <= floor] * window)) ** 2, axis=0)
    padded = np.pad(samples, 160)
    blocks = np.lib.stride_tricks.sliding_window_view(padded, 320)[::160]
    spectrum = np.fft.rfft(blocks * window)
    gain = np.maximum(0.12, 1 - noise / (abs(spectrum) ** 2 + 1e-8))
    clean = np.fft.irfft(spectrum * gain)
    result = np.zeros_like(padded)
    for i, block in enumerate(clean):
        result[i * 160:i * 160 + 320] += block
    return result[160:-160]


def recognize(model, samples, retry=False):
    padded = np.pad(samples / max(1000, np.max(np.abs(samples))), 4800 if retry else 12000)
    segments, _ = model.transcribe(padded, language="en", beam_size=3 if retry else 1,
                                   vad_filter=False, temperature=0)
    return " ".join(s.text.strip() for s in segments).strip()


def evaluate_recording(target, text, actual, listen_again, check_phones=None):
    result = compare(target, text, actual)
    if not actual or not text:
        return result
    words = tokens(target)
    exact = tokens(text) == words
    # A single changed phone can turn a short word into a different one.
    short = len(words) == 1 and 1 <= len(result["sounds"]) <= 4
    if not result["sounds"] or (result["status"] == "correct" and not short):
        return result
    if not exact and result["status"] == "incorrect":
        return result
    second = listen_again()
    if tokens(second) == words:
        primary = compare(target, second, actual, confirmation=text)
        # Never rescue a different word or override a reliable first pass.
        if exact and check_phones and primary["status"] in {"close", "retry", "word_only"}:
            alternative = check_phones()
            if alternative:
                candidate = compare(target, second, alternative, confirmation=text)
                if candidate["status"] == "correct" and candidate["score"] >= 80:
                    return candidate
        return primary
    if short and result["matched"] and len(tokens(second)) == 1:
        alt = reference(tokens(second))
        expected = [s["ipa"] for s in result["sounds"]]
        if len(alt) == len(expected) and sum(a != b for a, b in zip(alt, expected)) == 1:
            result.update(status="retry", matched=False, score=None)
    return result


def assess(model, target, upload):
    data = upload.read(2_000_001)
    if len(data) > 2_000_000:
        raise HTTPException(413)
    if not model or not _gate.acquire(timeout=3):
        raise HTTPException(503)
    try:
        try:
            pcm = decode(data)
        except (ValueError, IndexError, av.error.FFmpegError):
            raise HTTPException(422, "Invalid recording")
        samples = pcm.astype(np.float32)
        if np.max(np.abs(samples)) < 400:
            return compare(target, "", [])
        # Short isolated words often lose their initial consonant at a VAD boundary.
        samples = reduce_noise(samples)
        text = recognize(model, samples)
        if not text or not SPEAKING_ENABLE_ALLOSAURUS:
            return compare(target, text, [])
        with tempfile.TemporaryDirectory() as folder:
            path = str(Path(folder) / "speech.wav")
            with wave.open(path, "wb") as wav:
                wav.setparams((1, 2, 16000, 0, "NONE", "NONE"))
                wav.writeframes(np.clip(samples, -32768, 32767).astype(np.int16).tobytes())
            phones, _ = run_allosaurus_phone_recognition(path)
        actual = [p["phone"] for p in phones]
        return evaluate_recording(
            target, text, actual,
            lambda: recognize(model, samples, retry=True),
            lambda: second_opinion(samples),
        )
    finally:
        _gate.release()
