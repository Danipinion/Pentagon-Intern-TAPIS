package analyzer

import (
	"math"
	"regexp"
	"sort"
	"strings"
	"unicode"
)

var (
	sensationalRegex  = regexp.MustCompile(`(?i)(viralkan|sebarkan|terbongkar|mengejutkan|rahasia besar|konspirasi|waspada|bahaya mematikan|100% terbukti|jangan diam)`)
	factualRegex      = regexp.MustCompile(`(?i)(\b\d{1,4}([.,]\d+)?%?\b|\b(rp|usd|juta|miliar|triliun|tahun|januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|kementerian|pemerintah|who|bpom|komdigi|polri|bank|ktp|ikd|bpjs|biaya|tarif|gratis|pajak|subsidi|bansos)\b)`)
	policyTopicRegex  = regexp.MustCompile(`(?i)\b(ktp|ikd|e-ktp|dukcapil|biaya|tarif|gratis|subsidi|bansos|pajak|vaksin|kemensos|komdigi|bpom|ojk|pln|kip)\b`)
	threatBoilerRegex = regexp.MustCompile(`(?i)(dinonaktifkan|diblokir|24 jam|segera mendaftar|segera hubungi|klik link|tautan berikut)`)
	sentenceSplitRe   = regexp.MustCompile(`[.!?]+\s+`)

	ocrFixPairs = [][2]string{
		{"KTPDIGITAL", "KTP digital"},
		{"DIKENAKANBIAYA", "dikenakan biaya"},
		{"MULAIDESEMBER", "mulai Desember "},
		{"PENGUMUMANRESMI", "pengumuman resmi "},
		{"BREAKINGNEWS", "breaking news "},
		{"AKTIVASIKTP", "aktivasi KTP "},
		{"BIAYAADMIN", "biaya admin "},
	}
	ocrRpGlueRe          = regexp.MustCompile(`(?i)\bRP(\d)`)
	ocrLetterDigitGlueRe = regexp.MustCompile(`([A-Za-z]{3,})(\d{2,4})\b`)
)

func normalizeOCRText(text string) string {
	out := text
	for _, pair := range ocrFixPairs {
		re := regexp.MustCompile(`(?i)` + pair[0])
		out = re.ReplaceAllString(out, pair[1])
	}
	out = ocrRpGlueRe.ReplaceAllString(out, "Rp $1")
	out = ocrLetterDigitGlueRe.ReplaceAllString(out, "$1 $2")
	return out
}

func ComputeLinguisticAnomaly(text string) float64 {
	trimmed := strings.TrimSpace(text)
	if trimmed == "" {
		return 0.0
	}
	upperCount := 0
	totalChars := 0
	for _, r := range trimmed {
		totalChars++
		if unicode.IsUpper(r) {
			upperCount++
		}
	}
	if totalChars == 0 {
		totalChars = 1
	}
	capsRatio := float64(upperCount) / float64(totalChars)
	exclamations := strings.Count(trimmed, "!")
	sensationalHits := len(sensationalRegex.FindAllString(trimmed, -1))

	score := math.Min(capsRatio*2.5, 0.35) +
		math.Min(float64(exclamations)*0.08, 0.30) +
		math.Min(float64(sensationalHits)*0.20, 0.50)

	return round4(math.Min(score, 1.0))
}

func ExtractCheckworthyClaims(text string, maxClaims int) ([]string, float64) {
	anomaly := ComputeLinguisticAnomaly(text)
	normalized := normalizeOCRText(text)
	cleanText := strings.Join(strings.Fields(normalized), " ")
	if cleanText == "" {
		return []string{}, 0.0
	}

	rawParts := sentenceSplitRe.Split(cleanText, -1)
	var candidates []string
	for _, part := range rawParts {
		s := strings.TrimSpace(part)
		if len(strings.Fields(s)) >= 5 {
			candidates = append(candidates, s)
		}
	}

	if len(candidates) == 0 {
		if len(strings.Fields(cleanText)) >= 4 {
			limit := len(cleanText)
			if limit > 240 {
				limit = 240
			}
			return []string{cleanText[:limit]}, anomaly
		}
		return []string{}, anomaly
	}

	type scored struct {
		priority int
		markers  int
		length   int
		sent     string
	}
	items := make([]scored, 0, len(candidates))
	for _, c := range candidates {
		markers := len(factualRegex.FindAllString(c, -1))
		topicHits := len(policyTopicRegex.FindAllString(c, -1))
		threatHits := len(threatBoilerRegex.FindAllString(c, -1))
		priority := markers + (topicHits * 3) - (threatHits * 2)
		items = append(items, scored{
			priority: priority,
			markers:  markers,
			length:   len(c),
			sent:     c,
		})
	}

	sort.SliceStable(items, func(i, j int) bool {
		if items[i].priority != items[j].priority {
			return items[i].priority > items[j].priority
		}
		if items[i].markers != items[j].markers {
			return items[i].markers > items[j].markers
		}
		return items[i].length > items[j].length
	})

	var selected []string
	for _, it := range items {
		if it.markers > 0 {
			selected = append(selected, it.sent)
			if len(selected) >= maxClaims {
				break
			}
		}
	}
	if len(selected) == 0 && len(items) > 0 {
		selected = append(selected, items[0].sent)
	}
	return selected, anomaly
}
