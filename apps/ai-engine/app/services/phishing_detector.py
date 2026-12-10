import re
from pathlib import Path
from typing import List
from urllib.parse import urlparse
import numpy as np
from PIL import Image
from pyzbar.pyzbar import decode as decode_qr
from tokenizers import Tokenizer
from app.config import settings
from app.core.model_manager import model_manager

URGENCY_PATTERNS = re.compile(
    r"(segera|blokir|hadiah|transfer|otp|pin|verifikasi akun|saldo|undian|klaim sekarang|darurat|batas waktu|24 jam|klik link|tautan berikut|apk)",
    re.IGNORECASE,
)

SUSPICIOUS_TLDS = {".xyz", ".top", ".buzz", ".click", ".loan", ".tk", ".ml", ".ga", ".cf", ".gq", ".icu", ".vip"}
SHORTENERS = {"bit.ly", "tinyurl.com", "t.co", "s.id", "cutt.ly", "rb.gy", "is.gd"}


def _load_phishing_embedder():
    model_dir = settings.MODELS_DIR / "phishing-embedder"
    session = model_manager.create_ort_session(model_dir / "model_quantized.onnx")
    tok_path = model_dir / "tokenizer.json"
    tokenizer = Tokenizer.from_file(str(tok_path)) if tok_path.exists() else None
    return {"session": session, "tokenizer": tokenizer}


model_manager.register("phishing_embedder", _load_phishing_embedder)


def scan_qr_codes(image_paths: List[Path]) -> List[str]:
    found_urls: List[str] = []
    for path in image_paths:
        try:
            with Image.open(path) as img:
                decoded_objects = decode_qr(img)
                for obj in decoded_objects:
                    payload = obj.data.decode("utf-8", errors="ignore").strip()
                    if payload.startswith(("http://", "https://")):
                        found_urls.append(payload)
        except Exception:
            continue
    return list(dict.fromkeys(found_urls))


def score_urls_risk(urls: List[str]) -> float:
    if not urls:
        return 0.0
    max_risk = 0.0
    for raw_url in urls:
        risk = 0.1
        parsed = urlparse(raw_url)
        host = (parsed.hostname or "").lower()
        if re.match(r"^\d{1,3}(\.\d{1,3}){3}$", host):
            risk += 0.75
        if any(host.endswith(tld) for tld in SUSPICIOUS_TLDS):
            risk += 0.5
        if host in SHORTENERS:
            risk += 0.35
        if raw_url.lower().endswith(".apk"):
            risk += 0.85
        if "@" in raw_url or host.count("-") >= 3:
            risk += 0.4
        max_risk = max(max_risk, min(risk, 1.0))
    return round(max_risk, 4)


async def detect_phishing_and_social_eng(text: str, urls: List[str]) -> float:
    url_score = score_urls_risk(urls)
    matches = URGENCY_PATTERNS.findall(text)
    lexical_score = min(len(matches) * 0.22, 0.92)

    bundle = await model_manager.get("phishing_embedder")
    session = bundle["session"]
    tokenizer = bundle["tokenizer"]
    semantic_score = 0.0

    if session is not None and tokenizer is not None and text.strip():
        lure_anchors = [
            "Segera verifikasi akun bank Anda atau rekening akan diblokir permanen hari ini.",
            "Selamat Anda memenangkan hadiah undian resmi segera transfer biaya administrasi.",
            "Unduh dan instal file aplikasi berikut untuk mengecek status pengiriman paket.",
        ]
        all_texts = [text[:1000]] + lure_anchors
        vectors = []
        valid_names = {inp.name for inp in session.get_inputs()}
        for item in all_texts:
            enc = tokenizer.encode(item)
            ids = enc.ids[:256]
            mask = [1] * len(ids)
            feed = {
                "input_ids": np.array([ids], dtype=np.int64),
                "attention_mask": np.array([mask], dtype=np.int64),
            }
            if "token_type_ids" in valid_names:
                feed["token_type_ids"] = np.zeros_like(feed["input_ids"])
            out = session.run(None, feed)[0]
            pooled = out.mean(axis=1)[0]
            norm = np.linalg.norm(pooled) + 1e-9
            vectors.append(pooled / norm)

        query_vec = vectors[0]
        sims = [float(np.dot(query_vec, anchor_vec)) for anchor_vec in vectors[1:]]
        best_sim = max(sims)
        semantic_score = max(0.0, min((best_sim - 0.55) * 2.2, 1.0))

    combined = max(url_score, 0.55 * lexical_score + 0.45 * semantic_score)
    return round(min(combined, 1.0), 4)
