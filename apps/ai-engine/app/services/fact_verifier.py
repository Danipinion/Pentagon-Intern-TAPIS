import re
import json
import html
import asyncio
import xml.etree.ElementTree as ET
from urllib.parse import urlparse, quote_plus
from typing import List, Tuple, Literal
import httpx
import numpy as np
import trafilatura
from tokenizers import Tokenizer
from app.config import settings
from app.core.model_manager import model_manager
from app.schemas import SourceEvidence

BLOCKED_DOMAINS = {"facebook.com", "instagram.com", "tiktok.com", "x.com", "twitter.com", "youtube.com"}

STOPWORDS = {
    "yang", "dan", "di", "ke", "dari", "pada", "untuk", "dengan", "adalah",
    "ini", "itu", "bahwa", "mulai", "seluruh", "warga", "wajib", "secara",
    "melalui", "resmi", "mengumumkan", "sebesar", "tahun", "bulan", "hari",
    "akan", "telah", "sudah", "bisa", "dapat", "harus", "dalam", "atau",
    "indonesia", "pemerintah", "pendaftaran", "transfer", "pribadi", "aktivasi",
    "mewajibkan", "membayar", "dikenakan", "berlaku", "terbaru", "masyarakat",
    "januari", "februari", "maret", "april", "mei", "juni", "juli",
    "agustus", "september", "oktober", "november", "desember",
    "biaya", "gratis", "online", "cara", "syarat", "info", "berita",
}

DEBUNK_PATTERN = re.compile(
    r"(\[hoaks\]|\[cek fakta\]|\bhoaks\b|\bhoax\b|tidak benar|faktanya|disinformasi|penipuan)",
    re.IGNORECASE,
)

NLI_CONFIDENCE_THRESHOLD = 0.65


def _resolve_nli_label_indices(cfg_path) -> Tuple[int, int, int]:
    contra_idx, entail_idx, neutral_idx = 0, 1, 2
    if cfg_path.exists():
        try:
            cfg = json.loads(cfg_path.read_text(encoding="utf-8"))
            id2label = cfg.get("id2label", {})
            for k, v in id2label.items():
                idx = int(k)
                label = str(v).lower()
                if "contra" in label:
                    contra_idx = idx
                elif "entail" in label:
                    entail_idx = idx
                elif "neutral" in label:
                    neutral_idx = idx
        except Exception:
            pass
    return contra_idx, entail_idx, neutral_idx


def _load_nli_model():
    model_dir = settings.MODELS_DIR / "nli-verifier"
    session = model_manager.create_ort_session(model_dir / "model_quantized.onnx")
    tok_path = model_dir / "tokenizer.json"
    tokenizer = Tokenizer.from_file(str(tok_path)) if tok_path.exists() else None
    contra_idx, entail_idx, neutral_idx = _resolve_nli_label_indices(model_dir / "config.json")
    return {
        "session": session,
        "tokenizer": tokenizer,
        "contra_idx": contra_idx,
        "entail_idx": entail_idx,
        "neutral_idx": neutral_idx,
    }


model_manager.register("nli_verifier", _load_nli_model)


def _softmax(logits: np.ndarray) -> np.ndarray:
    e = np.exp(logits - np.max(logits, axis=-1, keepdims=True))
    return e / np.sum(e, axis=-1, keepdims=True)


def _extract_core_keywords(claim: str) -> List[str]:
    clean = re.sub(r"[^\w\s]", " ", claim)
    raw_tokens = [t for t in clean.split() if t.lower() not in STOPWORDS and not t.isdigit() and len(t) > 2]
    acronyms = [t for t in raw_tokens if t.isupper()]
    proper_nouns = [t for t in raw_tokens if t[0].isupper() and t not in acronyms]
    other_nouns = [t for t in raw_tokens if t not in acronyms and t not in proper_nouns]
    return list(dict.fromkeys(acronyms + proper_nouns + other_nouns))


