import argparse
import csv
import gc
import json
import os
import random
import re
import shutil
import tempfile
from pathlib import Path
from typing import Dict, List, Optional, Tuple


def _resolve_models_dir() -> Path:
    env_dir = os.getenv("MODELS_DIR", "").strip()
    if env_dir:
        return Path(env_dir)
    app_models = Path(__file__).resolve().parent.parent / "models"
    legacy_models = Path(__file__).resolve().parents[3] / "ai-engine" / "models"
    if not (app_models / "phishing-embedder").exists() and (legacy_models / "phishing-embedder").exists():
        return legacy_models
    return app_models


def _configure_cache_on_workspace_drive() -> Path:
    workspace_cache = Path(__file__).resolve().parent.parent / ".hf_cache"
    workspace_cache.mkdir(parents=True, exist_ok=True)
    os.environ.setdefault("HF_HOME", str(workspace_cache))
    os.environ.setdefault("HF_DATASETS_CACHE", str(workspace_cache / "datasets"))
    os.environ.setdefault("HUGGINGFACE_HUB_CACHE", str(workspace_cache / "hub"))
    return workspace_cache


_HF_CACHE_DIR = _configure_cache_on_workspace_drive()

import httpx
import numpy as np
import onnxruntime as ort
import torch
import torch.nn as nn
from onnxruntime.quantization import QuantType, quantize_dynamic
from sklearn.metrics import accuracy_score, classification_report, f1_score
from sklearn.model_selection import train_test_split
from torch.utils.data import DataLoader, Dataset, TensorDataset
from transformers import AutoModelForSequenceClassification, AutoTokenizer, get_cosine_schedule_with_warmup


class TextClassificationDataset(Dataset):
    def __init__(self, texts: List[str], labels: List[int], tokenizer, max_length: int):
        self.encodings = tokenizer(
            texts,
            truncation=True,
            padding="max_length",
            max_length=max_length,
            return_tensors="pt",
        )
        self.labels = torch.tensor(labels, dtype=torch.long)

    def __len__(self) -> int:
        return len(self.labels)

    def __getitem__(self, idx: int) -> Dict[str, torch.Tensor]:
        item = {
            "input_ids": self.encodings["input_ids"][idx],
            "attention_mask": self.encodings["attention_mask"][idx],
            "labels": self.labels[idx],
        }
        if "token_type_ids" in self.encodings:
            item["token_type_ids"] = self.encodings["token_type_ids"][idx]
        return item


class OnnxClassifierWrapper(nn.Module):
    def __init__(self, model: nn.Module):
        super().__init__()
        self.model = model

    def forward(self, input_ids: torch.Tensor, attention_mask: torch.Tensor) -> torch.Tensor:
        outputs = self.model(input_ids=input_ids, attention_mask=attention_mask)
        return outputs.logits


def _parse_label(raw) -> Optional[int]:
    if isinstance(raw, bool):
        return int(raw)
    if isinstance(raw, (int, float)):
        v = int(raw)
        return v if v in (0, 1) else None
    s = str(raw).strip().lower()
    if s in {"0", "human", "manusia", "real", "alami"}:
        return 0
    if s in {"1", "ai", "generated", "synthetic", "sintetik", "llm", "machine"}:
        return 1
    return None


