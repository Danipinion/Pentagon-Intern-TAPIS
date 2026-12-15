package analyzer

import (
	"fmt"
	"math"

	"tapis-backend/internal/models"
)

func FuseVerdict(
	aiProb float64,
	phishingProb float64,
	linguisticAnomaly float64,
	factStatus string,
	keyFinding string,
	checkedClaims []string,
	sources []models.SourceEvidence,
	extractedURLs []string,
	qrURLs []string,
	profile ContextProfile,
) (
	string,
	string,
	float64,
	float64,
	bool,
	bool,
	models.SignalBreakdown,
	models.PathwayBreakdown,
	models.SummaryCardPayload,
	[]string,
	string,
) {
	factRisk := 0.45
	if factStatus == "Contradicted" {
		factRisk = 0.92
	} else if factStatus == "Verified" {
		factRisk = 0.05
	}

	rawNegative := math.Max(
		phishingProb,
		0.45*factRisk+0.30*aiProb+0.25*linguisticAnomaly,
	)
	if factStatus == "Contradicted" {
		rawNegative = math.Max(rawNegative, 0.80)
	} else if factStatus == "Verified" && phishingProb < 0.45 {
		rawNegative = math.Min(rawNegative, 0.25)
	}

	clamped := math.Min(math.Max(rawNegative*100.0, 1.0), 99.0)
	negativePct := round1(clamped)
	positivePct := round1(100.0 - negativePct)

	shortCircuit := phishingProb >= 0.85 && factStatus == "Skipped"

	var verdict, verdictCategory, headline string
	if phishingProb >= 0.65 {
		verdict = "Penipuan / Tautan Berbahaya"
		verdictCategory = "phishing"
		headline = "Waspada tautan berbahaya atau pola rekayasa sosial"
	} else if factStatus == "Contradicted" && aiProb >= 0.60 {
		verdict = "Disinformasi Buatan AI"
		verdictCategory = "ai"
		headline = "Konten terindikasi dibuat AI dan bertentangan dengan fakta"
	} else if factStatus == "Contradicted" {
		verdict = "Hoaks Buatan Manusia"
		verdictCategory = "hoaks"
		headline = "Klaim terbantahkan oleh sumber informasi terpercaya"
	} else if factStatus == "Verified" && negativePct < 40.0 {
		verdict = "Konten Valid"
		verdictCategory = "valid"
		headline = "Informasi selaras dengan laporan sumber terpercaya"
	} else {
		verdict = "Perlu Dicek Lagi"
		verdictCategory = "ambigu"
		headline = "Belum cukup bukti kuat, periksa kembali sumber asli"
	}

	isGrayZone := verdictCategory == "ambigu" && negativePct >= 45.0 && negativePct <= 55.0

	aiPct := int(math.Round(aiProb * 100))
	phishPct := int(math.Round(phishingProb * 100))

	var pathwayA models.PathwayDetail
	if aiPct >= 60 {
		pathwayA = models.PathwayDetail{
			BadgeLabel:       fmt.Sprintf("Indikasi AI: %d%% (Tinggi)", aiPct),
			Detail:           "Pola struktur kalimat atau distribusi piksel menunjukkan kemiripan kuat dengan konten sintetik AI.",
			SummaryMiniLabel: "Buatan AI",
			SummaryMiniValue: fmt.Sprintf("%d%% Tinggi", aiPct),
		}
	} else if aiPct >= 35 {
		pathwayA = models.PathwayDetail{
			BadgeLabel:       fmt.Sprintf("Indikasi AI: %d%% (Sedang)", aiPct),
			Detail:           "Ditemukan beberapa pola keseragaman sintetik ringan; periksa keaslian sumber media.",
			SummaryMiniLabel: "Buatan AI",
			SummaryMiniValue: fmt.Sprintf("%d%% Sedang", aiPct),
		}
	} else {
		pathwayA = models.PathwayDetail{
			BadgeLabel:       fmt.Sprintf("Indikasi AI: %d%% (Alami)", aiPct),
			Detail:           "Tidak ditemukan artefak menonjol dari generasi teks maupun gambar sintetik AI.",
			SummaryMiniLabel: "Buatan AI",
			SummaryMiniValue: fmt.Sprintf("%d%% Alami", aiPct),
		}
	}

	var pathwayB models.PathwayDetail
	if phishPct >= 65 {
		detail := fmt.Sprintf("Terdeteksi %d tautan dan pola manipulasi urgensi atau rekayasa sosial berisiko tinggi.", len(extractedURLs))
		if len(qrURLs) > 0 {
			detail = fmt.Sprintf("Terdeteksi QR Code berbahaya (%s) serta pola urgensi social engineering.", qrURLs[0])
		} else if profile.Archetype == "prize_scam" {
			detail = "Konteks pesan menyerupai modus penipuan undian atau hadiah uang tunai berisiko tinggi."
		} else if profile.Archetype == "phishing_lure" && len(extractedURLs) == 0 {
			detail = "Konteks pesan menggunakan jebakan urgensi aktivasi atau pemblokiran akun untuk memancing korban."
		}
		pathwayB = models.PathwayDetail{
			BadgeLabel:       fmt.Sprintf("Bahaya Kritis (%d%%)", phishPct),
			Detail:           detail,
			SummaryMiniLabel: "Phishing",
			SummaryMiniValue: fmt.Sprintf("Kritis (%d%%)", phishPct),
		}
	} else if phishPct >= 35 {
		pathwayB = models.PathwayDetail{
			BadgeLabel:       fmt.Sprintf("Waspada (%d%%)", phishPct),
			Detail:           "Ditemukan kalimat desakan atau tautan eksternal yang perlu diverifikasi domain resminya.",
			SummaryMiniLabel: "Phishing",
			SummaryMiniValue: fmt.Sprintf("Waspada (%d%%)", phishPct),
		}
	} else {
		pathwayB = models.PathwayDetail{
			BadgeLabel:       fmt.Sprintf("Aman (%d%%)", phishPct),
			Detail:           "Tidak ditemukan tautan mencurigakan, kode QR berbahaya, maupun jebakan pencurian data.",
			SummaryMiniLabel: "Keamanan Tautan",
			SummaryMiniValue: fmt.Sprintf("Aman (%d%%)", phishPct),
		}
	}

	var pathwayC models.PathwayDetail
	if shortCircuit {
		pathwayC = models.PathwayDetail{
			BadgeLabel:       "Dihentikan Cepat",
			Detail:           "Pemeriksaan situs dihentikan otomatis untuk melindungi Anda dari tautan berbahaya.",
			SummaryMiniLabel: "Cek Berita",
			SummaryMiniValue: "Dihentikan Cepat",
			Skipped:          true,
		}
	} else if factStatus == "Contradicted" {
		pathwayC = models.PathwayDetail{
			BadgeLabel:       "Bertentangan dengan Berita",
			Detail:           keyFinding,
			SummaryMiniLabel: "Cek Berita",
			SummaryMiniValue: "Terbantah",
		}
	} else if factStatus == "Verified" {
		pathwayC = models.PathwayDetail{
			BadgeLabel:       "Selaras dengan Berita",
			Detail:           keyFinding,
			SummaryMiniLabel: "Cek Berita",
			SummaryMiniValue: "Terkonfirmasi",
		}
	} else {
		pathwayC = models.PathwayDetail{
			BadgeLabel:       "Belum Cukup Bukti",
			Detail:           keyFinding,
			SummaryMiniLabel: "Cek Berita",
			SummaryMiniValue: "Perlu Dicek",
		}
	}

	var grayZoneSteps []string
	if verdictCategory == "ambigu" {
		grayZoneSteps = []string{
			"1. Kunjungi situs web resmi (.go.id / portal media terverifikasi Dewan Pers) dan cari pengumuman langsung.",
			"2. Periksa tanggal rilis asli: sering kali informasi lama yang benar dipelintir menjadi kabar terbaru.",
			"3. Tahan diri untuk tidak meneruskan pesan ke grup keluarga sebelum kepastian resmi terkonfirmasi.",
		}
	}

	safeActionHint := ""
	if shortCircuit || verdictCategory == "phishing" {
		safeActionHint = "Tindakan Aman: Jangan klik tautan, jangan unduh APK, dan jangan pernah membagikan kode OTP."
	}

	if checkedClaims == nil {
		checkedClaims = []string{}
	}
	if sources == nil {
		sources = []models.SourceEvidence{}
	}

	signals := models.SignalBreakdown{
		AIGeneratedProb:       aiProb,
		PhishingRiskProb:      phishingProb,
		LinguisticAnomalyProb: linguisticAnomaly,
		FactCheckStatus:       factStatus,
	}

	pathways := models.PathwayBreakdown{
		PathwayA: pathwayA,
		PathwayB: pathwayB,
		PathwayC: pathwayC,
	}

	summaryCard := models.SummaryCardPayload{
		Headline:      headline,
		KeyFinding:    keyFinding,
		CheckedClaims: checkedClaims,
		Sources:       sources,
	}

	return verdict,
		verdictCategory,
		positivePct,
		negativePct,
		shortCircuit,
		isGrayZone,
		signals,
		pathways,
		summaryCard,
		grayZoneSteps,
		safeActionHint
}
