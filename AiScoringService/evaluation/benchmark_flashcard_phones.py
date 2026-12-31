"""Compare phone recognizers offline, with identical frozen Whisper transcripts.

Run with AiScoringService on PYTHONPATH, one fresh process per recognizer.
Input CSV columns: Voice, Spoken, Target, Group, Whisper 1, Whisper 2.
Each clip is named <Voice>_<Spoken>.wav. Pass --model for a local snapshot of
vitouphy/wav2vec2-xls-r-300m-phoneme (bf9913bf096d133cf4eca64ed75981ebf0545c9d).
Evaluation extras only: psutil, transformers 4.57.6 and safetensors.
"""
import argparse
import csv
import statistics
import tempfile
import time
import wave
from collections import Counter
from pathlib import Path

import numpy as np
import psutil
import torch

from speaking import flashcard
from speaking.pronunciation import get_allosaurus_recognizer
from speaking.flashcard_wav2vec import load_recognizer


def allosaurus(samples):
    with tempfile.TemporaryDirectory() as folder:
        path = str(Path(folder) / "recording.wav")
        with wave.open(path, "wb") as wav:
            wav.setparams((1, 2, 16000, 0, "NONE", "NONE"))
            wav.writeframes(np.clip(samples, -32768, 32767).astype(np.int16).tobytes())
        phones, error = flashcard.run_allosaurus_phone_recognition(path)
        if error:
            raise RuntimeError(error)
        return [p["phone"] for p in phones]


def simulate_second_opinion(folder, rows):
    """Replay saved results without charging inference time to either baseline."""
    def read(name):
        with (folder / name).open(encoding="utf-8-sig", newline="") as fp:
            return list(csv.DictReader(fp))

    totals = Counter()
    with (folder / "hybrid.csv").open("w", encoding="utf-8-sig", newline="") as fp:
        writer = csv.writer(fp)
        writer.writerow(["Group", "Voice", "Spoken", "Target", "Allosaurus", "Wav2Vec", "Hybrid"])
        for a, b, row in zip(read("allosaurus.csv"), read("wav2vec.csv"), rows, strict=True):
            key = [row[k] for k in ("Group", "Voice", "Spoken", "Target")]
            if any([result[k.lower()] for k in ("Group", "Voice", "Spoken", "Target")] != key
                   for result in (a, b)):
                raise ValueError("Different clips or row order in recognizer reports")
            result = flashcard.evaluate_recording(
                row["Target"], row["Whisper 1"], a["phones"].split(),
                lambda: row["Whisper 2"], lambda: b["phones"].split(),
            )
            accepted = result["matched"]
            totals[row["Group"], accepted] += 1
            writer.writerow([*key, a["accepted"], b["accepted"], accepted])
    print(totals)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    parser.add_argument("--model", type=Path)
    parser.add_argument("--replay", action="store_true", help="Combine both existing CSV reports")
    args = parser.parse_args()
    torch.set_num_threads(2)
    with (args.folder / "scorecard.csv").open(encoding="utf-8-sig", newline="") as fp:
        rows = list(csv.DictReader(fp))
    if args.replay:
        return simulate_second_opinion(args.folder, rows)
    clips = {p.stem: p for p in args.folder.glob("*.wav")}
    flashcard.lexicon()
    process = psutil.Process()
    initial = process.memory_info().rss
    start = time.perf_counter()
    if args.model:
        recognize = load_recognizer(args.model, flashcard.IPA)
        name = "wav2vec"
    else:
        get_allosaurus_recognizer()
        recognize = allosaurus
        name = "allosaurus"
    print(name, "load seconds", round(time.perf_counter() - start, 2), flush=True)
    results = {}
    totals = Counter()
    elapsed = []
    peak = initial
    with (args.folder / (name + ".csv")).open("w", encoding="utf-8-sig", newline="") as fp:
        writer = csv.writer(fp)
        writer.writerow(["group", "voice", "spoken", "target", "phones", "status", "accepted", "score"])
        for row in rows:
            group, voice, spoken, target = (row[k] for k in ("Group", "Voice", "Spoken", "Target"))
            key = voice + "_" + spoken
            if key not in results:
                pcm = flashcard.decode(clips[key].read_bytes()).astype(np.float32)
                samples = flashcard.reduce_noise(pcm)
                start = time.perf_counter()
                results[key] = recognize(samples)
                elapsed.append(time.perf_counter() - start)
                peak = max(peak, process.memory_info().rss)
                if len(results) % 20 == 0:
                    print(len(results), "clips", flush=True)
            actual = results[key]
            d = flashcard.evaluate_recording(target, row["Whisper 1"], actual, lambda: row["Whisper 2"])
            writer.writerow([group, voice, spoken, target, " ".join(actual), d["status"], d["matched"], d["score"]])
            totals[group, d["matched"]] += 1
    print(totals)
    print("median ms", round(statistics.median(elapsed) * 1000),
          "p95 ms", round(np.percentile(elapsed, 95) * 1000),
          "max sampled RSS increase MiB", round((peak - initial) / 2**20))


if __name__ == "__main__":
    main()
