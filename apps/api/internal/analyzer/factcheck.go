package analyzer

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"encoding/xml"
	"fmt"
	"html"
	"io"
	"net"
	"net/http"
	"net/url"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"
	"unicode"

	"tapis-backend/internal/models"
	"tapis-backend/internal/worker"
)

var (
	blockedDomains = []string{
		"facebook.com", "instagram.com", "tiktok.com", "x.com", "twitter.com",
		"youtube.com", "pinterest.com", "linkedin.com", "duckduckgo.com", "bing.com",
		"support.apple.com", "support.google.com", "support.microsoft.com", "support.mozilla.org",
		"play.google.com", "apps.apple.com", "wikipedia.org", "babla.co.id", "bab.la", "kbbi.web.id",
	}

	stopwords = map[string]bool{
		"yang": true, "dan": true, "di": true, "ke": true, "dari": true, "pada": true, "untuk": true, "dengan": true, "adalah": true,
		"oleh": true, "saat": true, "kini": true, "baru": true, "lama": true, "atas": true, "antara": true, "menurut": true, "terkait": true, "soal": true,
		"ini": true, "itu": true, "bahwa": true, "mulai": true, "seluruh": true, "warga": true, "wajib": true, "secara": true,
		"melalui": true, "resmi": true, "mengumumkan": true, "sebesar": true, "tahun": true, "bulan": true, "hari": true,
		"akan": true, "telah": true, "sudah": true, "bisa": true, "dapat": true, "harus": true, "dalam": true, "atau": true,
		"anda": true, "saya": true, "kami": true, "kita": true, "mereka": true, "dia": true, "beliau": true,
		"juta": true, "ribu": true, "miliar": true, "triliun": true, "rupiah": true, "rp": true,
		"indonesia": true, "pemerintah": true, "pendaftaran": true, "transfer": true, "pribadi": true, "aktivasi": true,
		"mewajibkan": true, "membayar": true, "dikenakan": true, "berlaku": true, "terbaru": true, "masyarakat": true,
		"januari": true, "februari": true, "maret": true, "april": true, "mei": true, "juni": true, "juli": true,
		"agustus": true, "september": true, "oktober": true, "november": true, "desember": true,
		"online": true, "cara": true, "info": true, "berita": true, "nomor": true, "pengambilan": true, "segera": true, "hubungi": true,
		"breaking": true, "news": true, "pengumuman": true, "dinonaktifkan": true, "diblokir": true, "layanan": true, "perbankan": true,
		"mendaftar": true, "daftar": true, "cepat": true, "klik": true, "tautan": true, "link": true,
		"sebelum": true, "kuota": true, "habis": true, "berikut": true, "https": true, "http": true,
		"www": true, "xyz": true, "com": true, "pindai": true, "lampiran": true,
		"buka": true, "perhatian": true, "sementara": true, "ulang": true, "tidak": true, "jam": true,
		"apakah": true, "benarkah": true, "bagaimana": true, "mengapa": true, "siapa": true, "dimana": true, "kapan": true,
		"tolong": true, "bantu": true, "gambar": true, "foto": true, "video": true,
		"program": true, "kementerian": true, "komunikasi": true, "cek": true,
	}

	knownRegions = map[string]bool{
		"papua": true, "jakarta": true, "aceh": true, "bali": true, "jawa": true,
		"sumatra": true, "sumatera": true, "kalimantan": true, "sulawesi": true,
		"maluku": true, "ntt": true, "ntb": true, "gaza": true, "palestina": true,
		"israel": true, "rusia": true, "ukraina": true, "malaysia": true, "singapura": true,
	}

	agencyWords = map[string]bool{
		"komdigi": true, "kemkomdigi": true, "kominfo": true, "kemendikbud": true, "kemendikbudristek": true,
		"kemdiktisaintek": true, "kemenkes": true, "kemensos": true, "kemenag": true, "kemenkeu": true,
		"dukcapil": true, "bpom": true, "ojk": true, "polri": true, "pln": true, "bpjs": true,
		"pertamina": true, "bri": true, "bni": true, "bca": true, "mandiri": true, "bsi": true,
	}

	topicWords = map[string]bool{
		"tarif": true, "berlangganan": true, "biaya": true, "vaksin": true, "bansos": true,
		"subsidi": true, "pajak": true, "gaji": true, "kuota": true, "beasiswa": true,
		"kuliah": true, "digital": true, "nik": true, "rekening": true, "saldo": true,
	}

	feeClaimRegex      = regexp.MustCompile(`(?i)\b(biaya|tarif|bayar|membayar|dikenakan|administrasi|rp)\b`)
	freePolicyRegex    = regexp.MustCompile(`(?i)\b(gratis|tidak dipungut biaya|tidak dikenakan biaya|tanpa biaya|bebas biaya|tidak berbayar|cuma-cuma)\b`)
	officialScheduleRe = regexp.MustCompile(`(?i)\b(daftar|jadwal|seleksi|pendaftaran|portal|layanan|tiket|pajak|spt|izin|pembukaan|kurikulum|program)\b`)
	debunkHeadlineRe   = regexp.MustCompile(`(?i)(\[salah\]|\[hoaks\]|\[cek fakta\]|\[disinformasi\]|\[penipuan\]|\[fitnah\]|\[misinformasi\]|\bhoaks\b|\bhoax\b|tidak benar|faktanya|disinformasi|penipuan|keliru|fitnah|bantah|membantah)`)
	titleTagRegex      = regexp.MustCompile(`(?is)<title[^>]*>(.*?)</title>`)
	blockTextRegex     = regexp.MustCompile(`(?is)<(p|h1|h2|h3|h4|li)[^>]*>(.*?)</(p|h1|h2|h3|h4|li)>`)
	htmlTagRegex       = regexp.MustCompile(`<[^>]+>`)
	scriptStyleRe      = regexp.MustCompile(`(?is)<(script|style|noscript|nav|header|footer)[^>]*>.*?</(script|style|noscript|nav|header|footer)>`)
	nonWordCleanRe     = regexp.MustCompile(`[^\p{L}\p{N}\s]+`)
	embeddedURLRe      = regexp.MustCompile(`https?://[A-Za-z0-9\-._~:/?#\[\]@!$&'()*+,;=%]+`)
	googleNewsDataAURe = regexp.MustCompile(`(?i)data-n-au="([^"]+)"`)
	ddgResultRe        = regexp.MustCompile(`(?is)<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>(.*?)</a>`)
	ddgSnippetRe       = regexp.MustCompile(`(?is)<a[^>]+class="result__snippet"[^>]*>(.*?)</a>|<div[^>]+class="result__snippet"[^>]*>(.*?)</div>`)
	bingResultBlockRe  = regexp.MustCompile(`(?is)<li[^>]+class="[^"]*\bb_algo\b[^"]*"[^>]*>(.*?)</li>`)
	bingAnchorRe       = regexp.MustCompile(`(?is)<h2[^>]*>.*?<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>`)
	bingCaptionRe      = regexp.MustCompile(`(?is)<div[^>]+class="[^"]*\bb_caption\b[^"]*"[^>]*>(.*?)</div>`)
)

