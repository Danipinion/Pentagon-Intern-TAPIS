import gc
import sys
import json
import base64
import asyncio
import shutil
import tempfile
from pathlib import Path
import numpy as np

from app.core.model_manager import model_manager
from app.services.ingestion import parse_pdf_bytes, compute_image_phash, decompose_video
from app.services.ai_detector import detect_ai_text, detect_ai_images
from app.services.phishing_detector import scan_qr_codes, detect_phishing_and_social_eng
from app.services.media_to_text import extract_ocr_text, transcribe_audio
from app.services.fact_verifier import _softmax, NLI_CONFIDENCE_THRESHOLD


def _release_models(*names: str) -> None:
    released = False
    for name in names:
        if name in model_manager._sessions:
            del model_manager._sessions[name]
            model_manager._last_used.pop(name, None)
            released = True
    if released:
        gc.collect()


async def _embed_texts_batch(texts: list[str], prefix: str = "passage: ") -> list[list[float]]:
    if not texts:
        return []
    bundle = await model_manager.get("phishing_embedder")
    session = bundle["session"]
    tokenizer = bundle["tokenizer"]
    if session is None or tokenizer is None:
        return []

    encoded = [
        tokenizer.encode(f"{prefix}{(t or '')[:600]}").ids[:256]
        for t in texts
    ]
    max_len = max((len(ids) for ids in encoded), default=0)
    if max_len == 0:
        return []

    pad_id = tokenizer.token_to_id("<pad>")
    if pad_id is None:
        pad_id = 0

    batch_ids = np.full((len(encoded), max_len), pad_id, dtype=np.int64)
    batch_mask = np.zeros((len(encoded), max_len), dtype=np.int64)
    for row, ids in enumerate(encoded):
        if ids:
            batch_ids[row, : len(ids)] = ids
            batch_mask[row, : len(ids)] = 1

    valid_names = {inp.name for inp in session.get_inputs()}
    feed = {
        "input_ids": batch_ids,
        "attention_mask": batch_mask,
    }
    if "token_type_ids" in valid_names:
        feed["token_type_ids"] = np.zeros_like(batch_ids)

    out = session.run(None, feed)[0]
    mask_expanded = batch_mask[:, :, None].astype(np.float32)
    summed = (out * mask_expanded).sum(axis=1)
    counts = np.clip(mask_expanded.sum(axis=1), a_min=1e-9, a_max=None)
    pooled = summed / counts
    norms = np.linalg.norm(pooled, axis=1, keepdims=True) + 1e-9
    normalized = pooled / norms
    return [[round(float(v), 5) for v in row] for row in normalized]


async def _score_nli_batch(pairs: list[dict]) -> list[dict]:
    if not pairs:
        return []
    bundle = await model_manager.get("nli_verifier")
    session = bundle["session"]
    tokenizer = bundle["tokenizer"]
    contra_idx = bundle.get("contra_idx", 0)
    entail_idx = bundle.get("entail_idx", 1)
    neutral_idx = bundle.get("neutral_idx", 2)
    if session is None or tokenizer is None:
        return [{"stance": "Neutral", "score": 0.5} for _ in pairs]

    encoded = [
        tokenizer.encode(
            (p.get("premise") or "")[:800],
            (p.get("hypothesis") or "")[:300],
        ).ids[:512]
        for p in pairs
    ]
    max_len = max((len(ids) for ids in encoded), default=0)
    if max_len == 0:
        return [{"stance": "Neutral", "score": 0.5} for _ in pairs]

    pad_id = tokenizer.token_to_id("<pad>")
    if pad_id is None:
        pad_id = 0

    batch_ids = np.full((len(encoded), max_len), pad_id, dtype=np.int64)
    batch_mask = np.zeros((len(encoded), max_len), dtype=np.int64)
    for row, ids in enumerate(encoded):
        if ids:
            batch_ids[row, : len(ids)] = ids
            batch_mask[row, : len(ids)] = 1

    valid_names = {inp.name for inp in session.get_inputs()}
    feed = {
        "input_ids": batch_ids,
        "attention_mask": batch_mask,
    }
    if "token_type_ids" in valid_names:
        feed["token_type_ids"] = np.zeros_like(batch_ids)

    logits = session.run(None, feed)[0]
    probs_batch = _softmax(logits)

    results = []
    for probs in probs_batch:
        contra_p = float(probs[contra_idx])
        entail_p = float(probs[entail_idx])
        neutral_p = float(probs[neutral_idx])
        if contra_p >= NLI_CONFIDENCE_THRESHOLD and contra_p > entail_p:
            results.append({"stance": "Contradiction", "score": round(contra_p, 4)})
        elif entail_p >= NLI_CONFIDENCE_THRESHOLD and entail_p > contra_p:
            results.append({"stance": "Entailment", "score": round(entail_p, 4)})
        else:
            results.append(
                {
                    "stance": "Neutral",
                    "score": round(max(neutral_p, contra_p, entail_p), 4),
                }
            )
    return results


