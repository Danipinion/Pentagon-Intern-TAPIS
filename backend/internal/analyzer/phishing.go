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

	urgencyRegex = regexp.MustCompile(`(?i)(segera|blokir|hadiah|memenangkan|pemenang|transfer|otp|pin|verifikasi akun|saldo|undian|klaim sekarang|darurat|batas waktu|24 jam|klik link|tautan berikut|apk|hubungi nomor|biaya admin|kode pemenang)`)

	prizeLureRegex   = regexp.MustCompile(`(?i)(memenangkan hadiah|pemenang undian|hadiah uang tunai|hadiah sebesar|dana tunai|bantuan dana tunai|cek tunai|rekening diblokir|akun diblokir)`)
	contactLureRegex = regexp.MustCompile(`(?i)(hubungi nomor|hubungi wa|whatsapp|no\.?\s*telp|kode unik|kode pin|biaya administrasi|transfer ke|klik tautan|klik link)`)

	suspiciousTLDs = []string{
		".xyz", ".top", ".buzz", ".click", ".loan", ".tk", ".ml", ".ga", ".cf", ".gq", ".icu", ".vip",
	}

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
	return round4(math.Min(combined, 1.0))
}

func round4(v float64) float64 {
	return math.Round(v*10000) / 10000
}

func round1(v float64) float64 {
	return math.Round(v*10) / 10
}