type searchCandidate struct {
	Title   string
	URL     string
	Domain  string
	Snippet string
	Direct  bool
}

type rssFeed struct {
	Channel struct {
		Items []struct {
			Title       string `xml:"title"`
			Link        string `xml:"link"`
			Description string `xml:"description"`
			Source      struct {
				URL string `xml:"url,attr"`
			} `xml:"source"`
		} `xml:"item"`
	} `xml:"channel"`
}

func isMostlyUpperText(s string) bool {
	upper := 0
	total := 0
	for _, r := range s {
		if unicode.IsLetter(r) {
			total++
			if unicode.IsUpper(r) {
				upper++
			}
		}
	}
	return total > 0 && float64(upper)/float64(total) >= 0.80
}

func extractCoreKeywords(claim string) []string {
	noURLs := embeddedURLRe.ReplaceAllString(claim, " ")
	clean := nonWordCleanRe.ReplaceAllString(normalizeOCRText(noURLs), " ")
	mostlyUpper := isMostlyUpperText(clean)
	tokens := strings.Fields(clean)
	var acronyms, proper, topics, other, agencies []string

	for _, t := range tokens {
		low := strings.ToLower(t)
		if stopwords[low] || len(t) <= 2 || isAllDigits(t) {
			continue
		}
		if agencyWords[low] {
			agencies = append(agencies, t)
		} else if t == strings.ToUpper(t) && hasLetter(t) && (!mostlyUpper || len(t) <= 4) {
			acronyms = append(acronyms, t)
		} else if (!mostlyUpper && len(t) > 0 && unicode.IsUpper(rune(t[0]))) || knownRegions[low] {
			proper = append(proper, t)
		} else if topicWords[low] {
			topics = append(topics, t)
		} else {
			other = append(other, t)
		}
	}

	combined := append(append(append(append(acronyms, proper...), topics...), other...), agencies...)
	return UniqueStrings(combined)
}

func countKeywordHits(text string, keywords []string) (int, bool) {
	low := strings.ToLower(text)
	hits := 0
	hasPrimary := false
	for idx, kw := range keywords {
		if strings.Contains(low, strings.ToLower(kw)) {
			hits++
			if idx == 0 {
				hasPrimary = true
			}
		}
	}
	return hits, hasPrimary
}

func debunkHeadlineMatchesClaim(title string, keywords []string) bool {
	if !debunkHeadlineRe.MatchString(title) || len(keywords) == 0 {
		return false
	}
	required := 1
	if len(keywords) >= 4 {
		required = 3
	} else if len(keywords) >= 2 {
		required = 2
	}
	hits, _ := countKeywordHits(title, keywords)
	return hits >= required
}

func headlineOverlapRatio(title string, claim string) float64 {
	cleaned := debunkHeadlineRe.ReplaceAllString(title, " ")
	if idx := strings.LastIndex(cleaned, " - "); idx > 10 {
		cleaned = cleaned[:idx]
	}
	titleKw := extractCoreKeywords(cleaned)
	if len(titleKw) == 0 {
		return 0.0
	}
	lowClaim := strings.ToLower(claim)
	matched := 0
	for _, tk := range titleKw {
		if strings.Contains(lowClaim, strings.ToLower(tk)) {
			matched++
		}
	}
	return float64(matched) / float64(len(titleKw))
}

func debunkHeadlineMatchesClaimSemantic(title string, claim string, keywords []string, ml *worker.MLWorker) bool {
	if !debunkHeadlineRe.MatchString(title) || len(keywords) == 0 {
		return false
	}
	if headlineOverlapRatio(title, claim) < 0.40 {
		return false
	}
	if debunkHeadlineMatchesClaim(title, keywords) {
		return true
	}
	if ml == nil || len(keywords) < 2 {
		return false
	}
	hits, hasPrimary := countKeywordHits(title, keywords)
	if !hasPrimary || hits < 2 {
		return false
	}
	qVecs, err1 := ml.EmbedTexts([]string{claim}, true)
	pVecs, err2 := ml.EmbedTexts([]string{title}, false)
	if err1 != nil || err2 != nil || len(qVecs) == 0 || len(pVecs) == 0 {
		return false
	}
	return cosineSimilarity(qVecs[0], pVecs[0]) >= 0.85
}

func isAllDigits(s string) bool {
	for _, r := range s {
		if !unicode.IsDigit(r) {
			return false
		}
	}
	return len(s) > 0
}

func hasLetter(s string) bool {
	for _, r := range s {
		if unicode.IsLetter(r) {
			return true
		}
	}
	return false
}

