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
		{
			name:    "BI Relief Fund XYZ Phishing",
			text:    "Bank Indonesia membuka pendaftaran dana bantuan pemulihan ekonomi Rp 5.000.000. Daftar segera melalui tautan resmi berikut.",
			urls:    []string{"http://daftar-bantuan-bi.xyz/form"},
			minProb: 0.85,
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

	linklessNews := ApplyContextToPhishing(0.18, ContextProfile{
		Archetype:  "phishing_lure",
		Confidence: 0.76,
	}, nil)
	if linklessNews >= 0.70 {
		t.Fatalf("expected linkless low-lexical text not to jump to phishing >= 0.70, got %.4f", linklessNews)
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

func TestAllCapsOCRHeadlineMergesAndPreservesKeywords(t *testing.T) {
	segments := []TextSegment{
		{Source: "user_text", Text: "Cek kebenaran gambar ini"},
		{Source: "ocr_text", Text: "BREAKING NEWS\n18 SISWA TEWAS\nOLEH TNI DI PAPUA\n@beritaviral_id"},
	}

	claims, _, _ := ExtractCheckworthyClaimsFromSegments(segments, "", 3, nil)
	if len(claims) == 0 {
		t.Fatalf("expected extracted claim from wrapped all-caps OCR, got 0")
	}
	if claims[0] != "18 SISWA TEWAS OLEH TNI DI PAPUA" {
		t.Fatalf("expected merged headline %q, got %q", "18 SISWA TEWAS OLEH TNI DI PAPUA", claims[0])
	}

	kw := extractCoreKeywords(claims[0])
	if len(kw) < 2 || kw[0] != "TNI" || kw[1] != "PAPUA" {
		t.Fatalf("expected [TNI PAPUA ...] ahead of generic uppercase words, got %v", kw)
	}
}

func TestGluedAllCapsOCRHeadlineSplitsAndMerges(t *testing.T) {
	segments := []TextSegment{
		{Source: "user_text", Text: "Tolong cek kebenaran berita di gambar ini"},
		{Source: "ocr_text", Text: "BERITA\nSATU\n18MAHASISWAPAPUATEWASDI\nKENDARI"},
	}

	claims, _, _ := ExtractCheckworthyClaimsFromSegments(segments, "", 3, nil)
	if len(claims) == 0 {
		t.Fatalf("expected extracted claim from glued all-caps OCR, got 0")
	}
	if claims[0] != "18 MAHASISWA PAPUA TEWAS DI KENDARI" {
		t.Fatalf("expected %q, got %q", "18 MAHASISWA PAPUA TEWAS DI KENDARI", claims[0])
	}
}

func TestCasualChatterSkipsFactCheckExtraction(t *testing.T) {
	claims, _ := ExtractCheckworthyClaims("Dari tadi siang mendung terus tapi belum turun hujan juga, anginnya lumayan kencang.", 3)
	if len(claims) != 0 {
		t.Fatalf("expected 0 checkworthy claims for casual weather chatter, got %v", claims)
	}
}

func TestDebunkHeadlineRequiresMultipleKeywords(t *testing.T) {
	essay := "Perubahan iklim global merupakan tantangan kompleks yang memerlukan sinergi kebijakan pemerintah."
	essayKw := extractCoreKeywords(essay)
	if debunkHeadlineMatchesClaimSemantic("[DISINFORMASI] Program Donasi Daging Manusia untuk Atasi Perubahan Iklim - Kementerian Komunikasi dan Digital", essay, essayKw, nil) {
		t.Fatalf("expected unrelated debunk headline with low overlap not to trigger shortcut")
	}

	meteor := "Meteor besar jatuh di wilayah Indonesia pada tanggal 7 Mei 2022 dan menimbulkan ledakan keras."
	if headlineOverlapRatio("Tidak Benar, Meteor Jatuh di Lampung Utara - Tirto.id", meteor) < 0.40 {
		t.Fatalf("expected matching meteor debunk headline to pass overlap ratio >= 0.40")
	}

	papua := "18 MAHASISWA PAPUA TEWAS DI KENDARI"
	papuaKw := extractCoreKeywords(papua)
	if !debunkHeadlineMatchesClaimSemantic("[SALAH] 18 Mahasiswa Papua Tewas Dalam Insiden Ricuh di Kendari - TurnBackHoax", papua, papuaKw, nil) {
		t.Fatalf("expected matching debunk headline to trigger shortcut")
	}
}