def _build_search_queries(claim: str) -> List[str]:
    prioritized = _extract_core_keywords(claim)
    if len(prioritized) >= 2:
        pair = f'"{prioritized[0]}" "{prioritized[1]}"'
        plain_pair = f"{prioritized[0]} {prioritized[1]}"
        return [f"{pair} hoaks", f"{plain_pair} hoaks", plain_pair]
    if prioritized:
        return [f'"{prioritized[0]}" hoaks', prioritized[0]]
    return [claim[:80]]


def _is_relevant_to_claim(text: str, keywords: List[str]) -> bool:
    if not keywords:
        return True
    lowered = text.lower()
    if len(keywords) >= 2:
        return keywords[0].lower() in lowered and keywords[1].lower() in lowered
    return keywords[0].lower() in lowered


async def _search_google_news_rss(client: httpx.AsyncClient, query: str) -> List[dict]:
    results = []
    try:
        rss_url = f"https://news.google.com/rss/search?q={quote_plus(query)}&hl=id&gl=ID&ceid=ID:id"
        resp = await client.get(rss_url, timeout=4.0, follow_redirects=True)
        if resp.status_code != 200:
            return []
        root = ET.fromstring(resp.text)
        for item in root.findall(".//item"):
            title_el = item.find("title")
            link_el = item.find("link")
            desc_el = item.find("description")
            source_el = item.find("source")
            title = title_el.text.strip() if title_el is not None and title_el.text else ""
            url = link_el.text.strip() if link_el is not None and link_el.text else ""
            raw_desc = html.unescape(desc_el.text or "") if desc_el is not None else ""
            clean_desc = re.sub(r"<[^>]+>", " ", raw_desc)
            clean_desc = " ".join(clean_desc.split()).strip()
            source_url = source_el.get("url", "") if source_el is not None else ""
            domain = (urlparse(source_url or url).hostname or "news.google.com").replace("www.", "")
            if title and url:
                snippet = f"{title}. {clean_desc}" if clean_desc and clean_desc != title else title
                results.append(
                    {
                        "title": title,
                        "url": url,
                        "domain": domain,
                        "snippet": snippet,
                    }
                )
            if len(results) >= settings.MAX_SEARCH_URLS * 3:
                break
    except Exception:
        pass
    return results


async def _query_search_engine(client: httpx.AsyncClient, claim: str) -> List[dict]:
    keywords = _extract_core_keywords(claim)
    queries = _build_search_queries(claim)

    for q in queries:
        try:
            resp = await client.get(
                f"{settings.SEARXNG_URL}/search",
                params={"q": q, "format": "json", "categories": "news,general"},
                timeout=1.0,
            )
            if resp.status_code == 200:
                data = resp.json()
                results = []
                for item in data.get("results", []):
                    url = item.get("url", "")
                    title = item.get("title", "")
                    snippet = item.get("content", "")
                    domain = (urlparse(url).hostname or "").replace("www.", "")
                    if domain and not any(domain.endswith(b) for b in BLOCKED_DOMAINS):
                        if _is_relevant_to_claim(f"{title} {snippet}", keywords):
                            results.append(
                                {
                                    "title": title or domain,
                                    "url": url,
                                    "domain": domain,
                                    "snippet": snippet,
                                }
                            )
                    if len(results) >= settings.MAX_SEARCH_URLS:
                        break
                if results:
                    return results
        except Exception:
            pass

    for q in queries:
        rss_results = await _search_google_news_rss(client, q)
        relevant_rss = [
            r for r in rss_results if _is_relevant_to_claim(f"{r['title']} {r['snippet']}", keywords)
        ]
        if relevant_rss:
            return relevant_rss[: settings.MAX_SEARCH_URLS]

    return []


async def _scrape_article(client: httpx.AsyncClient, item: dict) -> str:
    try:
        resp = await client.get(item["url"], timeout=settings.SCRAPE_TIMEOUT_SECONDS, follow_redirects=True)
        final_url = str(resp.url)
        if resp.status_code == 200 and resp.text and "news.google.com" not in final_url:
            extracted = trafilatura.extract(resp.text, include_comments=False, include_tables=False)
            if extracted and len(extracted.strip()) > 80:
                return extracted.strip()
    except Exception:
        pass
    return item.get("snippet", "")