func buildSearchQueries(claim string, profile ContextProfile) []string {
	kw := extractCoreKeywords(claim)
	isFeeClaim := feeClaimRegex.MatchString(claim)

	if len(kw) >= 2 {
		topic := fmt.Sprintf("%s %s", kw[0], kw[1])
		if isFeeClaim {
			return UniqueStrings([]string{
				topic + " gratis tidak dipungut biaya",
				topic + " berbayar hoaks",
				fmt.Sprintf(`"%s" hoaks turnbackhoax komdigi`, topic),
				kw[0] + " berbayar hoaks",
				fmt.Sprintf(`"%s" "%s" hoaks`, kw[0], kw[1]),
				topic + " biaya resmi",
			})
		}
		if profile.Archetype == "gov_policy_hoax" {
			return UniqueStrings([]string{
				topic + " berbayar hoaks",
				fmt.Sprintf(`"%s" hoaks turnbackhoax komdigi`, topic),
				topic + " gratis tidak dipungut biaya",
				fmt.Sprintf(`"%s" "%s" hoaks`, kw[0], kw[1]),
				topic + " resmi",
			})
		}
		switch profile.Archetype {
		case "health_rumor":
			return UniqueStrings([]string{
				topic + " hoaks fakta",
				fmt.Sprintf(`"%s" hoaks turnbackhoax kemenkes`, topic),
				topic + " kemenkes bpom",
				fmt.Sprintf(`"%s" "%s" hoaks`, kw[0], kw[1]),
				topic,
			})
		case "prize_scam", "phishing_lure":
			return UniqueStrings([]string{
				topic + " penipuan hoaks",
				fmt.Sprintf(`"%s" penipuan turnbackhoax`, topic),
				fmt.Sprintf(`"%s" "%s" penipuan`, kw[0], kw[1]),
				topic + " resmi",
			})
		case "official_info":
			if officialScheduleRe.MatchString(claim) {
				return UniqueStrings([]string{
					topic + " resmi",
					topic + " jadwal pengumuman",
					fmt.Sprintf(`"%s" "%s" hoaks`, kw[0], kw[1]),
					topic,
				})
			}
			if len(kw) >= 3 {
				return UniqueStrings([]string{
					fmt.Sprintf("%s %s %s", kw[0], kw[1], kw[2]),
					fmt.Sprintf(`"%s" "%s" hoaks`, kw[0], kw[1]),
					topic + " klarifikasi cek fakta",
					topic,
				})
			}
			return UniqueStrings([]string{
				topic + " klarifikasi cek fakta",
				fmt.Sprintf(`"%s" "%s" hoaks`, kw[0], kw[1]),
				topic,
			})
		}
		if len(kw) >= 3 {
			return UniqueStrings([]string{
				fmt.Sprintf("%s %s %s", kw[0], kw[1], kw[2]),
				fmt.Sprintf(`"%s" "%s" hoaks`, kw[0], kw[1]),
				topic,
			})
		}
		return UniqueStrings([]string{
			topic + " resmi",
			fmt.Sprintf(`"%s" "%s" hoaks`, kw[0], kw[1]),
			topic,
		})
	}
	if len(kw) == 1 {
		if isFeeClaim || profile.Archetype == "gov_policy_hoax" {
			return UniqueStrings([]string{kw[0] + " gratis biaya", kw[0] + " berbayar hoaks", kw[0] + " hoaks turnbackhoax", kw[0]})
		}
		if profile.Archetype == "health_rumor" {
			return UniqueStrings([]string{kw[0] + " hoaks fakta", kw[0] + " bpom kemenkes", kw[0]})
		}
		if profile.Archetype == "prize_scam" || profile.Archetype == "phishing_lure" {
			return UniqueStrings([]string{kw[0] + " penipuan hoaks", kw[0] + " resmi", kw[0]})
		}
		return UniqueStrings([]string{kw[0] + " resmi", fmt.Sprintf(`"%s" hoaks`, kw[0]), kw[0]})
	}
	limit := len(claim)
	if limit > 80 {
		limit = 80
	}
	return []string{claim[:limit]}
}

func isRelevantToClaim(text string, keywords []string) bool {
	if len(keywords) == 0 {
		return true
	}
	lowered := strings.ToLower(text)
	if !strings.Contains(lowered, strings.ToLower(keywords[0])) {
		return false
	}
	if len(keywords) >= 2 {
		for _, k := range keywords[1:] {
			if strings.Contains(lowered, strings.ToLower(k)) {
				return true
			}
		}
		return false
	}
	return true
}

func sentenceMatchesAspect(sentence string, keywords []string, isFeeClaim bool) bool {
	lowered := strings.ToLower(sentence)
	if isFeeClaim {
		if strings.Contains(lowered, "gratis") ||
			strings.Contains(lowered, "tidak dipungut") ||
			strings.Contains(lowered, "tidak dikenakan") ||
			strings.Contains(lowered, "tanpa biaya") ||
			strings.Contains(lowered, "bebas biaya") ||
			strings.Contains(lowered, "cuma-cuma") ||
			strings.Contains(lowered, "biaya") ||
			strings.Contains(lowered, "tarif") ||
			strings.Contains(lowered, "bayar") ||
			strings.Contains(lowered, "hoaks") ||
			strings.Contains(lowered, "tidak benar") {
			return true
		}
	}
	if len(keywords) < 2 {
		return true
	}
	for _, extra := range keywords[1:] {
		if strings.Contains(lowered, strings.ToLower(extra)) {
			return true
		}
	}
	return strings.Contains(lowered, "hoaks") ||
		strings.Contains(lowered, "tidak benar") ||
		strings.Contains(lowered, "faktanya")
}

type scoredPassage struct {
	text string
	sim  float64
}

