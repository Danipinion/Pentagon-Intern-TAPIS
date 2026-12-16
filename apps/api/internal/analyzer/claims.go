package analyzer

import (
	"math"
	"regexp"
	"sort"
	"strings"
	"unicode"

	"tapis-backend/internal/worker"
)

type TextSegment struct {
	Source string
	Text   string
}

type ContextProfile struct {
	Archetype    string
	Confidence   float64
	ClusterCount int
}

type contextAnchor struct {
	archetype string
	text      string
}

var (
	sensationalRegex  = regexp.MustCompile(`(?i)(viralkan|sebarkan|terbongkar|mengejutkan|rahasia besar|konspirasi|waspada|bahaya mematikan|100% terbukti|jangan diam)`)
	factualRegex      = regexp.MustCompile(`(?i)(\b\d{1,4}([.,]\d+)?%?\b|\b(rp|usd|juta|miliar|triliun|tahun|januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|kementerian|pemerintah|who|bpom|komdigi|polri|tni|bank|ktp|ikd|bpjs|biaya|tarif|gratis|pajak|subsidi|bansos|tewas|meninggal|korban|papua|presiden|menteri|berbahaya|mematikan|dilarang|virus|racun|kanker|radiasi|gempa|tsunami|banjir|gunung|meteor|mengundurkan|mundur|ditangkap|tersangka)\b)`)
	policyTopicRegex  = regexp.MustCompile(`(?i)\b(ktp|ikd|e-ktp|dukcapil|biaya|tarif|gratis|subsidi|bansos|pajak|vaksin|kemensos|komdigi|bpom|ojk|pln|kip)\b`)
	threatBoilerRegex = regexp.MustCompile(`(?i)(dinonaktifkan|diblokir|24 jam|segera mendaftar|segera hubungi|klik link|tautan berikut)`)
	userWrapperRegex  = regexp.MustCompile(`(?i)^(cek|tolong cek|verifikasi|uji ulang|benarkah|apakah benar|ini hoaks|bantu cek)\b`)
	bannerLabelRegex  = regexp.MustCompile(`(?i)^(breaking news|pengumuman resmi|perhatian|info terkini|kabar terkini|berita terkini|hoaks|cek fakta|waspada|penting|urgent)[\s:!-]*$`)
	captionMetaRegex  = regexp.MustCompile(`(?i)^(@\w+|#\w+|sumber\s*:|foto\s*:|dok\s*:|editor\s*:|reporter\s*:)`)
	sentenceSplitRe   = regexp.MustCompile(`[.!?]+\s+`)
	lineSplitRe       = regexp.MustCompile(`\r?\n+`)
	bulletPrefixRe    = regexp.MustCompile(`^(\d+[.)]|[-*•])\s+`)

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
	ocrDigitLetterGlueRe = regexp.MustCompile(`\b(\d{1,4})([A-Za-z]{3,})`)
	ocrAlphaTokenRe      = regexp.MustCompile(`[A-Za-z]{10,}`)

	ocrSplitVocab = map[string]bool{
		"aktivasi": true, "anda": true, "anak": true, "bantuan": true, "bayar": true,
		"berita": true, "berbayar": true, "bersama": true, "biaya": true, "bisa": true,
		"breaking": true, "bulan": true, "dari": true, "daftar": true, "dana": true,
		"desember": true, "di": true, "dikenakan": true, "digital": true, "dinonaktifkan": true,
		"dpr": true, "dukcapil": true, "gratis": true, "hari": true, "hoaks": true,
		"ini": true, "itu": true, "jakarta": true, "juta": true, "ke": true,
		"kendari": true, "komisi": true, "korban": true, "ktp": true, "kuota": true,
		"layanan": true, "mahasiswa": true, "maju": true, "masyarakat": true, "meninggal": true,
		"mulai": true, "news": true, "oleh": true, "pada": true, "papua": true,
		"pemerintah": true, "pendaftaran": true, "pengumuman": true, "perbankan": true, "pimpinan": true,
		"polri": true, "resmi": true, "saatnya": true, "segera": true, "siswa": true,
		"subsidi": true, "tahun": true, "tarif": true, "tewas": true, "tidak": true,
		"tni": true, "tunai": true, "untuk": true, "warga": true, "yang": true,
	}

	indonesianContextAnchors = []contextAnchor{
		{archetype: "phishing_lure", text: "Segera verifikasi akun perbankan atau rekening akan diblokir permanen dalam 24 jam melalui tautan."},
		{archetype: "phishing_lure", text: "Pindai kode QR atau unduh file aplikasi APK untuk aktivasi ulang layanan nasabah."},
		{archetype: "gov_policy_hoax", text: "Pemerintah mewajibkan warga membayar biaya administrasi aktivasi KTP digital atau pendaftaran bansos."},
		{archetype: "gov_policy_hoax", text: "Pengumuman resmi pencairan bantuan dana tunai subsidi pemerintah untuk seluruh pemegang NIK."},
		{archetype: "prize_scam", text: "Selamat Anda terpilih sebagai pemenang hadiah undian uang tunai jutaan rupiah segera hubungi nomor resmi."},
		{archetype: "health_rumor", text: "Peringatan bahaya mematikan makanan obat atau vaksin tertentu yang dirahasiakan dan harus segera disebarkan."},
		{archetype: "official_info", text: "Pengumuman resmi jadwal pendaftaran seleksi atau layanan publik melalui portal resmi pemerintah."},
	}
)

