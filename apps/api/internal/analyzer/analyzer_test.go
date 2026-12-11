package analyzer

import (
	"slices"
	"testing"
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