func rankPassagesWithScores(claim string, candidates []string, ml *worker.MLWorker, topK int) []scoredPassage {
	if ml == nil || len(candidates) == 0 {
		out := make([]scoredPassage, len(candidates))
		for i, c := range candidates {
			out[i] = scoredPassage{text: c, sim: 0.0}
		}
		return out
	}
	queryVecs, err := ml.EmbedTexts([]string{claim}, true)
	if err != nil || len(queryVecs) == 0 {
		out := make([]scoredPassage, len(candidates))
		for i, c := range candidates {
			out[i] = scoredPassage{text: c, sim: 0.0}
		}
		return out
	}
	passageVecs, err := ml.EmbedTexts(candidates, false)
	if err != nil || len(passageVecs) != len(candidates) {
		out := make([]scoredPassage, len(candidates))
		for i, c := range candidates {
			out[i] = scoredPassage{text: c, sim: 0.0}
		}
		return out
	}

	claimVec := queryVecs[0]
	type ranked struct {
		idx      int
		rawSim   float64
		rankSim  float64
	}
	scored := make([]ranked, 0, len(candidates))
	for i := range candidates {
		rawSim := cosineSimilarity(claimVec, passageVecs[i])
		if rawSim >= 0.72 {
			rankSim := rawSim
			if debunkHeadlineRe.MatchString(candidates[i]) {
				rankSim += 0.04
			}
			scored = append(scored, ranked{idx: i, rawSim: rawSim, rankSim: rankSim})
		}
	}
	if len(scored) == 0 {
		out := make([]scoredPassage, 0, len(candidates))
		for i, c := range candidates {
			out = append(out, scoredPassage{text: c, sim: cosineSimilarity(claimVec, passageVecs[i])})
		}
		if len(out) > topK {
			out = out[:topK]
		}
		return out
	}
	sort.Slice(scored, func(i, j int) bool {
		return scored[i].rankSim > scored[j].rankSim
	})
	if len(scored) > topK {
		scored = scored[:topK]
	}
	out := make([]scoredPassage, len(scored))
	for i, item := range scored {
		out[i] = scoredPassage{text: candidates[item.idx], sim: item.rawSim}
	}
	return out
}

func rankPassagesBySemantics(claim string, candidates []string, ml *worker.MLWorker, topK int) []string {
	ranked := rankPassagesWithScores(claim, candidates, ml, topK)
	out := make([]string, len(ranked))
	for i, r := range ranked {
		out[i] = r.text
	}
	return out
}

func buildDirectCandidates(directURLs []string) []searchCandidate {
	var out []searchCandidate
	seen := make(map[string]bool)
	for _, raw := range directURLs {
		trimmed := strings.TrimSpace(raw)
		if trimmed == "" || seen[trimmed] {
			continue
		}
		domain := extractHost(trimmed)
		if domain == "" || isBlockedDomain(domain) {
			continue
		}
		if ScoreURLsRisk([]string{trimmed}) > 0.25 {
			continue
		}
		seen[trimmed] = true
		out = append(out, searchCandidate{
			Title:   domain,
			URL:     trimmed,
			Domain:  domain,
			Snippet: "",
			Direct:  true,
		})
		if len(out) >= 2 {
			break
		}
	}
	return out
}

