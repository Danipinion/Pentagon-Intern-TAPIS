import re
import subprocess
import tempfile
from pathlib import Path
from typing import Dict, Any, List
import fitz
from PIL import Image
import imagehash
from app.config import settings

URL_REGEX = re.compile(r"https?://[^\s<>\"')]+", re.IGNORECASE)


def extract_urls_from_text(text: str) -> List[str]:
    return list(dict.fromkeys(URL_REGEX.findall(text)))


def parse_pdf_bytes(data: bytes) -> Dict[str, Any]:
    doc = fitz.open(stream=data, filetype="pdf")
    pages_text: List[str] = []
    hidden_uris: List[str] = []

    for page_idx in range(min(len(doc), settings.MAX_PDF_PAGES)):
        page = doc[page_idx]
        pages_text.append(page.get_text("text"))
        for link in page.get_links():
            uri = link.get("uri")
            if uri:
                hidden_uris.append(uri)

    raw_text = "\n".join(pages_text).strip()
    inline_urls = extract_urls_from_text(raw_text)
    all_urls = list(dict.fromkeys(hidden_uris + inline_urls))

    return {
        "raw_text": raw_text,
        "metadata": doc.metadata or {},
        "urls": all_urls,
        "hidden_uris": list(dict.fromkeys(hidden_uris)),
    }


def compute_image_phash(image_path: Path) -> str:
    with Image.open(image_path) as img:
        return str(imagehash.phash(img))


def decompose_video(video_bytes: bytes, suffix: str = ".mp4") -> Dict[str, Any]:
    temp_dir = Path(tempfile.mkdtemp(prefix="saring_vid_"))
    video_path = temp_dir / f"input{suffix}"
    video_path.write_bytes(video_bytes)

    audio_path = temp_dir / "audio.wav"
    frames_pattern = str(temp_dir / "frame_%03d.jpg")

    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-i",
            str(video_path),
            "-vn",
            "-acodec",
            "pcm_s16le",
            "-ar",
            "16000",
            "-ac",
            "1",
            str(audio_path),
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        check=False,
    )

    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-i",
            str(video_path),
            "-vf",
            "select='gt(scene,0.35)+eq(n,0)',scale=640:-1",
            "-vsync",
            "vfr",
            "-frames:v",
            str(settings.MAX_VIDEO_KEYFRAMES),
            frames_pattern,
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        check=False,
    )

    keyframes = sorted(temp_dir.glob("frame_*.jpg"))
    if not keyframes:
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-i",
                str(video_path),
                "-vf",
                "fps=0.5,scale=640:-1",
                "-frames:v",
                str(settings.MAX_VIDEO_KEYFRAMES),
                frames_pattern,
            ],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            check=False,
        )
        keyframes = sorted(temp_dir.glob("frame_*.jpg"))

    return {
        "temp_dir": temp_dir,
        "audio_path": audio_path if audio_path.exists() else None,
        "keyframes": keyframes,
    }
