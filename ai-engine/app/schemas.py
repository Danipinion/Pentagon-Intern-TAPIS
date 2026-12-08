from pydantic import BaseModel, Field
from typing import List, Optional, Literal


class SourceEvidence(BaseModel):
    title: str
    domain: str
    url: str
    stance: Literal["Entailment", "Contradiction", "Neutral"]
    score: float


class SignalBreakdown(BaseModel):
    ai_generated_prob: float
    phishing_risk_prob: float
    linguistic_anomaly_prob: float
    fact_check_status: Literal["Verified", "Contradicted", "Unverified", "Skipped"]


class SummaryCardPayload(BaseModel):
    headline: str
    key_finding: str
    checked_claims: List[str]
    sources: List[SourceEvidence]


class AnalysisResponse(BaseModel):
    request_id: str
    cached: bool = False
    verdict: Literal[
        "Konten Valid",
        "Hoaks Buatan Manusia",
        "Disinformasi Buatan AI",
        "Serangan Phishing / Social Engineering",
        "Perlu Verifikasi Lanjut",
    ]
    positive_score: float = Field(..., ge=0.0, le=100.0)
    negative_score: float = Field(..., ge=0.0, le=100.0)
    signals: SignalBreakdown
    summary_card: SummaryCardPayload
    extracted_urls: List[str] = []
    qr_urls: List[str] = []