func splitGluedAlphaToken(tok string) string {
	low := strings.ToLower(tok)
	if ocrSplitVocab[low] {
		return tok
	}
	n := len(low)
	dp := make([]int, n+1)
	prev := make([]int, n+1)
	for i := 1; i <= n; i++ {
		dp[i] = -1
		prev[i] = -1
	}
	for i := 0; i < n; i++ {
		if dp[i] < 0 {
			continue
		}
		for j := i + 2; j <= n; j++ {
			w := low[i:j]
			if ocrSplitVocab[w] {
				score := dp[i] + len(w)*len(w)
				if score > dp[j] {
					dp[j] = score
					prev[j] = i
				}
			}
		}
	}
	if dp[n] < 0 {
		return tok
	}
	var parts []string
	for cur := n; cur > 0; cur = prev[cur] {
		p := prev[cur]
		parts = append(parts, tok[p:cur])
	}
	if len(parts) < 2 {
		return tok
	}
	for l, r := 0, len(parts)-1; l < r; l, r = l+1, r-1 {
		parts[l], parts[r] = parts[r], parts[l]
	}
	return strings.Join(parts, " ")
}

func normalizeOCRText(text string) string {
	out := text
	for _, pair := range ocrFixPairs {
		re := regexp.MustCompile(`(?i)` + pair[0])
		out = re.ReplaceAllString(out, pair[1])
	}
	out = ocrRpGlueRe.ReplaceAllString(out, "Rp $1")
	out = ocrLetterDigitGlueRe.ReplaceAllString(out, "$1 $2")
	out = ocrDigitLetterGlueRe.ReplaceAllString(out, "$1 $2")
	out = ocrAlphaTokenRe.ReplaceAllStringFunc(out, splitGluedAlphaToken)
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

func cosineSimilarity(a, b []float64) float64 {
	if len(a) == 0 || len(a) != len(b) {
		return 0.0
	}
	var dot float64
	for i := range a {
		dot += a[i] * b[i]
	}
	return dot
}

func isAllUpperLine(line string) bool {
	hasAlpha := false
	for _, r := range line {
		if unicode.IsLetter(r) {
			hasAlpha = true
			if !unicode.IsUpper(r) {
				return false
			}
		}
	}
	return hasAlpha
}

func isShortBannerLine(line string) bool {
	trimmed := strings.TrimSpace(line)
	if bannerLabelRegex.MatchString(trimmed) {
		return true
	}
	if len(trimmed) > 16 {
		return false
	}
	words := strings.Fields(trimmed)
	if len(words) == 0 || len(words) > 2 {
		return false
	}
	return isAllUpperLine(trimmed)
}

func mergeWrappedLines(lines []string) []string {
	var blocks []string
	var current string

	flush := func() {
		if strings.TrimSpace(current) != "" {
			blocks = append(blocks, strings.TrimSpace(current))
			current = ""
		}
	}

	for _, raw := range lines {
		line := strings.Join(strings.Fields(raw), " ")
		if line == "" {
			flush()
			continue
		}
		if captionMetaRegex.MatchString(line) {
			flush()
			continue
		}
		if current == "" {
			current = line
			if strings.HasSuffix(line, ".") || strings.HasSuffix(line, "!") || strings.HasSuffix(line, "?") || isShortBannerLine(line) {
				flush()
			}
			continue
		}

		if bulletPrefixRe.MatchString(line) || (isShortBannerLine(line) && !(isAllUpperLine(current) && isAllUpperLine(line) && !bannerLabelRegex.MatchString(line))) {
			flush()
			current = line
			if isShortBannerLine(line) {
				flush()
			}
			continue
		}

		currentUpper := isAllUpperLine(current)
		lineUpper := isAllUpperLine(line)
		if !currentUpper && lineUpper {
			flush()
			current = line
			continue
		}

		current += " " + line
		if strings.HasSuffix(line, ".") || strings.HasSuffix(line, "!") || strings.HasSuffix(line, "?") {
			flush()
		}
	}
	flush()
	return blocks
}

func splitSegmentUnits(seg TextSegment) []string {
	normalized := normalizeOCRText(seg.Text)
	lines := lineSplitRe.Split(normalized, -1)
	if seg.Source == "ocr_text" {
		lines = mergeWrappedLines(lines)
	}
	var units []string
	for _, line := range lines {
		cleanedLine := strings.Join(strings.Fields(line), " ")
		if cleanedLine == "" {
			continue
		}
		parts := sentenceSplitRe.Split(cleanedLine, -1)
		for _, part := range parts {
			s := strings.TrimSpace(part)
			if len(strings.Fields(s)) >= 4 {
				units = append(units, s)
			}
		}
	}
	return units
}

func ExtractCheckworthyClaims(text string, maxClaims int) ([]string, float64) {
	claims, anomaly, _ := ExtractCheckworthyClaimsFromSegments(
		[]TextSegment{{Source: "raw_text", Text: text}},
		"",
		maxClaims,
		nil,
	)
	return claims, anomaly
}

func hasMidSentenceProperNoun(sent string) bool {
	words := strings.Fields(sent)
	for i := 1; i < len(words); i++ {
		w := strings.Trim(words[i], ".,!?;:\"'()[]{}")
		if len(w) < 2 {
			continue
		}
		r := rune(w[0])
		if unicode.IsUpper(r) {
			return true
		}
	}
	return false
}

func ExtractCheckworthyClaimsFromSegments(
	segments []TextSegment,
	userPrompt string,
	maxClaims int,
	ml *worker.MLWorker,
) ([]string, float64, ContextProfile) {
	var allRaw []string
	hasMediaText := false
	for _, seg := range segments {
		if strings.TrimSpace(seg.Text) != "" {
			allRaw = append(allRaw, strings.TrimSpace(seg.Text))
			if seg.Source == "pdf_text" || seg.Source == "ocr_text" || seg.Source == "transcript_text" {
				hasMediaText = true
			}
		}
	}
	joinedForAnomaly := strings.Join(allRaw, "\n")
	anomaly := ComputeLinguisticAnomaly(joinedForAnomaly)
	if strings.TrimSpace(joinedForAnomaly) == "" {
		return []string{}, 0.0, ContextProfile{Archetype: "general", ClusterCount: 0}
	}

	var candidates []TextSegment
	for _, seg := range segments {
		if hasMediaText && seg.Source == "user_text" {
			trimmed := strings.TrimSpace(seg.Text)
			if len(strings.Fields(trimmed)) <= 10 || userWrapperRegex.MatchString(trimmed) {
				continue
			}
		}
		for _, unit := range splitSegmentUnits(seg) {
			candidates = append(candidates, TextSegment{Source: seg.Source, Text: unit})
		}
	}

	if len(candidates) == 0 {
		for _, seg := range segments {
			for _, unit := range splitSegmentUnits(seg) {
				candidates = append(candidates, TextSegment{Source: seg.Source, Text: unit})
			}
		}
	}

	if len(candidates) == 0 {
		fallback := strings.Join(strings.Fields(normalizeOCRText(joinedForAnomaly)), " ")
		if len(strings.Fields(fallback)) >= 4 {
			if len(fallback) > 240 {
				fallback = fallback[:240]
			}
			return []string{fallback}, anomaly, ContextProfile{Archetype: "general", ClusterCount: 1}
		}
		return []string{}, anomaly, ContextProfile{Archetype: "general", ClusterCount: 0}
	}

	profile := ContextProfile{Archetype: "general", ClusterCount: len(candidates)}
	groupedTexts := make([]string, len(candidates))
	for i, c := range candidates {
		groupedTexts[i] = c.Text
	}

	if ml != nil && len(candidates) > 0 {
		batchTexts := make([]string, 0, len(candidates)+len(indonesianContextAnchors))
		for _, c := range candidates {
			batchTexts = append(batchTexts, c.Text)
		}
		for _, anc := range indonesianContextAnchors {
			batchTexts = append(batchTexts, anc.text)
		}

		if vecs, err := ml.EmbedTexts(batchTexts, false); err == nil && len(vecs) == len(batchTexts) {
			sentVecs := vecs[:len(candidates)]
			anchorVecs := vecs[len(candidates):]

			bestArch := "general"
			bestSim := 0.0
			for _, sv := range sentVecs {
				for aIdx, av := range anchorVecs {
					sim := cosineSimilarity(sv, av)
					if sim > bestSim {
						bestSim = sim
						bestArch = indonesianContextAnchors[aIdx].archetype
					}
				}
			}
			if bestSim >= 0.71 {
				profile.Archetype = bestArch
				profile.Confidence = round4(bestSim)
			}

			if len(candidates) > 1 {
				used := make([]bool, len(candidates))
				var clusters []string
				for i := 0; i < len(candidates); i++ {
					if used[i] {
						continue
					}
					used[i] = true
					group := []string{candidates[i].Text}
					for j := i + 1; j < len(candidates); j++ {
						if used[j] || candidates[i].Source != candidates[j].Source {
							continue
						}
						if cosineSimilarity(sentVecs[i], sentVecs[j]) >= 0.80 {
							used[j] = true
							group = append(group, candidates[j].Text)
						}
					}
					merged := strings.Join(group, ". ")
					if len(merged) > 360 {
						merged = merged[:360]
					}
					clusters = append(clusters, merged)
				}
				if len(clusters) > 0 {
					groupedTexts = clusters
					profile.ClusterCount = len(clusters)
				}
			}
		}
	}

	type scored struct {
		priority int
		markers  int
		length   int
		sent     string
	}
	items := make([]scored, 0, len(groupedTexts))
	for _, c := range groupedTexts {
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
		for _, it := range items {
			if hasMidSentenceProperNoun(it.sent) || policyTopicRegex.MatchString(it.sent) {
				selected = append(selected, it.sent)
				if len(selected) >= maxClaims {
					break
				}
			}
		}
	}
	return selected, anomaly, profile
}
