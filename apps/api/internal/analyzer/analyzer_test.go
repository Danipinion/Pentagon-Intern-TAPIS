package analyzer

import (
	"slices"
	"strings"
	"testing"

	"tapis-backend/internal/models"
)

func TestPhishingDetectionScenarios(t *testing.T) {
	cases := []struct {
		name    string
		text    string
		urls    []string
		minProb float64
	}{
		{
			name:    "Bansos Phishing",
			text:    "BANTUAN DANA TUNAI PEMERINTAH RP 2.500.000 CAIR HARI INI! Daftar cepat sebelum kuota habis.",
			urls:    []string{"https://klaim-bansos-2026.xyz/daftar"},
			minProb: 0.85,
		},
		{
			name:    "QR Bank Phishing",
			text:    "PERHATIAN NASABAH: Rekening Anda dibekukan sementara. Pindai QR pada lampiran atau buka tautan untuk aktivasi ulang.",
			urls:    []string{"https://login-hadiah-bank.top"},
			minProb: 0.85,
		},
		{
			name:    "Official KIP Kuliah",
			text:    "Jadwal resmi penyaluran KIP Kuliah semester genap 2026 diumumkan melalui portal Kemendikbud.",
			urls:    []string{"https://kip-kuliah.kemdikbud.go.id"},
			minProb: 0.0,
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			prob := ScoreLexicalPhishing(tc.text, tc.urls)
			if tc.minProb > 0 && prob < tc.minProb {
				t.Fatalf("%s: expected phishing prob >= %.2f, got %.4f", tc.name, tc.minProb, prob)
			}
			if tc.name == "Official KIP Kuliah" && prob >= 0.35 {
				t.Fatalf("%s: expected low phishing prob < 0.35, got %.4f", tc.name, prob)
			}
		})
	}
}

func TestExtractCoreKeywordsStripsURLsAndBoilerplate(t *testing.T) {
	claim := "PERHATIAN NASABAH: Rekening Anda dibekukan sementara. Pindai QR pada lampiran atau buka https://login-hadiah-bank.top untuk aktivasi ulang"
	kw := extractCoreKeywords(claim)

	for _, forbidden := range []string{"https", "login", "top", "pindai", "lampiran"} {
		if slices.Contains(kw, forbidden) {
			t.Fatalf("expected %q to be excluded from keywords, got %v", forbidden, kw)
		}
	}
}

func TestExtractCoreKeywordsPrioritizesTopicOverAgency(t *testing.T) {
	claim := "Komdigi resmi mengumumkan bahwa mulai tahun 2026 seluruh pengguna WhatsApp di Indonesia dikenakan tarif berlangganan bulanan Rp 50.000"
	kw := extractCoreKeywords(claim)
	if len(kw) < 2 {
		t.Fatalf("expected at least 2 keywords, got %v", kw)
	}
	if kw[0] != "WhatsApp" || kw[1] != "tarif" {
		t.Fatalf("expected [WhatsApp tarif ...] ahead of agency name, got %v", kw)
	}
}

func TestBuildDirectCandidatesFiltersRiskyDomains(t *testing.T) {
	cands := buildDirectCandidates([]string{
		"https://kip-kuliah.kemdikbud.go.id",
		"https://klaim-bansos-2026.xyz/daftar",
	})
	if len(cands) != 1 || cands[0].Domain != "kip-kuliah.kemdikbud.go.id" {
		t.Fatalf("expected only safe .go.id candidate, got %+v", cands)
	}
}

func TestContextGroupingSeparatesUserNoteFromOCRBlocks(t *testing.T) {
	segments := []TextSegment{
		{Source: "user_text", Text: "Verifikasi poster KTP digital berbayar"},
		{Source: "ocr_text", Text: "BREAKINGNEWS-PENGUMUMANRESMIDESEMBER2026\nMULAIDESEMBER2026 AKTIVASIKTPDIGITAL DIKENAKANBIAYA RP350.000\nWarga yang tidak segera mendaftar dalam 24 jam akan dinonaktifkan layanan perbankan dan BPJS-nya."},
	}

	claims, _, _ := ExtractCheckworthyClaimsFromSegments(segments, "", 3, nil)
	if len(claims) == 0 {
		t.Fatalf("expected at least 1 extracted claim, got 0")
	}
	if strings.Contains(strings.ToLower(claims[0]), "verifikasi poster") {
		t.Fatalf("expected user note wrapper to be stripped from primary claim, got %q", claims[0])
	}
	if !strings.Contains(strings.ToLower(claims[0]), "ktp digital") {
		t.Fatalf("expected primary claim to target KTP digital fee line, got %q", claims[0])
	}
}

func TestApplyContextToPhishingAdjustsScores(t *testing.T) {
	boosted := ApplyContextToPhishing(0.42, ContextProfile{
		Archetype:  "prize_scam",
		Confidence: 0.84,
	}, []string{"https://example.com/hadiah"})
	if boosted < 0.85 {
		t.Fatalf("expected prize_scam with URL to boost phishing prob >= 0.85, got %.4f", boosted)
	}

	dampened := ApplyContextToPhishing(0.44, ContextProfile{
		Archetype:  "official_info",
		Confidence: 0.85,
	}, []string{"https://kip-kuliah.kemdikbud.go.id"})
	if dampened > 0.30 {
		t.Fatalf("expected official_info on .go.id to dampen phishing prob <= 0.30, got %.4f", dampened)
	}
}

func TestBuildSearchQueriesUsesContextArchetype(t *testing.T) {
	healthQueries := buildSearchQueries("Vaksin booster menyebabkan efek samping mematikan", ContextProfile{
		Archetype:  "health_rumor",
		Confidence: 0.83,
	})
	foundHealth := false
	for _, q := range healthQueries {
		if strings.Contains(strings.ToLower(q), "kemenkes") || strings.Contains(strings.ToLower(q), "bpom") {
			foundHealth = true
			break
		}
	}
	if !foundHealth {
		t.Fatalf("expected health_rumor archetype to include kemenkes/bpom query, got %v", healthQueries)
	}
}

func TestFuseVerdictWithContextProfile(t *testing.T) {
	verdict, category, _, negScore, shortCircuit, _, _, pathways, _, _, safeHint := FuseVerdict(
		0.12,
		0.86,
		0.35,
		"Skipped",
		"Terdeteksi indikator kuat phishing.",
		[]string{"Hadiah uang tunai Rp 50 juta"},
		[]models.SourceEvidence{},
		[]string{"https://example.com/hadiah"},
		nil,
		ContextProfile{Archetype: "prize_scam", Confidence: 0.86},
	)
	if category != "phishing" || !shortCircuit {
		t.Fatalf("expected phishing short-circuit, got verdict=%q category=%q shortCircuit=%v", verdict, category, shortCircuit)
	}
	if negScore < 85.0 {
		t.Fatalf("expected negative score >= 85, got %.1f", negScore)
	}
	if safeHint == "" || !pathways.PathwayC.Skipped {
		t.Fatalf("expected safeActionHint and skipped pathwayC")
	}
}