async def handle_request(req: dict) -> dict:
    cmd = req.get("cmd")
    if cmd == "ping":
        return {"ok": True}

    if cmd == "warmup":
        await asyncio.gather(
            model_manager.get("phishing_embedder"),
            model_manager.get("text_ai_detector"),
        )
        return {"ok": True}

    if cmd == "embed":
        texts = req.get("texts", [])
        is_query = bool(req.get("is_query", False))
        prefix = "query: " if is_query else "passage: "
        vectors = await _embed_texts_batch(texts, prefix=prefix)
        return {"ok": True, "vectors": vectors}

    if cmd == "nli":
        pairs = req.get("pairs", [])
        results = await _score_nli_batch(pairs)
        return {"ok": True, "results": results}

    if cmd == "extract_media":
        temp_paths = []
        temp_dirs = []
        try:
            pdf_b64 = req.get("pdf_b64", "")
            img_b64 = req.get("image_b64", "")
            img_ext = req.get("image_ext", ".jpg") or ".jpg"
            vid_b64 = req.get("video_b64", "")
            vid_ext = req.get("video_ext", ".mp4") or ".mp4"

            pdf_text = ""
            pdf_urls = []
            image_frames = []
            audio_path = None
            phash = ""

            if pdf_b64:
                pdf_data = parse_pdf_bytes(base64.b64decode(pdf_b64))
                pdf_text = pdf_data.get("raw_text", "")
                pdf_urls = pdf_data.get("urls", [])

            if img_b64:
                tmp_img = Path(tempfile.mktemp(suffix=img_ext, prefix="tapis_go_img_"))
                tmp_img.write_bytes(base64.b64decode(img_b64))
                temp_paths.append(tmp_img)
                image_frames.append(tmp_img)
                phash = compute_image_phash(tmp_img)

            if vid_b64:
                vid_bundle = decompose_video(base64.b64decode(vid_b64), suffix=vid_ext)
                temp_dirs.append(vid_bundle["temp_dir"])
                image_frames.extend(vid_bundle["keyframes"])
                audio_path = vid_bundle["audio_path"]

            qr_urls = scan_qr_codes(image_frames)
            ocr_text, transcript_text = await asyncio.gather(
                extract_ocr_text(image_frames),
                transcribe_audio(audio_path),
            )
            img_ai_prob = await detect_ai_images(image_frames)

            return {
                "ok": True,
                "pdf_text": pdf_text,
                "pdf_urls": pdf_urls,
                "qr_urls": qr_urls,
                "ocr_text": ocr_text,
                "transcript_text": transcript_text,
                "img_ai_prob": img_ai_prob,
                "phash": phash,
            }
        finally:
            _release_models("image_ai_detector", "rapid_ocr", "faster_whisper")
            for p in temp_paths:
                p.unlink(missing_ok=True)
            for d in temp_dirs:
                shutil.rmtree(d, ignore_errors=True)

    if cmd == "detect_text":
        text = req.get("text", "")
        urls = req.get("urls", [])
        text_ai_prob, phishing_prob = await asyncio.gather(
            detect_ai_text(text),
            detect_phishing_and_social_eng(text, urls),
        )
        return {
            "ok": True,
            "text_ai_prob": text_ai_prob,
            "phishing_prob": phishing_prob,
        }

    return {"ok": False, "error": f"Unknown command: {cmd}"}


async def main_loop():
    while True:
        line = await asyncio.to_thread(sys.stdin.buffer.readline)
        if not line:
            break
        raw = line.decode("utf-8", errors="ignore").strip()
        if not raw:
            continue
        req_id = None
        try:
            req = json.loads(raw)
            req_id = req.get("id")
            resp = await handle_request(req)
            resp["id"] = req_id
        except Exception as exc:
            resp = {"id": req_id, "ok": False, "error": str(exc)}

        sys.stdout.buffer.write((json.dumps(resp, ensure_ascii=False) + "\n").encode("utf-8"))
        sys.stdout.buffer.flush()


if __name__ == "__main__":
    asyncio.run(main_loop())
