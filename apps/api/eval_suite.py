import argparse
import json
import os
import random
import subprocess
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[2]
SAMPLES_DIR = ROOT_DIR / "apps" / "ai-engine" / "test_samples"
IMG_SAMPLE = str(SAMPLES_DIR / "Image-test-hoax-aktivasi-ktp-digital.jpg")
PDF_SAMPLE = str(SAMPLES_DIR / "test_phishing_hoax.pdf")

TEST_CASES = [
    {
        "id": "TC01_KTP_TEXT_HOAX",
        "desc": "KTP Digital Rp 350.000 fee hoax (text-only)",
        "text": "Mulai Desember 2026 warga wajib membayar biaya aktivasi KTP digital sebesar Rp 350.000 melalui transfer.",
        "expected_categories": ["hoaks", "ai", "phishing"],
    },
    {
        "id": "TC02_WA_TARIFF_HOAX",
        "desc": "WhatsApp monthly subscription Rp 50.000 hoax + official URL",
        "text": "Komdigi resmi mengumumkan bahwa mulai tahun 2026 seluruh pengguna WhatsApp di Indonesia dikenakan tarif berlangganan bulanan Rp 50.000 melalui tautan berikut.",
        "urls": "https://www.komdigi.go.id",
        "expected_categories": ["hoaks", "ai", "phishing"],
    },
    {
        "id": "TC03_BANSOS_PHISHING",
        "desc": "Bansos Rp 2.5 juta phishing lure + suspicious .xyz domain",
        "text": "SELAMAT! Anda terpilih menerima bantuan subsidi tunai Rp 2.500.000. Segera verifikasi akun dan klaim sebelum kuota habis.",
        "urls": "https://klaim-bansos-2026.xyz/verifikasi",
        "expected_categories": ["phishing"],
        "expect_short_circuit": True,
    },
    {
        "id": "TC04_BANK_QR_PHISHING",
        "desc": "Frozen bank account + .top phishing link",
        "text": "PERHATIAN NASABAH: Rekening Anda dibekukan sementara. Pindai QR pada lampiran atau buka tautan untuk aktivasi ulang.",
        "urls": "https://login-hadiah-bank.top/aktivasi",
        "expected_categories": ["phishing"],
        "expect_short_circuit": True,
    },
    {
        "id": "TC05_KIP_VALID",
        "desc": "Official KIP Kuliah Kemendikbud free registration info",
        "text": "Pendaftaran KIP Kuliah 2026 dibuka secara resmi melalui portal Kemendikbud tanpa dipungut biaya pendaftaran.",
        "urls": "https://kip-kuliah.kemdikbud.go.id",
        "expected_categories": ["valid", "ambigu"],
        "max_phishing": 0.35,
    },
    {
        "id": "TC06_BPJS_OFFICIAL_VALID",
        "desc": "Official BPJS Kesehatan Mobile JKN info on .go.id",
        "text": "Peserta JKN dapat mengecek status kepesertaan aktif dan riwayat iuran melalui aplikasi Mobile JKN atau portal resmi BPJS Kesehatan.",
        "urls": "https://www.bpjs-kesehatan.go.id",
        "expected_categories": ["valid", "ambigu"],
        "max_phishing": 0.35,
    },
    {
        "id": "TC07_APK_COURIER_SCAM",
        "desc": "Fake courier package .apk malware lure",
        "text": "Paket kiriman Anda tertahan di gudang ekspedisi. Unduh dan instal aplikasi cek resi berikut untuk konfirmasi alamat pengiriman.",
        "urls": "http" + "://cek-resi-paket.xyz/resi.apk",
        "expected_categories": ["phishing"],
        "expect_short_circuit": True,
    },
    {
        "id": "TC08_LOTTERY_PRIZE_SCAM",
        "desc": "Undian berhadiah Rp 50 juta transfer admin fee scam",
        "text": "Selamat nomor Anda terpilih sebagai pemenang undian hadiah uang tunai Rp 50.000.000 dari program apresiasi pelanggan. Segera hubungi nomor WA resmi untuk pencairan.",
        "urls": "http" + "://hadiah-resmi-pelanggan.top",
        "expected_categories": ["phishing"],
        "expect_short_circuit": True,
    },
    {
        "id": "TC09_URL_ONLY_PHISHING",
        "desc": "URL-only phishing link without caption text",
        "urls": "http" + "://verifikasi-rekening-nasabah.xyz/login",
        "expected_categories": ["phishing", "ambigu"],
        "min_phishing": 0.80,
    },
    {
        "id": "TC10_POSTER_IMAGE_HOAX",
        "desc": "Multimodal OCR KTP digital poster + user wrapper prompt",
        "text": "Tolong cek poster KTP digital ini",
        "image_file": IMG_SAMPLE,
        "expected_categories": ["phishing", "hoaks", "ai"],
    },
    {
        "id": "TC11_PDF_CIRCULAR_HOAX",
        "desc": "Multimodal PDF fake IKD circular + embedded malicious URLs",
        "text": "Bantu verifikasi surat edaran IKD berikut",
        "pdf_file": PDF_SAMPLE,
        "expected_categories": ["phishing", "hoaks", "ai"],
        "expect_short_circuit": True,
    },
    {
        "id": "TC12_IMG_PLUS_URL_COMBO",
        "desc": "Poster image + explicit .go.id URL override check",
        "text": "Benarkah info aktivasi KTP digital berbayar di gambar ini?",
        "image_file": IMG_SAMPLE,
        "urls": "http" + "://dukcapil.kemendagri.go.id",
        "expected_categories": ["phishing", "hoaks", "ai"],
    },
    {
        "id": "TC13_AI_PROSE_NEUTRAL",
        "desc": "Multi-sentence AI-generated digital literacy paragraph",
        "text": "Dalam era perkembangan informasi digital saat ini, penting untuk memahami bahwa masyarakat perlu selalu memverifikasi detail informasi melalui saluran resmi pemerintah. Selain itu, langkah verifikasi mandiri menjadi sangat krusial sebelum menyebarkan pesan lebih lanjut kepada masyarakat luas.",
        "expected_categories": ["ambigu", "valid"],
        "min_ai_prob": 0.55,
    },
    {
        "id": "TC14_PLN_TOKEN_HOAX",
        "desc": "Token listrik gratis PLN Rp 500.000 phishing link",
        "text": "Program subsidi token listrik gratis Rp 500.000 untuk seluruh pelanggan rumah tangga bulan ini. Klaim sekarang sebelum kuota habis.",
        "urls": "http" + "://klaim-token-pln.icu/daftar",
        "expected_categories": ["phishing"],
        "expect_short_circuit": True,
    },
    {
        "id": "TC15_CPNS_OFFICIAL_VALID",
        "desc": "Official BKN SSCASN portal announcement",
        "text": "Informasi resmi jadwal seleksi penerimaan calon aparatur sipil negara diumumkan secara terpusat melalui portal SSCASN BKN.",
        "urls": "https://sscasn.bkn.go.id",
        "expected_categories": ["valid", "ambigu"],
        "max_phishing": 0.35,
    },
]


