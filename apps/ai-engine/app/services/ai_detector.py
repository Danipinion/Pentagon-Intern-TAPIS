import numpy as np
from pathlib import Path
from typing import List
from PIL import Image
from tokenizers import Tokenizer
from app.config import settings
from app.core.model_manager import model_manager


def _load_text_ai_detector():
    model_dir = settings.MODELS_DIR / "text-ai-detector"
    session = model_manager.create_ort_session(model_dir / "model_quantized.onnx")
    tok_path = model_dir / "tokenizer.json"
    tokenizer = Tokenizer.from_file(str(tok_path)) if tok_path.exists() else None
    return {"session": session, "tokenizer": tokenizer}


def _load_image_ai_detector():
    model_dir = settings.MODELS_DIR / "image-ai-detector"
    return model_manager.create_ort_session(model_dir / "model_quantized.onnx")


model_manager.register("text_ai_detector", _load_text_ai_detector)
model_manager.register("image_ai_detector", _load_image_ai_detector)


def _softmax(logits: np.ndarray) -> np.ndarray:
    e = np.exp(logits - np.max(logits, axis=-1, keepdims=True))
    return e / np.sum(e, axis=-1, keepdims=True)


def _extract_ai_score(logits: np.ndarray, word_count: int = 40) -> float:
    if logits.ndim == 3:
        token_vecs = logits[0]
        if token_vecs.shape[0] < 2:
            return 0.2
        norms = np.linalg.norm(token_vecs, axis=-1, keepdims=True) + 1e-9
        normed = token_vecs / norms
        adj_sim = np.sum(normed[:-1] * normed[1:], axis=-1)
        uniformity = float(np.mean(adj_sim))
        return float(np.clip((uniformity - 0.88) * 3.5, 0.05, 0.95))

    flat = logits.reshape(-1)
    if flat.size >= 2:
        temperature = 1.85
        scaled = flat[:2] / temperature
        if word_count < 35:
            short_penalty = min((35 - word_count) * 0.055, 1.25)
            scaled = np.array([scaled[0] + short_penalty, scaled[1]], dtype=np.float32)
        p = _softmax(scaled)
        return float(p[1])
    return float(1.0 / (1.0 + np.exp(-flat[0])))


async def detect_ai_text(text: str) -> float:
    if not text.strip():
        return 0.0

    bundle = await model_manager.get("text_ai_detector")
    session = bundle["session"]
    tokenizer = bundle["tokenizer"]

    if session is None or tokenizer is None:
        return 0.15

    words = text.split()
    chunks = [" ".join(words[i : i + 250]) for i in range(0, len(words), 200)] or [text]
    probs: List[float] = []
    valid_names = {inp.name for inp in session.get_inputs()}

    for chunk in chunks[:8]:
        chunk_words = len(chunk.split())
        enc = tokenizer.encode(chunk)
        ids = enc.ids[:512]
        mask = [1] * len(ids)
        input_ids = np.array([ids], dtype=np.int64)
        inputs = {
            "input_ids": input_ids,
            "attention_mask": np.array([mask], dtype=np.int64),
        }
        if "token_type_ids" in valid_names:
            inputs["token_type_ids"] = np.zeros_like(input_ids)
        logits = session.run(None, inputs)[0]
        probs.append(_extract_ai_score(logits, word_count=chunk_words))

    return round(float(np.mean(probs)), 4)


async def detect_ai_images(image_paths: List[Path]) -> float:
    if not image_paths:
        return 0.0

    session = await model_manager.get("image_ai_detector")
    if session is None:
        return 0.15

    input_name = session.get_inputs()[0].name
    scores: List[float] = []

    for path in image_paths:
        with Image.open(path) as img:
            rgb = img.convert("RGB").resize((224, 224))
            arr = np.asarray(rgb, dtype=np.float32) / 255.0
            mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
            std = np.array([0.229, 0.224, 0.225], dtype=np.float32)
            arr = (arr - mean) / std
            tensor = np.transpose(arr, (2, 0, 1))[None, ...]
            logits = session.run(None, {input_name: tensor})[0]
            scores.append(_extract_ai_score(logits))

    return round(float(np.max(scores)), 4)
