"""Optional second opinion. The flashcard assessment semaphore serializes calls."""
import json
import logging
import time
from threading import Lock, Thread
from pathlib import Path

from settings import FLASHCARD_ENABLE_WAV2VEC, FLASHCARD_WAV2VEC_DIR

log = logging.getLogger("uvicorn.error")
_retry_at = 0.0
_loading = Lock()
_ready = None


def available_memory():
    import psutil

    available = psutil.virtual_memory().available
    # On Spaces the host may have more RAM than the container is allowed.
    for base, limit, usage in (
        ("/sys/fs/cgroup", "memory.max", "memory.current"),
        ("/sys/fs/cgroup/memory", "memory.limit_in_bytes", "memory.usage_in_bytes"),
    ):
        try:
            remaining = int((Path(base) / limit).read_text()) - int((Path(base) / usage).read_text())
            available = min(available, remaining)
        except (OSError, ValueError):
            continue
    return available


def load_recognizer(directory, ipa):
    import torch
    from transformers import Wav2Vec2ForCTC

    model = Wav2Vec2ForCTC.from_pretrained(
        directory, local_files_only=True, use_safetensors=True
    ).eval()
    vocab = json.loads((directory / "vocab.json").read_text(encoding="utf-8"))
    phones = {index: label.upper() for label, index in vocab.items()}

    @torch.inference_mode()
    def recognize(samples):
        x = torch.from_numpy(samples)
        x = (x - x.mean()) / torch.sqrt(x.var(unbiased=False) + 1e-7)
        ids = model(x.unsqueeze(0)).logits[0].argmax(-1).unique_consecutive()
        labels = (phones.get(i) for i in ids.tolist() if i != model.config.pad_token_id)
        return [ipa[label] for label in labels if label in ipa]

    return recognize


def _recognizer():
    from speaking.flashcard import IPA
    return load_recognizer(Path(FLASHCARD_WAV2VEC_DIR), IPA)


def _warm_up():
    global _ready, _retry_at
    try:
        import numpy as np
        import psutil

        started = time.monotonic()
        if available_memory() < 2048 * 2**20:
            _retry_at = time.monotonic() + 30
            log.warning("Skipping flashcard warmup: insufficient free memory")
            return
        recognize = _recognizer()
        # Run the first forward pass before publishing the callable to requests.
        recognize(np.zeros(16000, dtype=np.float32))
        _ready = recognize
        log.info("Flashcard Wav2Vec2 ready in %.2fs, process RSS %d MiB",
                 time.monotonic() - started, psutil.Process().memory_info().rss // 2**20)
    except Exception as exc:
        _retry_at = time.monotonic() + 60
        log.warning("Flashcard warmup unavailable (%s)", type(exc).__name__)
    finally:
        _loading.release()


def start_warmup():
    global _retry_at
    if not FLASHCARD_ENABLE_WAV2VEC or not _loading.acquire(blocking=False):
        return
    if _ready is not None or time.monotonic() < _retry_at:
        _loading.release()
        return
    try:
        Thread(target=_warm_up, name="flashcard-wav2vec", daemon=True).start()
    except RuntimeError:
        _retry_at = time.monotonic() + 60
        _loading.release()
        log.warning("Could not start flashcard warmup")


def second_opinion(samples):
    global _retry_at
    if not FLASHCARD_ENABLE_WAV2VEC or time.monotonic() < _retry_at:
        return []
    if _ready is None:
        start_warmup()
        return []
    try:
        if available_memory() < 512 * 2**20:
            _retry_at = time.monotonic() + 30
            log.warning("Skipping flashcard second opinion: insufficient free memory")
            return []
        return _ready(samples)
    except Exception as exc:
        _retry_at = time.monotonic() + 60
        log.warning("Flashcard second opinion unavailable (%s)", type(exc).__name__)
        return []