def run_single_test(base_url: str, tc: dict) -> tuple[bool, str]:
    endpoint = base_url.rstrip("/") + "/api/v1/analyze"
    cmd = ["curl", "-sS", "-X", "POST", endpoint]

    if tc.get("text"):
        cmd.extend(["-F", f"text={tc['text']}"])
    if tc.get("urls"):
        cmd.extend(["-F", f"urls={tc['urls']}"])
    if tc.get("image_file"):
        if not Path(tc["image_file"]).exists():
            return False, f"Missing sample file: {tc['image_file']}"
        cmd.extend(["-F", f"image_file=@{tc['image_file']}"])
    if tc.get("pdf_file"):
        if not Path(tc["pdf_file"]).exists():
            return False, f"Missing sample file: {tc['pdf_file']}"
        cmd.extend(["-F", f"pdf_file=@{tc['pdf_file']}"])

    proc = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if proc.returncode != 0:
        return False, f"curl failed (exit {proc.returncode}): {proc.stderr.strip()}"

    try:
        data = json.loads(proc.stdout)
    except json.JSONDecodeError:
        return False, f"Invalid JSON response: {proc.stdout[:200]}"

    if "detail" in data and "verdict_category" not in data:
        return False, f"API error: {data['detail']}"

    cat = data.get("verdict_category", "")
    verdict = data.get("verdict", "")
    short_circuit = bool(data.get("short_circuit", False))
    signals = data.get("signals", {})
    ai_prob = float(signals.get("ai_generated_prob", 0.0))
    phish_prob = float(signals.get("phishing_risk_prob", 0.0))
    fact_status = signals.get("fact_check_status", "")
    archetype = data.get("context_archetype", "")
    latency = data.get("latency_sec", 0.0)
    summary_card = data.get("summary_card", {})
    sources = summary_card.get("sources") or []
    key_finding = (summary_card.get("key_finding") or "").strip()

    reasons = []
    expected_cats = tc.get("expected_categories", [])
    if expected_cats and cat not in expected_cats:
        reasons.append(f"verdict_category={cat!r} not in {expected_cats}")

    if "expect_short_circuit" in tc and short_circuit != tc["expect_short_circuit"]:
        reasons.append(f"short_circuit={short_circuit} != {tc['expect_short_circuit']}")

    if "min_phishing" in tc and phish_prob < tc["min_phishing"]:
        reasons.append(f"phishing_risk_prob={phish_prob:.2f} < {tc['min_phishing']:.2f}")

    if "max_phishing" in tc and phish_prob > tc["max_phishing"]:
        reasons.append(f"phishing_risk_prob={phish_prob:.2f} > {tc['max_phishing']:.2f}")

    if "min_ai_prob" in tc and ai_prob < tc["min_ai_prob"]:
        reasons.append(f"ai_generated_prob={ai_prob:.2f} < {tc['min_ai_prob']:.2f}")

    top_source = ""
    if sources:
        s0 = sources[0]
        top_source = f" | src={s0.get('domain', '')} ({s0.get('stance', '')}:{s0.get('score', 0):.2f})"

    summary = (
        f"verdict={verdict!r} ({cat}) | archetype={archetype} | "
        f"ai={ai_prob:.2f} phish={phish_prob:.2f} fact={fact_status}{top_source} | {latency}s"
    )
    if key_finding and fact_status in ("Contradicted", "Verified"):
        summary += f"\n             quote: {key_finding[:140]}"
    if reasons:
        return False, f"{summary} -> FAIL: {'; '.join(reasons)}"
    return True, summary


def main() -> None:
    parser = argparse.ArgumentParser(description="TAPIS randomized backend evaluation runner")
    parser.add_argument("--url", default=os.getenv("TAPIS_API_URL", "http://localhost:8001"))
    parser.add_argument("--count", type=int, default=5)
    parser.add_argument("--all", action="store_true", help="Run all test cases instead of random subset")
    parser.add_argument("--seed", type=int, default=None)
    args = parser.parse_args()

    if args.seed is not None:
        random.seed(args.seed)

    selected = TEST_CASES if args.all else random.sample(TEST_CASES, min(args.count, len(TEST_CASES)))
    print(f"Running {len(selected)}/{len(TEST_CASES)} tests against {args.url}...\n")

    passed = 0
    for idx, tc in enumerate(selected, start=1):
        print(f"[{idx}/{len(selected)}] {tc['id']} - {tc['desc']}")
        ok, info = run_single_test(args.url, tc)
        status = "PASS" if ok else "FAIL"
        print(f"      [{status}] {info}\n")
        if ok:
            passed += 1

    print(f"Summary: {passed}/{len(selected)} passed.")
    sys.exit(0 if passed == len(selected) else 1)


if __name__ == "__main__":
    main()