func VerifyClaimsOnline(
	ctx context.Context,
	claims []string,
	profile ContextProfile,
	directURLs []string,
	searxngURL string,
	maxURLs int,
	scrapeTimeoutSec float64,
	ml *worker.MLWorker,
) (string, string, []models.SourceEvidence) {
	if len(claims) == 0 {
		return "Skipped", "Tidak ditemukan klaim faktual spesifik untuk diverifikasi di internet.", []models.SourceEvidence{}
	}

	client := &http.Client{
		Timeout: time.Duration(scrapeTimeoutSec*1000) * time.Millisecond,
	}

	maxClaimsToVerify := 2
	if len(claims) < maxClaimsToVerify {
		maxClaimsToVerify = len(claims)
	}

	articleCache := make(map[string]string)
	titleCache := make(map[string]string)
	evidenceByURL := make(map[string]models.SourceEvidence)

	bestContraSentence := ""
	bestContraScore := 0.0
	bestEntailSentence := ""
	bestEntailScore := 0.0

	directCandidates := buildDirectCandidates(directURLs)

	for claimIdx, claim := range claims[:maxClaimsToVerify] {
		keywords := extractCoreKeywords(claim)
		isFeeClaim := feeClaimRegex.MatchString(claim)
		isFreeClaim := freePolicyRegex.MatchString(claim)

		var items []searchCandidate
		seenItemURLs := make(map[string]bool)
		if claimIdx == 0 {
			for _, dc := range directCandidates {
				items = append(items, dc)
				seenItemURLs[dc.URL] = true
			}
		}
		searched := querySearchEngine(ctx, client, searxngURL, claim, profile, keywords, maxURLs)
		for _, si := range searched {
			if !seenItemURLs[si.URL] {
				items = append(items, si)
				seenItemURLs[si.URL] = true
			}
		}
		if len(items) == 0 {
			continue
		}

		var uncached []searchCandidate
		for _, item := range items {
			if _, ok := articleCache[item.URL]; !ok {
				uncached = append(uncached, item)
			}
		}

		if len(uncached) > 0 {
			fetched := make([]string, len(uncached))
			fetchedTitles := make([]string, len(uncached))
			var wg sync.WaitGroup
			for idx, item := range uncached {
				wg.Add(1)
				go func(i int, cand searchCandidate) {
					defer wg.Done()
					fetched[i], fetchedTitles[i] = scrapeArticleWithTitle(ctx, client, cand)
				}(idx, item)
			}
			wg.Wait()
			for idx, item := range uncached {
				articleCache[item.URL] = fetched[idx]
				if fetchedTitles[idx] != "" {
					titleCache[item.URL] = fetchedTitles[idx]
				}
			}
		}

		for _, item := range items {
			articleText := articleCache[item.URL]
			resolvedTitle := item.Title
			if t, ok := titleCache[item.URL]; ok && t != "" && (item.Direct || resolvedTitle == item.Domain) {
				resolvedTitle = t
			}
			if !isRelevantToClaim(resolvedTitle+" "+articleText, keywords) {
				continue
			}

			rawSents := sentenceSplitRe.Split(articleText, -1)
			var sentences []string
			for _, s := range rawSents {
				trimmed := strings.TrimSpace(s)
				words := strings.Fields(trimmed)
				if len(words) >= 6 && len(words) <= 45 && !isBoilerplateSentence(trimmed) && sentenceMatchesAspect(trimmed, keywords, isFeeClaim || isFreeClaim) {
					sentences = append(sentences, trimmed)
					if len(sentences) >= 16 {
						break
					}
				}
			}
			if len(sentences) == 0 {
				for _, s := range rawSents {
					trimmed := strings.TrimSpace(s)
					words := strings.Fields(trimmed)
					if len(words) >= 6 && len(words) <= 45 && !isBoilerplateSentence(trimmed) {
						sentences = append(sentences, trimmed)
						if len(sentences) >= 10 {
							break
						}
					}
				}
			}
			if item.Snippet != "" && len(sentences) < 16 {
				sentences = append(sentences, item.Snippet)
			}
			if len(strings.Fields(resolvedTitle)) >= 5 && len(sentences) < 17 {
				sentences = append(sentences, resolvedTitle)
			}

			topStance := "Neutral"
			topScore := 0.0
			topSent := item.Snippet
			if topSent == "" && len(sentences) > 0 {
				topSent = sentences[0]
			}

			skipHeadlineShortcut := len(directCandidates) > 0 && profile.Archetype == "official_info" && !isFeeClaim
			if !skipHeadlineShortcut && debunkHeadlineMatchesClaimSemantic(resolvedTitle, claim, keywords, ml) {
				topStance = "Contradiction"
				topScore = 0.91
				topSent = resolvedTitle
			}

			if topStance == "Neutral" && isFeeClaim && !isFreeClaim && len(keywords) > 0 {
				for _, sent := range sentences {
					hits, hasPrimary := countKeywordHits(sent, keywords)
					req := 1
					if len(keywords) >= 2 {
						req = 2
					}
					if freePolicyRegex.MatchString(sent) && hasPrimary && hits >= req {
						topStance = "Contradiction"
						topScore = 0.92
						topSent = sent
						break
					}
				}
			} else if topStance == "Neutral" && isFreeClaim && !debunkHeadlineRe.MatchString(resolvedTitle) && len(keywords) > 0 {
				for _, sent := range sentences {
					if debunkHeadlineRe.MatchString(sent) {
						continue
					}
					hits, hasPrimary := countKeywordHits(sent, keywords)
					req := 1
					if len(keywords) >= 2 {
						req = 2
					}
					if freePolicyRegex.MatchString(sent) && hasPrimary && hits >= req {
						topStance = "Entailment"
						topScore = 0.90
						topSent = sent
						break
					}
				}
			}

			if topStance == "Neutral" && ml != nil && len(sentences) > 0 {
				rankedPassages := rankPassagesWithScores(claim, sentences, ml, 6)
				pairs := make([]worker.NLIPair, len(rankedPassages))
				for sIdx, rp := range rankedPassages {
					pairs[sIdx] = worker.NLIPair{Premise: rp.text, Hypothesis: claim}
				}
				if nliResults, err := ml.ScoreNLI(pairs); err == nil {
					for rIdx, res := range nliResults {
						if res.Stance == "Neutral" || res.Score < 0.65 || res.Score <= topScore {
							continue
						}
						if isBoilerplateSentence(rankedPassages[rIdx].text) {
							continue
						}
						if res.Stance == "Entailment" && isFeeClaim && !isFreeClaim && !feeClaimRegex.MatchString(rankedPassages[rIdx].text) {
							continue
						}
						topStance = res.Stance
						topScore = res.Score
						topSent = rankedPassages[rIdx].text
					}
				}
				if topStance == "Neutral" && !skipHeadlineShortcut {
					for _, rp := range rankedPassages {
						if rp.sim >= 0.85 && debunkHeadlineRe.MatchString(rp.text) && headlineOverlapRatio(rp.text, claim) >= 0.40 {
							hits, hasPrimary := countKeywordHits(rp.text, keywords)
							if hasPrimary && hits >= 2 {
								topStance = "Contradiction"
								topScore = 0.84
								topSent = rp.text
								break
							}
						}
					}
				}
			}

			displayScore := topScore
			if displayScore == 0 {
				displayScore = 0.5
			}
			candEvidence := models.SourceEvidence{
				Title:  resolvedTitle,
				Domain: item.Domain,
				URL:    item.URL,
				Stance: topStance,
				Score:  round4(displayScore),
			}
			if prev, exists := evidenceByURL[item.URL]; !exists || candEvidence.Score > prev.Score {
				evidenceByURL[item.URL] = candEvidence
			}

			if topStance == "Contradiction" && topScore > bestContraScore {
				bestContraScore = topScore
				bestContraSentence = topSent
			} else if topStance == "Entailment" && topScore > bestEntailScore {
				bestEntailScore = topScore
				bestEntailSentence = topSent
			}
		}
	}

	overallStatus := "Unverified"
	bestSentence := ""
	if bestContraScore >= 0.65 {
		overallStatus = "Contradicted"
		bestSentence = bestContraSentence
	} else if bestEntailScore >= 0.65 {
		overallStatus = "Verified"
		bestSentence = bestEntailSentence
	}

	if bestSentence == "" {
		bestSentence = "Belum ditemukan sumber berita kredibel yang secara langsung mengonfirmasi maupun membantah klaim ini."
	}

	evidences := make([]models.SourceEvidence, 0, len(evidenceByURL))
	for _, ev := range evidenceByURL {
		evidences = append(evidences, ev)
	}
	sort.SliceStable(evidences, func(i, j int) bool {
		if evidences[i].Score != evidences[j].Score {
			return evidences[i].Score > evidences[j].Score
		}
		return evidences[i].URL < evidences[j].URL
	})
	if len(evidences) > 4 {
		evidences = evidences[:4]
	}
	return overallStatus, bestSentence, evidences
}

