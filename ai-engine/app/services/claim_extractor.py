import re
from typing import List, Tuple
from sumy.parsers.plaintext import PlaintextParser
from sumy.nlp.tokenizers import Tokenizer as SumyTokenizer
from sumy.summarizers.text_rank import TextRankSummarizer

SENSATIONAL_WORDS = re.compile(
    r"(viralkan|sebarkan|terbongkar|mengejutkan|rahasia besar|konspirasi|waspada|bahaya mematikan|100% terbukti|jangan diam)",
    re.IGNORECASE,
)

FACTUAL_MARKERS = re.compile(
    r"(\b\d{1,4}([.,]\d+)?%?\b|\b(rp|usd|juta|miliar|triliun|tahun|januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|kementerian|pemerintah|who|bpom|komdigi|polri|bank)\b)",
    re.IGNORECASE,
)


def compute_linguistic_anomaly(text: str) -> float:
    if not text.strip():
        return 0.0
    caps_ratio = sum(1 for c in text if c.isupper()) / max(len(text), 1)
    exclamations = text.count("!")
    sensational_hits = len(SENSATIONAL_WORDS.findall(text))
    score = (
        min(caps_ratio * 2.5, 0.35)
        + min(exclamations * 0.08, 0.30)
        + min(sensational_hits * 0.20, 0.50)
    )
    return round(min(score, 1.0), 4)


def extract_checkworthy_claims(text: str, max_claims: int = 3) -> Tuple[List[str], float]:
    clean_text = " ".join(text.split())
    if not clean_text:
        return [], 0.0

    anomaly_score = compute_linguistic_anomaly(clean_text)
    raw_sentences = [
        s.strip()
        for s in re.split(r"(?<=[.!?])\s+", clean_text)
        if len(s.strip().split()) >= 5
    ]

    if not raw_sentences:
        return ([clean_text[:240]] if len(clean_text.split()) >= 4 else []), anomaly_score

    ranked_candidates: List[str] = []
    try:
        parser = PlaintextParser.from_string("\n".join(raw_sentences), SumyTokenizer("english"))
        summarizer = TextRankSummarizer()
        summary_sentences = summarizer(parser.document, min(len(raw_sentences), 6))
        ranked_candidates = [str(s) for s in summary_sentences]
    except Exception:
        ranked_candidates = raw_sentences[:6]

    scored_claims = []
    for sent in ranked_candidates:
        markers = len(FACTUAL_MARKERS.findall(sent))
        scored_claims.append((markers, sent))

    scored_claims.sort(key=lambda x: x[0], reverse=True)
    selected = [sent for markers, sent in scored_claims if markers > 0][:max_claims]

    if not selected and scored_claims:
        selected = [scored_claims[0][1]]

    return selected, anomaly_score