def load_custom_dataset(path: Path) -> Tuple[List[str], List[int]]:
    texts: List[str] = []
    labels: List[int] = []
    if path.suffix.lower() == ".jsonl":
        with path.open("r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                row = json.loads(line)
                txt = str(row.get("text", "")).strip()
                lbl = _parse_label(row.get("label"))
                if len(txt.split()) >= 8 and lbl is not None:
                    texts.append(txt)
                    labels.append(lbl)
    elif path.suffix.lower() == ".csv":
        with path.open("r", encoding="utf-8", newline="") as f:
            reader = csv.DictReader(f)
            for row in reader:
                txt = str(row.get("text", "")).strip()
                lbl = _parse_label(row.get("label"))
                if len(txt.split()) >= 8 and lbl is not None:
                    texts.append(txt)
                    labels.append(lbl)
    else:
        raise ValueError(f"Unsupported dataset format: {path.suffix}. Use .csv or .jsonl")
    return texts, labels


def fetch_hf_indonesian_human_texts(max_samples: int, seed: int) -> List[str]:
    from datasets import load_dataset

    rng = random.Random(seed)
    collected: List[str] = []
    candidates = [
        ("indolem/indosum", None, "train", "article"),
        ("indonlp/indonlu", "smpro", "train", "text"),
        ("wikimedia/wikipedia", "20231101.id", "train", "text"),
    ]

    for ds_name, config_name, split_name, field_name in candidates:
        if len(collected) >= max_samples:
            break
        try:
            ds = load_dataset(ds_name, config_name, split=split_name, streaming=True)
            for row in ds:
                raw = row.get(field_name, "")
                if isinstance(raw, list):
                    flat_sents = []
                    for block in raw:
                        if isinstance(block, list):
                            for sent in block:
                                if isinstance(sent, list):
                                    flat_sents.append(" ".join(str(tok) for tok in sent))
                                else:
                                    flat_sents.append(str(sent))
                        else:
                            flat_sents.append(str(block))
                    raw_text = " ".join(flat_sents)
                else:
                    raw_text = str(raw)

                paragraphs = [p.strip() for p in re.split(r"\n+", raw_text) if len(p.split()) >= 18]
                for para in paragraphs[:3]:
                    clean = " ".join(para.split())[:700]
                    if 18 <= len(clean.split()) <= 160:
                        collected.append(clean)
                        if len(collected) >= max_samples * 2:
                            break
                if len(collected) >= max_samples * 2:
                    break
        except Exception:
            continue

    rng.shuffle(collected)
    return list(dict.fromkeys(collected))[:max_samples]


def _generate_via_openai_compatible(
    human_texts: List[str],
    base_url: str,
    api_key: str,
    model_name: str,
) -> List[str]:
    ai_texts: List[str] = []
    endpoint = base_url.rstrip("/") + "/chat/completions"
    headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
    prompts = [
        "Tulis ulang informasi berikut dalam gaya bahasa Indonesia yang rapi, terstruktur, formal, dan informatif seperti penjelasan asisten AI tanpa menyebut bahwa ini ditulis ulang:\n\n",
        "Buat ringkasan edukatif dan terstruktur dalam bahasa Indonesia mengenai topik pada teks berikut, gunakan kalimat transisi yang jelas:\n\n",
    ]

    with httpx.Client(timeout=30.0) as client:
        for idx, src in enumerate(human_texts):
            prompt = prompts[idx % len(prompts)] + src[:500]
            payload = {
                "model": model_name,
                "messages": [{"role": "user", "content": prompt}],
                "temperature": 0.7,
                "max_tokens": 260,
            }
            try:
                resp = client.post(endpoint, headers=headers, json=payload)
                if resp.status_code == 200:
                    data = resp.json()
                    content = data["choices"][0]["message"]["content"].strip()
                    if len(content.split()) >= 15:
                        ai_texts.append(" ".join(content.split()))
            except Exception:
                continue
    return ai_texts


def _synthesize_ai_counterparts(human_texts: List[str], seed: int) -> List[str]:
    rng = random.Random(seed)
    openers = [
        "Dalam era perkembangan informasi digital saat ini, penting untuk memahami bahwa",
        "Berdasarkan informasi yang beredar luas di masyarakat, perlu dicatat bahwa",
        "Secara keseluruhan, terdapat beberapa poin utama yang perlu diperhatikan terkait",
        "Sebagai langkah antisipasi terhadap penyebaran informasi yang tidak akurat,",
        "Perlu diketahui oleh seluruh masyarakat bahwa kebijakan resmi mengenai",
        "Untuk memastikan pemahaman yang komprehensif dan objektif, berikut penjelasan mengenai",
    ]
    connectors = [
        "Selain itu, masyarakat juga diimbau untuk selalu memverifikasi detail informasi melalui saluran resmi.",
        "Oleh karena itu, langkah verifikasi mandiri menjadi sangat krusial sebelum menyebarkan pesan lebih lanjut.",
        "Dengan demikian, transparansi dan keakuratan data dapat terjaga secara optimal di ruang digital.",
        "Di samping itu, pihak berwenang secara berkala memberikan pembaruan guna mencegah kesalahpahaman publik.",
        "Hal ini menunjukkan betapa pentingnya literasi digital dalam menyaring berbagai klaim yang muncul.",
    ]
    structured_templates = [
        "Berikut adalah ringkasan poin penting yang perlu Anda ketahui:\n1. Fakta Utama: {core}\n2. Implikasi Publik: Masyarakat diharapkan tidak langsung mempercayai klaim tanpa bukti resmi.\n3. Langkah Verifikasi: Selalu periksa situs resmi instansi terkait sebelum mengambil tindakan.",
        "Menanggapi isu mengenai {topic}, terdapat beberapa hal mendasar yang harus diluruskan. Pertama, {core}. Kedua, tidak ada ketentuan sepihak yang merugikan masyarakat tanpa pengumuman resmi. Kesimpulannya, pastikan Anda selalu merujuk pada sumber terpercaya.",
        "Penjelasan Lengkap Terkait {topic}:\nSecara umum, {core}. Namun demikian, sering kali narasi tersebut disalahartikan di media sosial. Untuk menghindari potensi penipuan maupun disinformasi, masyarakat disarankan tetap waspada dan melakukan pengecekan ulang.",
    ]

    synthesized: List[str] = []
    for idx, text in enumerate(human_texts):
        sents = [s.strip() for s in re.split(r"(?<=[.!?])\s+", text) if len(s.split()) >= 6]
        core = sents[0] if sents else text[:220]
        core_lower = core[0].lower() + core[1:] if len(core) > 1 else core.lower()
        words = [w for w in re.sub(r"[^\w\s]", "", core).split() if len(w) > 3]
        topic = " ".join(words[:4]) if words else "informasi publik terkini"

        if idx % 3 == 0:
            candidate = f"{rng.choice(openers)} {core_lower} {rng.choice(connectors)}"
        elif idx % 3 == 1:
            tmpl = rng.choice(structured_templates)
            candidate = tmpl.format(core=core_lower.rstrip("."), topic=topic)
        else:
            second = sents[1] if len(sents) > 1 else rng.choice(connectors)
            candidate = f"{rng.choice(openers)} {core_lower} {second} {rng.choice(connectors)}"

        synthesized.append(" ".join(candidate.split()))
    return synthesized


def _extract_pooled_features(
    model: nn.Module,
    tokenizer,
    texts: List[str],
    max_length: int,
    device: torch.device,
) -> torch.Tensor:
    model.eval()
    feats: List[torch.Tensor] = []
    base = model.base_model
    with torch.no_grad():
        for txt in texts:
            enc = tokenizer(
                txt,
                truncation=True,
                max_length=max_length,
                return_tensors="pt",
            )
            enc = {k: v.to(device) for k, v in enc.items() if k in {"input_ids", "attention_mask", "token_type_ids"}}
            out = base(**enc)
            if hasattr(out, "pooler_output") and out.pooler_output is not None:
                vec = out.pooler_output
            else:
                vec = out.last_hidden_state[:, 0, :]
            feats.append(vec.cpu())
    return torch.cat(feats, dim=0)


def _train_frozen_head(
    model: nn.Module,
    tokenizer,
    train_texts: List[str],
    train_labels: List[int],
    val_texts: List[str],
    val_labels: List[int],
    max_length: int,
    epochs: int,
    lr: float,
    device: torch.device,
) -> List[int]:
    for p in model.base_model.parameters():
        p.requires_grad = False

    print("Extracting pooled encoder features in low-RAM mode...")
    X_train = _extract_pooled_features(model, tokenizer, train_texts, max_length, device)
    X_val = _extract_pooled_features(model, tokenizer, val_texts, max_length, device)
    y_train = torch.tensor(train_labels, dtype=torch.long)
    y_val = torch.tensor(val_labels, dtype=torch.long)
    gc.collect()

    head_params = [p for p in model.parameters() if p.requires_grad]
    optimizer = torch.optim.AdamW(head_params, lr=max(lr, 5e-4), weight_decay=0.01)
    criterion = nn.CrossEntropyLoss()
    loader = DataLoader(TensorDataset(X_train, y_train), batch_size=16, shuffle=True)

    best_f1 = -1.0
    best_head_state = None
    head_epochs = max(epochs, 12)

    for epoch in range(1, head_epochs + 1):
        model.train()
        total_loss = 0.0
        for bx, by in loader:
            bx = bx.to(device)
            by = by.to(device)
            optimizer.zero_grad()
            if hasattr(model, "dropout"):
                logits = model.classifier(model.dropout(bx))
            else:
                logits = model.classifier(bx)
            loss = criterion(logits, by)
            loss.backward()
            optimizer.step()
            total_loss += loss.item()

        model.eval()
        with torch.no_grad():
            val_logits = model.classifier(X_val.to(device))
            val_preds = torch.argmax(val_logits, dim=-1).cpu().numpy().tolist()

        acc = accuracy_score(val_labels, val_preds)
        f1 = f1_score(val_labels, val_preds, average="macro")
        if epoch % 3 == 0 or epoch == head_epochs:
            print(f"Head Epoch {epoch}/{head_epochs} - loss={total_loss / max(1, len(loader)):.4f} val_acc={acc:.4f} val_macro_f1={f1:.4f}")
        if f1 >= best_f1:
            best_f1 = f1
            best_head_state = {k: v.cpu().clone() for k, v in model.classifier.state_dict().items()}

    if best_head_state is not None:
        model.classifier.load_state_dict(best_head_state)

    model.eval()
    with torch.no_grad():
        final_logits = model.classifier(X_val.to(device))
        return torch.argmax(final_logits, dim=-1).cpu().numpy().tolist()


def export_and_quantize_onnx(
    model: nn.Module,
    tokenizer,
    output_dir: Path,
    max_length: int,
    label_map: Dict[int, str],
) -> Path:
    output_dir.mkdir(parents=True, exist_ok=True)
    model_cpu = model.to("cpu").eval()
    wrapper = OnnxClassifierWrapper(model_cpu).eval()

    dummy_ids = torch.ones((1, min(32, max_length)), dtype=torch.long)
    dummy_mask = torch.ones((1, min(32, max_length)), dtype=torch.long)

    with tempfile.TemporaryDirectory() as tmp_dir:
        fp32_onnx = Path(tmp_dir) / "model_fp32.onnx"
        export_kwargs = {
            "input_names": ["input_ids", "attention_mask"],
            "output_names": ["logits"],
            "dynamic_axes": {
                "input_ids": {0: "batch_size", 1: "sequence_length"},
                "attention_mask": {0: "batch_size", 1: "sequence_length"},
                "logits": {0: "batch_size"},
            },
            "opset_version": 17,
            "do_constant_folding": True,
        }
        try:
            torch.onnx.export(wrapper, (dummy_ids, dummy_mask), str(fp32_onnx), dynamo=False, **export_kwargs)
        except TypeError:
            torch.onnx.export(wrapper, (dummy_ids, dummy_mask), str(fp32_onnx), **export_kwargs)

        quantized_onnx = output_dir / "model_quantized.onnx"
        quantize_dynamic(
            model_input=str(fp32_onnx),
            model_output=str(quantized_onnx),
            weight_type=QuantType.QInt8,
        )

    tokenizer.save_pretrained(str(output_dir))
    if hasattr(tokenizer, "backend_tokenizer"):
        tokenizer.backend_tokenizer.save(str(output_dir / "tokenizer.json"))

    cfg_path = output_dir / "config.json"
    cfg_data = {}
    if cfg_path.exists():
        try:
            cfg_data = json.loads(cfg_path.read_text(encoding="utf-8"))
        except Exception:
            cfg_data = {}
    cfg_data["id2label"] = {str(k): v for k, v in label_map.items()}
    cfg_data["label2id"] = {v: k for k, v in label_map.items()}
    cfg_path.write_text(json.dumps(cfg_data, indent=2, ensure_ascii=False), encoding="utf-8")

    return output_dir / "model_quantized.onnx"


def verify_exported_onnx(output_dir: Path, max_length: int) -> None:
    from tokenizers import Tokenizer

    onnx_path = output_dir / "model_quantized.onnx"
    tok_path = output_dir / "tokenizer.json"
    session = ort.InferenceSession(str(onnx_path), providers=["CPUExecutionProvider"])
    tokenizer = Tokenizer.from_file(str(tok_path))

    samples = [
        ("Human-like News", "Disdukcapil Kabupaten Semarang menegaskan perekaman e-KTP di seluruh kecamatan tidak dipungut biaya apa pun."),
        ("AI-like Broadcast", "Dalam era perkembangan informasi digital saat ini, penting untuk memahami bahwa masyarakat perlu selalu memverifikasi detail informasi melalui saluran resmi pemerintah."),
    ]

    print("\n--- Verifikasi Model ONNX INT8 ---")
    for label_name, text in samples:
        enc = tokenizer.encode(text)
        ids = enc.ids[:max_length]
        mask = [1] * len(ids)
        logits = session.run(
            None,
            {
                "input_ids": np.array([ids], dtype=np.int64),
                "attention_mask": np.array([mask], dtype=np.int64),
            },
        )[0]
        shifted = logits[0] - np.max(logits[0])
        probs = np.exp(shifted) / np.sum(np.exp(shifted))
        print(f"[{label_name}] logits_shape={logits.shape} P(Human)={probs[0]:.4f} P(AI)={probs[1]:.4f}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Train and quantize Indonesian AI text detector to ONNX INT8")
    parser.add_argument("--model-name", type=str, default="indobenchmark/indobert-base-p1")
    parser.add_argument("--dataset-path", type=str, default="")
    parser.add_argument("--output-dir", type=str, default="")
    parser.add_argument("--max-samples", type=int, default=400)
    parser.add_argument("--max-length", type=int, default=128)
    parser.add_argument("--epochs", type=int, default=3)
    parser.add_argument("--batch-size", type=int, default=2)
    parser.add_argument("--grad-accum", type=int, default=4)
    parser.add_argument("--lr", type=float, default=2e-5)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--freeze-encoder", action="store_true", help="Freeze transformer backbone for low-RAM (<4GB) CPU training")
    parser.add_argument("--keep-cache", action="store_true", help="Keep downloaded HuggingFace cache on workspace drive")
    parser.add_argument("--llm-base-url", type=str, default="")
    parser.add_argument("--llm-api-key", type=str, default="")
    parser.add_argument("--llm-model", type=str, default="gpt-4o-mini")
    parser.add_argument("--save-dataset", type=str, default="")
    args = parser.parse_args()

    torch.set_num_threads(min(2, os.cpu_count() or 2))
    random.seed(args.seed)
    np.random.seed(args.seed)
    torch.manual_seed(args.seed)

    output_dir = Path(args.output_dir) if args.output_dir else (_resolve_models_dir() / "text-ai-detector")

    try:
        if args.dataset_path:
            texts, labels = load_custom_dataset(Path(args.dataset_path))
            print(f"Loaded {len(texts)} samples from {args.dataset_path}")
        else:
            half = max(60, args.max_samples // 2)
            print(f"Fetching up to {half} Indonesian human texts from Hugging Face...")
            human_texts = fetch_hf_indonesian_human_texts(half, args.seed)
            if not human_texts:
                raise RuntimeError("Failed to fetch Indonesian human texts. Provide --dataset-path with .csv or .jsonl")

            if args.llm_base_url and args.llm_api_key:
                print(f"Generating Indonesian AI counterparts via {args.llm_model}...")
                ai_texts = _generate_via_openai_compatible(
                    human_texts,
                    args.llm_base_url,
                    args.llm_api_key,
                    args.llm_model,
                )
                if len(ai_texts) < len(human_texts):
                    missing = human_texts[len(ai_texts) :]
                    ai_texts.extend(_synthesize_ai_counterparts(missing, args.seed))
            else:
                print("Synthesizing Indonesian AI-style counterparts...")
                ai_texts = _synthesize_ai_counterparts(human_texts, args.seed)

            texts = human_texts + ai_texts
            labels = [0] * len(human_texts) + [1] * len(ai_texts)

        if args.save_dataset:
            save_path = Path(args.save_dataset)
            save_path.parent.mkdir(parents=True, exist_ok=True)
            with save_path.open("w", encoding="utf-8") as f:
                for t, l in zip(texts, labels):
                    f.write(json.dumps({"text": t, "label": l}, ensure_ascii=False) + "\n")
            print(f"Saved training dataset to {save_path}")

        train_texts, val_texts, train_labels, val_labels = train_test_split(
            texts,
            labels,
            test_size=0.15,
            random_state=args.seed,
            stratify=labels,
        )

        device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        if device.type == "cpu" and not args.freeze_encoder:
            print("CPU detected: enabling --freeze-encoder automatically to stay within 4 GB RAM.")
            args.freeze_encoder = True

        print(f"Training {args.model_name} on {device} (train={len(train_texts)}, val={len(val_texts)}, freeze_encoder={args.freeze_encoder})...")

        label_map = {0: "Human", 1: "AI"}
        tokenizer = AutoTokenizer.from_pretrained(args.model_name)
        model = AutoModelForSequenceClassification.from_pretrained(
            args.model_name,
            num_labels=2,
            id2label=label_map,
            label2id={"Human": 0, "AI": 1},
            ignore_mismatched_sizes=True,
            low_cpu_mem_usage=True,
        ).to(device)
        gc.collect()

        if args.freeze_encoder:
            final_preds = _train_frozen_head(
                model,
                tokenizer,
                train_texts,
                train_labels,
                val_texts,
                val_labels,
                args.max_length,
                args.epochs,
                args.lr,
                device,
            )
        else:
            train_ds = TextClassificationDataset(train_texts, train_labels, tokenizer, args.max_length)
            val_ds = TextClassificationDataset(val_texts, val_labels, tokenizer, args.max_length)

            train_loader = DataLoader(train_ds, batch_size=args.batch_size, shuffle=True)
            val_loader = DataLoader(val_ds, batch_size=args.batch_size, shuffle=False)

            optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr, weight_decay=0.01)
            total_steps = max(1, (len(train_loader) // max(1, args.grad_accum)) * args.epochs)
            scheduler = get_cosine_schedule_with_warmup(
                optimizer,
                num_warmup_steps=max(1, int(total_steps * 0.1)),
                num_training_steps=total_steps,
            )

            use_amp = device.type == "cuda"
            scaler = torch.amp.GradScaler("cuda", enabled=use_amp)

            best_f1 = -1.0
            best_state = None

            for epoch in range(1, args.epochs + 1):
                model.train()
                running_loss = 0.0
                optimizer.zero_grad()

                for step, batch in enumerate(train_loader, start=1):
                    batch = {k: v.to(device) for k, v in batch.items()}
                    with torch.amp.autocast("cuda", enabled=use_amp):
                        outputs = model(**batch)
                        loss = outputs.loss / max(1, args.grad_accum)

                    scaler.scale(loss).backward()
                    running_loss += loss.item() * max(1, args.grad_accum)

                    if step % max(1, args.grad_accum) == 0 or step == len(train_loader):
                        scaler.step(optimizer)
                        scaler.update()
                        optimizer.zero_grad()
                        scheduler.step()

                model.eval()
                preds: List[int] = []
                trues: List[int] = []
                with torch.no_grad():
                    for batch in val_loader:
                        batch_labels = batch.pop("labels").numpy().tolist()
                        batch = {k: v.to(device) for k, v in batch.items()}
                        logits = model(**batch).logits
                        batch_preds = torch.argmax(logits, dim=-1).cpu().numpy().tolist()
                        preds.extend(batch_preds)
                        trues.extend(batch_labels)

                acc = accuracy_score(trues, preds)
                f1 = f1_score(trues, preds, average="macro")
                avg_loss = running_loss / max(1, len(train_loader))
                print(f"Epoch {epoch}/{args.epochs} - loss={avg_loss:.4f} val_acc={acc:.4f} val_macro_f1={f1:.4f}")

                if f1 >= best_f1:
                    best_f1 = f1
                    best_state = {k: v.cpu().clone() for k, v in model.state_dict().items()}

            if best_state is not None:
                model.load_state_dict(best_state)

            model.eval()
            final_preds = []
            with torch.no_grad():
                for batch in val_loader:
                    batch.pop("labels")
                    batch = {k: v.to(device) for k, v in batch.items()}
                    logits = model(**batch).logits
                    final_preds.extend(torch.argmax(logits, dim=-1).cpu().numpy().tolist())

        print("\nValidation Classification Report:")
        print(classification_report(val_labels, final_preds, target_names=["Human", "AI"]))

        print(f"Exporting and quantizing ONNX INT8 model into {output_dir}...")
        quantized_path = export_and_quantize_onnx(model, tokenizer, output_dir, args.max_length, label_map)
        size_mb = quantized_path.stat().st_size / (1024 * 1024)
        print(f"Exported {quantized_path} ({size_mb:.2f} MB)")

        verify_exported_onnx(output_dir, args.max_length)
    finally:
        if not args.keep_cache and _HF_CACHE_DIR.exists():
            shutil.rmtree(_HF_CACHE_DIR, ignore_errors=True)


if __name__ == "__main__":
    main()
