import io
import re
import tempfile
import threading
import wave
from difflib import SequenceMatcher
from functools import lru_cache
from pathlib import Path

import av
import cmudict
import numpy as np
from fastapi import HTTPException
from speaking.pronunciation import run_allosaurus_phone_recognition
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


def compare(target, transcript, phones):
    words = tokens(target)
    matched = bool(words and words == tokens(transcript))
    expected = []
    for word in words:
        variants = lexicon().get(word)
        if not variants:
            expected = []
            break
        expected.extend("ə" if p == "AH0" else IPA[p.rstrip("012")] for p in variants[0])
    actual = [p.rstrip("ʰː") for p in phones]
    aligned = set()
    for start, _, size in SequenceMatcher(None, expected, actual, autojunk=False).get_matching_blocks():
        aligned.update(range(start, start + size))
    return dict(transcript=transcript, matched=matched, phonesAvailable=bool(actual),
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
        padded = np.pad(samples / max(1000, np.max(np.abs(samples))), 12000)
        segments, _ = model.transcribe(padded, language="en", beam_size=1,
                                       vad_filter=False, temperature=0)
        text = " ".join(s.text.strip() for s in segments).strip()
        if not text or not SPEAKING_ENABLE_ALLOSAURUS:
            return compare(target, text, [])
        with tempfile.TemporaryDirectory() as folder:
            path = str(Path(folder) / "speech.wav")
            with wave.open(path, "wb") as wav:
                wav.setparams((1, 2, 16000, 0, "NONE", "NONE"))
                wav.writeframes(pcm.tobytes())
            phones, _ = run_allosaurus_phone_recognition(path)
        return compare(target, text, [p["phone"] for p in phones])
    finally:
        _gate.release()
