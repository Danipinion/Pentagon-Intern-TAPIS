import json
import shutil
import tempfile
import uuid
import asyncio
from pathlib import Path
from typing import Optional, List
from fastapi import APIRouter, UploadFile, File, Form
from fastapi.responses import StreamingResponse
from app.core.cache import cache
from app.schemas import AnalysisResponse
from app.services.ingestion import (
    extract_urls_from_text,
    parse_pdf_bytes,
    compute_image_phash,
    decompose_video,
)
from app.services.ai_detector import detect_ai_text, detect_ai_images
from app.services.phishing_detector import scan_qr_codes, detect_phishing_and_social_eng
from app.services.media_to_text import extract_ocr_text, transcribe_audio
from app.services.claim_extractor import extract_checkworthy_claims
from app.services.fact_verifier import verify_claims_online
from app.services.fusion import fuse_verdict

router = APIRouter(prefix="/api/v1", tags=["Analysis"])


def _sse_event(stage: str, message: str, data: Optional[dict] = None) -> str:
    payload = {"stage": stage, "message": message}
    if data is not None:
        payload["data"] = data
    return f"event: {stage}\ndata: {json.dumps(payload, ensure_ascii=False)}\n\n"


async def _run_pipeline(
    text: str,
    urls_raw: str,
    pdf_bytes: Optional[bytes],
    image_bytes: Optional[bytes],
    image_suffix: str,
    video_bytes: Optional[bytes],
    video_suffix: str,
    progress_queue: Optional[asyncio.Queue] = None,
) -> AnalysisResponse:
    async def notify(stage: str, msg: str):
        if progress_queue is not None:
            await progress_queue.put((stage, msg))

    request_id = str(uuid.uuid4())
    temp_paths: List[Path] = []
    temp_dirs: List[Path] = []

    try:
        await notify("ingestion", "Mengekstrak teks mentah, URL, dan komponen media...")
        combined_texts: List[str] = []
        collected_urls: List[str] = []
        image_frames: List[Path] = []
        audio_path: Optional[Path] = None
        cache_keys: List[str] = []

        if text.strip():
            combined_texts.append(text.strip())
            collected_urls.extend(extract_urls_from_text(text))
            cache_keys.append(cache.compute_text_hash(text))

        if urls_raw.strip():
            collected_urls.extend(extract_urls_from_text(urls_raw))

        if pdf_bytes:
            pdf_data = parse_pdf_bytes(pdf_bytes)
            if pdf_data["raw_text"]:
                combined_texts.append(pdf_data["raw_text"])
                cache_keys.append(cache.compute_text_hash(pdf_data["raw_text"]))
            collected_urls.extend(pdf_data["urls"])

        if image_bytes:
            tmp_img = Path(tempfile.mktemp(suffix=image_suffix or ".jpg", prefix="saring_img_"))
            tmp_img.write_bytes(image_bytes)
            temp_paths.append(tmp_img)
            image_frames.append(tmp_img)
            cache_keys.append(f"phash:{compute_image_phash(tmp_img)}")

        if video_bytes:
            vid_bundle = decompose_video(video_bytes, suffix=video_suffix or ".mp4")
            temp_dirs.append(vid_bundle["temp_dir"])
            image_frames.extend(vid_bundle["keyframes"])
            audio_path = vid_bundle["audio_path"]

        composite_cache_key = ":".join(cache_keys) if cache_keys else None
        if composite_cache_key:
            cached_hit = await cache.get(composite_cache_key)
            if cached_hit:
                cached_hit["cached"] = True
                cached_hit["request_id"] = request_id
                return AnalysisResponse(**cached_hit)

        await notify("media_bridge", "Membaca teks gambar (OCR), QR Code, dan transkrip suara...")
        qr_urls = scan_qr_codes(image_frames)
        collected_urls.extend(qr_urls)
        collected_urls = list(dict.fromkeys(collected_urls))

        ocr_text, transcript_text = await asyncio.gather(
            extract_ocr_text(image_frames),
            transcribe_audio(audio_path),
        )
        if ocr_text:
            combined_texts.append(ocr_text)
        if transcript_text:
            combined_texts.append(transcript_text)

        full_raw_text = "\n".join(combined_texts).strip()

        await notify("parallel_detection", "Menjalankan deteksi AI, phishing, dan struktur bahasa...")
        text_ai_task = detect_ai_text(full_raw_text)
        img_ai_task = detect_ai_images(image_frames)
        phish_task = detect_phishing_and_social_eng(full_raw_text, collected_urls)

        text_ai_prob, img_ai_prob, phishing_prob = await asyncio.gather(
            text_ai_task, img_ai_task, phish_task
        )
        ai_prob = round(max(text_ai_prob, img_ai_prob), 4)
        claims, linguistic_anomaly = extract_checkworthy_claims(full_raw_text)

        if phishing_prob >= 0.85:
            fact_status = "Skipped"
            key_finding = "Terdeteksi indikator kuat phishing atau tautan berbahaya sehingga pencarian fakta dilewati."
            sources = []
        else:
            await notify("fact_check", "Mencari sumber berita kredibel dan menguji bukti klaim...")
            fact_status, key_finding, sources = await verify_claims_online(claims)

        verdict, pos_score, neg_score, signals, summary_card = fuse_verdict(
            ai_prob=ai_prob,
            phishing_prob=phishing_prob,
            linguistic_anomaly=linguistic_anomaly,
            fact_status=fact_status,
            key_finding=key_finding,
            checked_claims=claims,
            sources=sources,
        )

        response = AnalysisResponse(
            request_id=request_id,
            cached=False,
            verdict=verdict,
            positive_score=pos_score,
            negative_score=neg_score,
            signals=signals,
            summary_card=summary_card,
            extracted_urls=collected_urls,
            qr_urls=qr_urls,
        )

        if composite_cache_key:
            await cache.set(composite_cache_key, response.model_dump())

        return response
    finally:
        for p in temp_paths:
            p.unlink(missing_ok=True)
        for d in temp_dirs:
            shutil.rmtree(d, ignore_errors=True)


