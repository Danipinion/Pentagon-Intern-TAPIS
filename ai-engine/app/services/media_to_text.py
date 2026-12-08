from pathlib import Path
from typing import List, Optional
from rapidocr_onnxruntime import RapidOCR
from faster_whisper import WhisperModel
from app.core.model_manager import model_manager


def _load_ocr():
    return RapidOCR()


def _load_whisper():
    return WhisperModel("base", device="cpu", compute_type="int8")


model_manager.register("rapid_ocr", _load_ocr)
model_manager.register("faster_whisper", _load_whisper)


async def extract_ocr_text(image_paths: List[Path]) -> str:
    if not image_paths:
        return ""

    ocr = await model_manager.get("rapid_ocr")
    lines: List[str] = []

    for path in image_paths:
        result, _ = ocr(str(path))
        if result:
            for item in result:
                text_piece = item[1].strip()
                if text_piece:
                    lines.append(text_piece)

    return "\n".join(dict.fromkeys(lines))


async def transcribe_audio(audio_path: Optional[Path]) -> str:
    if audio_path is None or not audio_path.exists():
        return ""

    whisper = await model_manager.get("faster_whisper")
    segments, _ = whisper.transcribe(str(audio_path), beam_size=1, vad_filter=True)
    transcript_parts = [seg.text.strip() for seg in segments if seg.text.strip()]
    return " ".join(transcript_parts)
