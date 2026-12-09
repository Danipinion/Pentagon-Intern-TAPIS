import sys
import json
import base64
import asyncio
import shutil
import tempfile
from pathlib import Path

from app.services.ingestion import parse_pdf_bytes, compute_image_phash, decompose_video
from app.services.ai_detector import detect_ai_text, detect_ai_images
from app.services.phishing_detector import scan_qr_codes, detect_phishing_and_social_eng
from app.services.media_to_text import extract_ocr_text, transcribe_audio
from app.services.fact_verifier import _score_nli_pair


async def handle_request(req: dict) -> dict:
    cmd = req.get("cmd")
    if cmd == "ping":
        return {"ok": True}

    if cmd == "nli":
        pairs = req.get("pairs", [])
        results = []
        for pair in pairs:
            stance, score = await _score_nli_pair(
                pair.get("premise", ""), pair.get("hypothesis", "")
            )
            results.append({"stance": stance, "score": score})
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