@router.post("/analyze", response_model=AnalysisResponse)
async def analyze_content(
    text: str = Form(default=""),
    urls: str = Form(default=""),
    pdf_file: Optional[UploadFile] = File(default=None),
    image_file: Optional[UploadFile] = File(default=None),
    video_file: Optional[UploadFile] = File(default=None),
):
    pdf_bytes = await pdf_file.read() if pdf_file else None
    image_bytes = await image_file.read() if image_file else None
    video_bytes = await video_file.read() if video_file else None

    return await _run_pipeline(
        text=text,
        urls_raw=urls,
        pdf_bytes=pdf_bytes,
        image_bytes=image_bytes,
        image_suffix=Path(image_file.filename).suffix if image_file and image_file.filename else ".jpg",
        video_bytes=video_bytes,
        video_suffix=Path(video_file.filename).suffix if video_file and video_file.filename else ".mp4",
    )


@router.post("/analyze/stream")
async def analyze_content_stream(
    text: str = Form(default=""),
    urls: str = Form(default=""),
    pdf_file: Optional[UploadFile] = File(default=None),
    image_file: Optional[UploadFile] = File(default=None),
    video_file: Optional[UploadFile] = File(default=None),
):
    pdf_bytes = await pdf_file.read() if pdf_file else None
    image_bytes = await image_file.read() if image_file else None
    video_bytes = await video_file.read() if video_file else None
    img_ext = Path(image_file.filename).suffix if image_file and image_file.filename else ".jpg"
    vid_ext = Path(video_file.filename).suffix if video_file and video_file.filename else ".mp4"

    queue: asyncio.Queue = asyncio.Queue()

    async def event_generator():
        task = asyncio.create_task(
            _run_pipeline(
                text=text,
                urls_raw=urls,
                pdf_bytes=pdf_bytes,
                image_bytes=image_bytes,
                image_suffix=img_ext,
                video_bytes=video_bytes,
                video_suffix=vid_ext,
                progress_queue=queue,
            )
        )

        while not task.done():
            try:
                stage, msg = await asyncio.wait_for(queue.get(), timeout=0.3)
                yield _sse_event(stage, msg)
            except asyncio.TimeoutError:
                continue

        while not queue.empty():
            stage, msg = queue.get_nowait()
            yield _sse_event(stage, msg)

        try:
            result = await task
            yield _sse_event("complete", "Analisis selesai", result.model_dump())
        except Exception as exc:
            yield _sse_event("error", str(exc))

    return StreamingResponse(event_generator(), media_type="text/event-stream")