func isHostReachable(rawURL string) bool {
	parsed, err := url.Parse(rawURL)
	if err != nil || parsed.Host == "" {
		return false
	}
	host := parsed.Host
	if !strings.Contains(host, ":") {
		if parsed.Scheme == "https" {
			host += ":443"
		} else {
			host += ":80"
		}
	}
	conn, err := net.DialTimeout("tcp", host, 150*time.Millisecond)
	if err != nil {
		return false
	}
	_ = conn.Close()
	return true
}

func querySearchEngine(ctx context.Context, client *http.Client, searxngURL, claim string, profile ContextProfile, keywords []string, maxURLs int) []searchCandidate {
	queries := buildSearchQueries(claim, profile)

	if searxngURL != "" && isHostReachable(searxngURL) {
		for _, q := range queries {
			reqURL := fmt.Sprintf("%s/search?q=%s&format=json&categories=news,general", searxngURL, url.QueryEscape(q))
			reqCtx, cancel := context.WithTimeout(ctx, 1500*time.Millisecond)
			req, err := http.NewRequestWithContext(reqCtx, http.MethodGet, reqURL, nil)
			if err != nil {
				cancel()
				continue
			}
			resp, err := client.Do(req)
			if err == nil && resp.StatusCode == http.StatusOK {
				var parsed struct {
					Results []struct {
						URL     string `json:"url"`
						Title   string `json:"title"`
						Content string `json:"content"`
					} `json:"results"`
				}
				if json.NewDecoder(resp.Body).Decode(&parsed) == nil {
					var matches []searchCandidate
					for _, r := range parsed.Results {
						domain := extractHost(r.URL)
						if domain == "" || isBlockedDomain(domain) {
							continue
						}
						if isRelevantToClaim(r.Title+" "+r.Content, keywords) {
							title := r.Title
							if title == "" {
								title = domain
							}
							matches = append(matches, searchCandidate{
								Title:   title,
								URL:     r.URL,
								Domain:  domain,
								Snippet: r.Content,
							})
						}
						if len(matches) >= maxURLs {
							break
						}
					}
					_ = resp.Body.Close()
					cancel()
					if len(matches) > 0 {
						return matches
					}
				} else {
					_ = resp.Body.Close()
				}
			} else if resp != nil {
				_ = resp.Body.Close()
			}
			cancel()
		}
	}

	for _, q := range queries {
		bingItems := searchBingHTML(ctx, client, q, maxURLs*3)
		var relevant []searchCandidate
		for _, item := range bingItems {
			if isRelevantToClaim(item.Title+" "+item.Snippet, keywords) {
				relevant = append(relevant, item)
				if len(relevant) >= maxURLs {
					break
				}
			}
		}
		if len(relevant) > 0 {
			return relevant
		}
	}

	for _, q := range queries {
		ddgItems := searchDuckDuckGoHTML(ctx, client, q, maxURLs*3)
		var relevant []searchCandidate
		for _, item := range ddgItems {
			if isRelevantToClaim(item.Title+" "+item.Snippet, keywords) {
				relevant = append(relevant, item)
				if len(relevant) >= maxURLs {
					break
				}
			}
		}
		if len(relevant) > 0 {
			return relevant
		}
	}

	var rssPool []searchCandidate
	seenRSSURLs := make(map[string]bool)
	queryCap := len(queries)
	if queryCap > 3 {
		queryCap = 3
	}
	for _, q := range queries[:queryCap] {
		rssItems := searchGoogleNewsRSS(ctx, client, q, maxURLs*4)
		for _, item := range rssItems {
			if seenRSSURLs[item.URL] {
				continue
			}
			if isRelevantToClaim(item.Title+" "+item.Snippet, keywords) {
				seenRSSURLs[item.URL] = true
				rssPool = append(rssPool, item)
				if len(rssPool) >= maxURLs*2 {
					return rssPool
				}
			}
		}
	}
	if len(rssPool) > 0 {
		return rssPool
	}

	return nil
}

func searchBingHTML(ctx context.Context, client *http.Client, query string, maxItems int) []searchCandidate {
	params := url.Values{}
	params.Set("q", query)
	params.Set("cc", "ID")
	params.Set("setlang", "id")

	reqCtx, cancel := context.WithTimeout(ctx, 4*time.Second)
	defer cancel()

	req, err := http.NewRequestWithContext(
		reqCtx,
		http.MethodGet,
		"https://www.bing.com/search?"+params.Encode(),
		nil,
	)
	if err != nil {
		return nil
	}
	req.Header.Set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36")
	req.Header.Set("Accept-Language", "id-ID,id;q=0.9,en;q=0.8")

	resp, err := client.Do(req)
	if err != nil || resp.StatusCode != http.StatusOK {
		if resp != nil {
			_ = resp.Body.Close()
		}
		return nil
	}
	defer resp.Body.Close()

	bodyBytes, err := io.ReadAll(io.LimitReader(resp.Body, 512*1024))
	if err != nil {
		return nil
	}
	body := string(bodyBytes)

	blocks := bingResultBlockRe.FindAllStringSubmatch(body, -1)
	var results []searchCandidate
	seen := make(map[string]bool)

	for _, blk := range blocks {
		if len(blk) < 2 {
			continue
		}
		anchor := bingAnchorRe.FindStringSubmatch(blk[1])
		if len(anchor) < 3 {
			continue
		}
		rawHref := html.UnescapeString(strings.TrimSpace(anchor[1]))
		finalURL := unwrapBingRedirect(rawHref)
		domain := extractHost(finalURL)
		if domain == "" || isBlockedDomain(domain) || seen[finalURL] {
			continue
		}
		seen[finalURL] = true

		title := strings.Join(strings.Fields(html.UnescapeString(htmlTagRegex.ReplaceAllString(anchor[2], " "))), " ")
		snippet := title
		if capMatch := bingCaptionRe.FindStringSubmatch(blk[1]); len(capMatch) >= 2 {
			cleanCap := strings.Join(strings.Fields(html.UnescapeString(htmlTagRegex.ReplaceAllString(capMatch[1], " "))), " ")
			if cleanCap != "" {
				snippet = cleanCap
			}
		}

		results = append(results, searchCandidate{
			Title:   title,
			URL:     finalURL,
			Domain:  domain,
			Snippet: snippet,
		})
		if len(results) >= maxItems {
			break
		}
	}
	return results
}

