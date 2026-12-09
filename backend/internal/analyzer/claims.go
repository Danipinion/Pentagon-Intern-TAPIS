package analyzer

import (
	"math"
	"regexp"
	"sort"
	"strings"
	"unicode"
)

var (
	sensationalRegex = regexp.MustCompile(`(?i)(viralkan|sebarkan|terbongkar|mengejutkan|rahasia besar|konspirasi|waspada|bahaya mematikan|100% terbukti|jangan diam)`)
	factualRegex     = regexp.MustCompile(`(?i)(\b\d{1,4}([.,]\d+)?%?\b|\b(rp|usd|juta|miliar|triliun|tahun|januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|kementerian|pemerintah|who|bpom|komdigi|polri|bank|ktp|bpjs)\b)`)
	sentenceSplitRe  = regexp.MustCompile(`[.!?]+\s+`)
)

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
	cleanText := strings.Join(strings.Fields(text), " ")
	if cleanText == "" {
		return []string{}, 0.0
	}

	anomaly := ComputeLinguisticAnomaly(cleanText)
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
		markers int
		length  int
		sent    string
	}
	items := make([]scored, 0, len(candidates))
	for _, c := range candidates {
		hits := len(factualRegex.FindAllString(c, -1))
		items = append(items, scored{markers: hits, length: len(c), sent: c})
	}

	sort.SliceStable(items, func(i, j int) bool {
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