async def _score_nli_pair(premise: str, hypothesis: str) -> Tuple[Literal["Entailment", "Contradiction", "Neutral"], float]:
    bundle = await model_manager.get("nli_verifier")
    session = bundle["session"]
    tokenizer = bundle["tokenizer"]
    contra_idx = bundle.get("contra_idx", 0)
    entail_idx = bundle.get("entail_idx", 1)
    neutral_idx = bundle.get("neutral_idx", 2)

    if session is None or tokenizer is None:
        return "Neutral", 0.5

    if DEBUNK_PATTERN.search(premise):
        return "Contradiction", 0.91

    enc = tokenizer.encode(premise[:800], hypothesis[:300])
    ids = enc.ids[:512]
    mask = [1] * len(ids)
    feed = {
        "input_ids": np.array([ids], dtype=np.int64),
        "attention_mask": np.array([mask], dtype=np.int64),
    }
    valid_names = {inp.name for inp in session.get_inputs()}
    filtered_feed = {k: v for k, v in feed.items() if k in valid_names}
    logits = session.run(None, filtered_feed)[0]
    probs = _softmax(logits)[0]

    contra_p = float(probs[contra_idx])
    entail_p = float(probs[entail_idx])
    neutral_p = float(probs[neutral_idx])

    if contra_p >= NLI_CONFIDENCE_THRESHOLD and contra_p > entail_p:
        return "Contradiction", round(contra_p, 4)
    if entail_p >= NLI_CONFIDENCE_THRESHOLD and entail_p > contra_p:
        return "Entailment", round(entail_p, 4)

    return "Neutral", round(max(neutral_p, contra_p, entail_p), 4)


async def verify_claims_online(
    claims: List[str],
) -> Tuple[Literal["Verified", "Contradicted", "Unverified", "Skipped"], str, List[SourceEvidence]]:
    if not claims:
        return "Skipped", "Tidak ditemukan klaim faktual spesifik untuk diverifikasi di internet.", []

    evidences: List[SourceEvidence] = []
    best_evidence_sentence = ""
    best_evidence_score = 0.0
    overall_status: Literal["Verified", "Contradicted", "Unverified", "Skipped"] = "Unverified"

    async with httpx.AsyncClient(headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}) as client:
        for claim in claims[:2]:
            search_items = await _query_search_engine(client, claim)
            if not search_items:
                continue

            texts = await asyncio.gather(*[_scrape_article(client, it) for it in search_items])

            for item, article_text in zip(search_items, texts):
                sentences = [
                    s.strip()
                    for s in re.split(r"(?<=[.!?])\s+", article_text)
                    if len(s.strip().split()) >= 5
                ][:12]

                if not sentences and item.get("snippet"):
                    sentences = [item["snippet"]]

                top_stance: Literal["Entailment", "Contradiction", "Neutral"] = "Neutral"
                top_score = 0.0
                top_sent = item.get("snippet", "")

                for sent in sentences:
                    stance, score = await _score_nli_pair(sent, claim)
                    if stance != "Neutral" and score > top_score:
                        top_stance = stance
                        top_score = score
                        top_sent = sent

                evidences.append(
                    SourceEvidence(
                        title=item["title"],
                        domain=item["domain"],
                        url=item["url"],
                        stance=top_stance,
                        score=top_score if top_score > 0 else 0.5,
                    )
                )

                if top_stance in ("Contradiction", "Entailment") and top_score > best_evidence_score:
                    best_evidence_score = top_score
                    best_evidence_sentence = top_sent
                    overall_status = "Contradicted" if top_stance == "Contradiction" else "Verified"

    if not best_evidence_sentence:
        best_evidence_sentence = "Belum ditemukan sumber berita kredibel yang secara langsung mengonfirmasi maupun membantah klaim ini."

    return overall_status, best_evidence_sentence, evidences[:4]