func unwrapBingRedirect(rawHref string) string {
	parsed, err := url.Parse(rawHref)
	if err != nil {
		return rawHref
	}
	if strings.Contains(parsed.Host, "bing.com") && strings.HasPrefix(parsed.Path, "/ck/") {
		uParam := parsed.Query().Get("u")
		if strings.HasPrefix(uParam, "a1") {
			encoded := strings.TrimPrefix(uParam, "a1")
			if decoded, err := base64.RawURLEncoding.DecodeString(encoded); err == nil {
				target := string(decoded)
				if strings.HasPrefix(target, "http://") || strings.HasPrefix(target, "https://") {
					return target
				}
			}
		}
	}
	return rawHref
}

func searchDuckDuckGoHTML(ctx context.Context, client *http.Client, query string, maxItems int) []searchCandidate {
	form := url.Values{}
	form.Set("q", query)
	form.Set("kl", "id-id")

	reqCtx, cancel := context.WithTimeout(ctx, 4*time.Second)
	defer cancel()

	req, err := http.NewRequestWithContext(
		reqCtx,
		http.MethodPost,
		"https://html.duckduckgo.com/html/",
		strings.NewReader(form.Encode()),
	)
	if err != nil {
		return nil
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	req.Header.Set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36")

	resp, err := client.Do(req)
	if err != nil || resp.StatusCode != http.StatusOK {
		if resp != nil {
			_ = resp.Body.Close()
		}
		return nil
	}
	defer resp.Body.Close()

	bodyBytes, err := io.ReadAll(io.LimitReader(resp.Body, 512*1024))
	if err != nil {
		return nil
	}
	body := string(bodyBytes)

	linkMatches := ddgResultRe.FindAllStringSubmatch(body, -1)
	snipMatches := ddgSnippetRe.FindAllStringSubmatch(body, -1)

	var results []searchCandidate
	seenURLs := make(map[string]bool)

	for idx, m := range linkMatches {
		if len(m) < 3 {
			continue
		}
		rawHref := html.UnescapeString(strings.TrimSpace(m[1]))
		finalURL := unwrapDDGRedirect(rawHref)
		domain := extractHost(finalURL)
		if domain == "" || isBlockedDomain(domain) || seenURLs[finalURL] {
			continue
		}
		seenURLs[finalURL] = true

		title := strings.Join(strings.Fields(html.UnescapeString(htmlTagRegex.ReplaceAllString(m[2], " "))), " ")
		snippet := title
		if idx < len(snipMatches) {
			rawSnip := snipMatches[idx][1]
			if rawSnip == "" && len(snipMatches[idx]) > 2 {
				rawSnip = snipMatches[idx][2]
			}
			cleanSnip := strings.Join(strings.Fields(html.UnescapeString(htmlTagRegex.ReplaceAllString(rawSnip, " "))), " ")
			if cleanSnip != "" {
				snippet = cleanSnip
			}
		}

		results = append(results, searchCandidate{
			Title:   title,
			URL:     finalURL,
			Domain:  domain,
			Snippet: snippet,
		})
		if len(results) >= maxItems {
			break
		}
	}
	return results
}

func unwrapDDGRedirect(rawHref string) string {
	if strings.HasPrefix(rawHref, "//") {
		rawHref = "https:" + rawHref
	}
	parsed, err := url.Parse(rawHref)
	if err != nil {
		return rawHref
	}
	if uddg := parsed.Query().Get("uddg"); uddg != "" {
		if unescaped, err := url.QueryUnescape(uddg); err == nil {
			return unescaped
		}
		return uddg
	}
	return rawHref
}

func decodeGoogleNewsArticleURL(rawLink string) string {
	parsed, err := url.Parse(rawLink)
	if err != nil || !strings.Contains(parsed.Host, "news.google.com") {
		return rawLink
	}
	parts := strings.Split(strings.Trim(parsed.Path, "/"), "/")
	if len(parts) == 0 {
		return rawLink
	}
	token := parts[len(parts)-1]
	rawBytes, err := base64.RawURLEncoding.DecodeString(token)
	if err != nil {
		rawBytes, err = base64.URLEncoding.DecodeString(token)
	}
	if err != nil || len(rawBytes) == 0 {
		return rawLink
	}
	if match := embeddedURLRe.Find(rawBytes); len(match) > 0 {
		decoded := string(match)
		if !strings.Contains(decoded, "news.google.com") {
			return decoded
		}
	}
	return rawLink
}

func searchGoogleNewsRSS(ctx context.Context, client *http.Client, query string, maxItems int) []searchCandidate {
	params := url.Values{}
	params.Set("q", query)
	params.Set("hl", "id")
	params.Set("gl", "ID")
	params.Set("ceid", "ID:id")
	target := url.URL{
		Scheme:   "https",
		Host:     "news.google.com",
		Path:     "/rss/search",
		RawQuery: params.Encode(),
	}

	reqCtx, cancel := context.WithTimeout(ctx, 4*time.Second)
	defer cancel()

	req, err := http.NewRequestWithContext(reqCtx, http.MethodGet, target.String(), nil)
	if err != nil {
		return nil
	}
	req.Header.Set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64)")

	resp, err := client.Do(req)
	if err != nil || resp.StatusCode != http.StatusOK {
		if resp != nil {
			_ = resp.Body.Close()
		}
		return nil
	}
	defer resp.Body.Close()

	var feed rssFeed
	if err := xml.NewDecoder(resp.Body).Decode(&feed); err != nil {
		return nil
	}

	var results []searchCandidate
	for _, item := range feed.Channel.Items {
		title := strings.TrimSpace(item.Title)
		resolvedLink := decodeGoogleNewsArticleURL(strings.TrimSpace(item.Link))
		cleanDesc := strings.Join(strings.Fields(htmlTagRegex.ReplaceAllString(html.UnescapeString(item.Description), " ")), " ")
		sourceHost := extractHost(item.Source.URL)
		if sourceHost == "" {
			sourceHost = extractHost(resolvedLink)
		}
		if sourceHost == "" {
			sourceHost = "news.google.com"
		}
		if title != "" && resolvedLink != "" {
			snippet := title
			if cleanDesc != "" && cleanDesc != title {
				snippet = title + ". " + cleanDesc
			}
			results = append(results, searchCandidate{
				Title:   title,
				URL:     resolvedLink,
				Domain:  sourceHost,
				Snippet: snippet,
			})
		}
		if len(results) >= maxItems {
			break
		}
	}
	return results
}

