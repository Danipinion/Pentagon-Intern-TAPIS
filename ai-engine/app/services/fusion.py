from typing import List, Tuple, Literal
from app.schemas import SignalBreakdown, SummaryCardPayload, SourceEvidence


def fuse_verdict(
    ai_prob: float,
    phishing_prob: float,
    linguistic_anomaly: float,
    fact_status: Literal["Verified", "Contradicted", "Unverified", "Skipped"],
    key_finding: str,
    checked_claims: List[str],
    sources: List[SourceEvidence],
) -> Tuple[
    Literal[
        "Konten Valid",
        "Hoaks Buatan Manusia",
        "Disinformasi Buatan AI",
        "Serangan Phishing / Social Engineering",
        "Perlu Verifikasi Lanjut",
    ],
    float,
    float,
    SignalBreakdown,
    SummaryCardPayload,
]:
    fact_risk = 0.0
    if fact_status == "Contradicted":
        fact_risk = 0.92
    elif fact_status == "Verified":
        fact_risk = 0.05
    else:
        fact_risk = 0.45

    raw_negative = max(
        phishing_prob,
        0.45 * fact_risk + 0.30 * ai_prob + 0.25 * linguistic_anomaly,
    )
    if fact_status == "Contradicted":
        raw_negative = max(raw_negative, 0.80)
    elif fact_status == "Verified" and phishing_prob < 0.45:
        raw_negative = min(raw_negative, 0.25)

    negative_pct = round(min(max(raw_negative * 100.0, 1.0), 99.0), 1)
    positive_pct = round(100.0 - negative_pct, 1)

    if phishing_prob >= 0.65:
        verdict = "Serangan Phishing / Social Engineering"
        headline = "Waspada tautan berbahaya atau pola rekayasa sosial"
    elif fact_status == "Contradicted" and ai_prob >= 0.60:
        verdict = "Disinformasi Buatan AI"
        headline = "Konten terindikasi dibuat AI dan bertentangan dengan fakta"
    elif fact_status == "Contradicted":
        verdict = "Hoaks Buatan Manusia"
        headline = "Klaim terbantahkan oleh sumber informasi terpercaya"
    elif fact_status == "Verified" and negative_pct < 40.0:
        verdict = "Konten Valid"
        headline = "Informasi selaras dengan laporan sumber terpercaya"
    else:
        verdict = "Perlu Verifikasi Lanjut"
        headline = "Belum cukup bukti kuat, periksa kembali sumber asli"

    signals = SignalBreakdown(
        ai_generated_prob=ai_prob,
        phishing_risk_prob=phishing_prob,
        linguistic_anomaly_prob=linguistic_anomaly,
        fact_check_status=fact_status,
    )

    summary_card = SummaryCardPayload(
        headline=headline,
        key_finding=key_finding,
        checked_claims=checked_claims,
        sources=sources,
    )

    return verdict, positive_pct, negative_pct, signals, summary_card
