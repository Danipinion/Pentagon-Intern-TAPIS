import argparse
import os
import shutil
from pathlib import Path
from huggingface_hub import HfApi, hf_hub_download


def _resolve_models_dir() -> Path:
    env_dir = os.getenv("MODELS_DIR", "").strip()
    if env_dir:
        return Path(env_dir)
    app_models = Path(__file__).resolve().parent.parent / "models"
    legacy_models = Path(__file__).resolve().parents[3] / "ai-engine" / "models"
    if not (app_models / "phishing-embedder").exists() and (legacy_models / "phishing-embedder").exists():
        return legacy_models
    return app_models


BASE_DIR = _resolve_models_dir()
API = HfApi()

PREQUANTIZED_MODELS = [
    {
        "folder": "text-ai-detector",
        "candidates": [
            "Xenova/roberta-base-openai-detector",
            "Xenova/xlm-roberta-base",
            "Xenova/bert-base-multilingual-cased",
        ],
        "needs_tokenizer": True,
    },
    {
        "folder": "phishing-embedder",
        "candidates": [
            "Xenova/multilingual-e5-small",
            "Xenova/paraphrase-multilingual-MiniLM-L12-v2",
        ],
        "needs_tokenizer": True,
    },
    {
        "folder": "nli-verifier",
        "candidates": [
            "Xenova/mDeBERTa-v3-base-xnli-multilingual-nli-2mil7",
            "Xenova/nli-deberta-v3-small",
        ],
        "needs_tokenizer": True,
    },
    {
        "folder": "image-ai-detector",
        "candidates": [
            "Xenova/vit-base-patch16-224",
            "Xenova/swin-tiny-patch4-window7-224",
        ],
        "needs_tokenizer": False,
    },
]

PREFERRED_ONNX_PATHS = [
    "onnx/model_quantized.onnx",
    "onnx/model_int8.onnx",
    "model_quantized.onnx",
    "onnx/model.onnx",
    "model.onnx",
]


def download_prequantized(item: dict) -> None:
    target_dir = BASE_DIR / item["folder"]
    target_dir.mkdir(parents=True, exist_ok=True)

    for repo_id in item["candidates"]:
        try:
            files = set(API.list_repo_files(repo_id=repo_id))
        except Exception:
            continue

        chosen_onnx = next((p for p in PREFERRED_ONNX_PATHS if p in files), None)
        if not chosen_onnx:
            continue

        if item["needs_tokenizer"] and "tokenizer.json" not in files:
            continue

        print(f"Downloading {item['folder']} from {repo_id} ({chosen_onnx}) into {target_dir}...")
        downloaded_onnx = hf_hub_download(repo_id=repo_id, filename=chosen_onnx)
        shutil.copy2(downloaded_onnx, target_dir / "model_quantized.onnx")

        if item["needs_tokenizer"]:
            downloaded_tok = hf_hub_download(repo_id=repo_id, filename="tokenizer.json")
            shutil.copy2(downloaded_tok, target_dir / "tokenizer.json")

        if "config.json" in files:
            downloaded_cfg = hf_hub_download(repo_id=repo_id, filename="config.json")
            shutil.copy2(downloaded_cfg, target_dir / "config.json")
        return

    raise RuntimeError(f"Tidak ada kandidat repo valid untuk {item['folder']}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Download pre-quantized ONNX models for TAPIS")
    parser.add_argument("--only", type=str, default="", help="Download only a specific model folder (e.g., nli-verifier)")
    args = parser.parse_args()

    entries = PREQUANTIZED_MODELS
    if args.only:
        entries = [e for e in PREQUANTIZED_MODELS if e["folder"] == args.only]
        if not entries:
            raise SystemExit(f"Model folder tidak dikenal: {args.only}")

    for entry in entries:
        download_prequantized(entry)
    print("Selesai. Semua model ONNX siap dipakai.")