func resolveGoogleNewsPage(ctx context.Context, client *http.Client, rawURL string) string {
	if !strings.Contains(rawURL, "news.google.com") {
		return rawURL
	}
	reqCtx, cancel := context.WithTimeout(ctx, 2500*time.Millisecond)
	defer cancel()

	req, err := http.NewRequestWithContext(reqCtx, http.MethodGet, rawURL, nil)
	if err != nil {
		return rawURL
	}
	req.Header.Set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36")

	resp, err := client.Do(req)
	if err != nil {
		return rawURL
	}
	defer resp.Body.Close()

	if resp.Request != nil && resp.Request.URL != nil {
		final := resp.Request.URL.String()
		if final != "" && !strings.Contains(final, "news.google.com") {
			return final
		}
	}

	bodyBytes, err := io.ReadAll(io.LimitReader(resp.Body, 256*1024))
	if err != nil {
		return rawURL
	}
	if match := googleNewsDataAURe.FindSubmatch(bodyBytes); len(match) >= 2 {
		target := html.UnescapeString(strings.TrimSpace(string(match[1])))
		if strings.HasPrefix(target, "http://") || strings.HasPrefix(target, "https://") {
			return target
		}
	}
	return rawURL
}

func scrapeArticleWithTitle(ctx context.Context, client *http.Client, cand searchCandidate) (string, string) {
	targetURL := cand.URL
	if strings.Contains(targetURL, "news.google.com") {
		targetURL = resolveGoogleNewsPage(ctx, client, targetURL)
		if strings.Contains(targetURL, "news.google.com") {
			return cand.Snippet, cand.Title
		}
	}
	reqCtx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()

	req, err := http.NewRequestWithContext(reqCtx, http.MethodGet, targetURL, nil)
	if err != nil {
		return cand.Snippet, cand.Title
	}
	req.Header.Set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36")

	resp, err := client.Do(req)
	if err != nil {
		return cand.Snippet, cand.Title
	}
	defer resp.Body.Close()

	pageTitle := cand.Title
	if resp.StatusCode == http.StatusOK {
		bodyBytes, err := io.ReadAll(io.LimitReader(resp.Body, 512*1024))
		if err == nil {
			rawHTML := string(bodyBytes)
			if tm := titleTagRegex.FindStringSubmatch(rawHTML); len(tm) >= 2 {
				cleanTitle := strings.Join(strings.Fields(html.UnescapeString(htmlTagRegex.ReplaceAllString(tm[1], " "))), " ")
				if cleanTitle != "" && !strings.Contains(strings.ToLower(cleanTitle), "google news") {
					pageTitle = cleanTitle
				}
			}

			noScript := scriptStyleRe.ReplaceAllString(rawHTML, " ")
			matches := blockTextRegex.FindAllStringSubmatch(noScript, -1)
			var blocks []string
			for _, m := range matches {
				if len(m) < 3 {
					continue
				}
				bText := strings.Join(strings.Fields(html.UnescapeString(htmlTagRegex.ReplaceAllString(m[2], " "))), " ")
				if len(strings.Fields(bText)) >= 5 {
					blocks = append(blocks, bText)
				}
			}
			joined := strings.Join(blocks, ". ")
			if len(joined) > 80 {
				if len(joined) > 3500 {
					joined = joined[:3500]
				}
				return joined, pageTitle
			}
		}
	}
	return cand.Snippet, pageTitle
}

func extractHost(raw string) string {
	if raw == "" {
		return ""
	}
	parsed, err := url.Parse(raw)
	if err != nil {
		return ""
	}
	return strings.TrimPrefix(strings.ToLower(parsed.Hostname()), "www.")
}

func isBoilerplateSentence(s string) bool {
	low := strings.ToLower(strings.TrimSpace(s))
	prefixes := []string{
		"ketuk tombol",
		"pastikan semua data",
		"daftar akun",
		"klik di sini",
		"baca juga",
		"simak juga",
		"subscribe",
	}
	for _, p := range prefixes {
		if strings.HasPrefix(low, p) {
			return true
		}
	}
	return false
}

func isBlockedDomain(domain string) bool {
	for _, b := range blockedDomains {
		if domain == b || strings.HasSuffix(domain, "."+b) {
			return true
		}
	}
	return false
}
