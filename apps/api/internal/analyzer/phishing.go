package analyzer

import (
	"math"
	"net"
	"net/url"
	"regexp"
	"strings"
)

var (
	urlRegex = regexp.MustCompile(`(?i)https?://[^\s<>"')]+`)

	urgencyRegex = regexp.MustCompile(`(?i)(segera|blokir|dibekukan|beku|hadiah|memenangkan|pemenang|transfer|otp|pin|verifikasi akun|aktivasi ulang|aktivasi|saldo|undian|klaim sekarang|cair hari ini|kuota habis|darurat|batas waktu|24 jam|klik link|tautan berikut|apk|hubungi nomor|biaya admin|kode pemenang|pindai qr|scan qr)`)

	prizeLureRegex   = regexp.MustCompile(`(?i)(memenangkan hadiah|pemenang undian|hadiah uang tunai|hadiah sebesar|dana tunai|bantuan dana tunai|cek tunai|rekening diblokir|rekening anda dibekukan|rekening dibekukan|akun diblokir|akun dibekukan)`)
	contactLureRegex = regexp.MustCompile(`(?i)(hubungi nomor|hubungi wa|whatsapp|no\.?\s*telp|kode unik|kode pin|biaya administrasi|transfer ke|klik tautan|klik link|pindai qr|scan qr|aktivasi ulang|daftar cepat)`)

	suspiciousTLDs = []string{
		".xyz", ".top", ".buzz", ".click", ".loan", ".tk", ".ml", ".ga", ".cf", ".gq", ".icu", ".vip", ".club", ".online", ".site", ".pw", ".example",
	}

	suspiciousDomainTokens = regexp.MustCompile(`(?i)(login|klaim|bansos|bank|hadiah|dana|promo|verifikasi|undian|rekening|aktivasi|kuota|bantuan|daftar|cpns|pajak|subsidi|jht|bpjs|pertamina|rekrutmen|etilang|tilang|blt)`)

	urlShorteners = map[string]bool{
		"bit.ly":      true,
		"tinyurl.com": true,
		"t.co":        true,
		"s.id":        true,
		"cutt.ly":     true,
		"rb.gy":       true,
		"is.gd":       true,
	}
)

func ExtractURLs(text string) []string {
	matches := urlRegex.FindAllString(text, -1)
	return UniqueStrings(matches)
}

func UniqueStrings(items []string) []string {
	seen := make(map[string]bool, len(items))
	out := make([]string, 0, len(items))
	for _, it := range items {
		trimmed := strings.TrimSpace(it)
		if trimmed != "" && !seen[trimmed] {
			seen[trimmed] = true
			out = append(out, trimmed)
		}
	}
	return out
}

func ScoreURLsRisk(urls []string) float64 {
	if len(urls) == 0 {
		return 0.0
	}
	maxRisk := 0.0
	for _, rawURL := range urls {
		risk := 0.1
		parsed, err := url.Parse(rawURL)
		host := ""
		if err == nil {
			host = strings.ToLower(parsed.Hostname())
		}
		if net.ParseIP(host) != nil {
			risk += 0.75
		}
		for _, tld := range suspiciousTLDs {
			if strings.HasSuffix(host, tld) {
				risk += 0.5
				break
			}
		}
		if urlShorteners[host] {
			risk += 0.35
		}
		if strings.HasSuffix(strings.ToLower(rawURL), ".apk") {
			risk += 0.85
		}
		if strings.Contains(rawURL, "@") || strings.Count(host, "-") >= 3 {
			risk += 0.4
		} else if strings.Count(host, "-") >= 2 && suspiciousDomainTokens.MatchString(host) {
			risk += 0.35
		} else if suspiciousDomainTokens.MatchString(host) && !strings.HasSuffix(host, ".go.id") && !strings.HasSuffix(host, ".ac.id") {
			risk += 0.25
		}
		if risk > 1.0 {
			risk = 1.0
		}
		if risk > maxRisk {
			maxRisk = risk
		}
	}
	return round4(maxRisk)
}

func ScoreLexicalPhishing(text string, urls []string) float64 {
	urlScore := ScoreURLsRisk(urls)
	matches := urgencyRegex.FindAllString(text, -1)
	lexicalScore := math.Min(float64(len(matches))*0.22, 0.92)

	hasPrizeOrBlock := prizeLureRegex.MatchString(text)
	hasContactOrAction := contactLureRegex.MatchString(text)
	if hasPrizeOrBlock && hasContactOrAction {
		if lexicalScore < 0.88 {
			lexicalScore = 0.88
		}
	} else if hasPrizeOrBlock {
		if lexicalScore < 0.72 {
			lexicalScore = 0.72
		}
	}

	combined := math.Max(urlScore, lexicalScore)
	if urlScore >= 0.45 && lexicalScore >= 0.40 {
		combined = math.Min(math.Max(urlScore, lexicalScore)+0.25, 0.98)
	}
	return round4(math.Min(combined, 1.0))
}

func ApplyContextToPhishing(baseProb float64, profile ContextProfile, urls []string) float64 {
	prob := baseProb
	urlRisk := ScoreURLsRisk(urls)

	switch profile.Archetype {
	case "phishing_lure", "prize_scam":
		if profile.Confidence >= 0.78 && len(urls) > 0 {
			if prob < 0.86 {
				prob = 0.86
			}
		} else if profile.Confidence >= 0.75 && (len(urls) > 0 || baseProb >= 0.40) {
			if prob < 0.72 {
				prob = 0.72
			}
		} else if profile.Confidence >= 0.71 && baseProb >= 0.25 {
			prob = math.Min(prob+0.15, 0.68)
		}
	case "official_info":
		if profile.Confidence >= 0.74 && urlRisk <= 0.15 && prob > 0.30 {
			prob = 0.30
		}
	}

	return round4(math.Min(math.Max(prob, 0.0), 1.0))
}

func round4(v float64) float64 {
	return math.Round(v*10000) / 10000
}

func round1(v float64) float64 {
	return math.Round(v*10) / 10
}
