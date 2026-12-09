package analyzer

import (
	"context"
	"encoding/json"
	"encoding/xml"
	"fmt"
	"html"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"sync"
	"time"
	"unicode"

	"tapis-backend/internal/models"
	"tapis-backend/internal/worker"
)

var (
	blockedDomains = []string{"facebook.com", "instagram.com", "tiktok.com", "x.com", "twitter.com", "youtube.com"}

	stopwords = map[string]bool{
		"yang": true, "dan": true, "di": true, "ke": true, "dari": true, "pada": true, "untuk": true, "dengan": true, "adalah": true,
		"ini": true, "itu": true, "bahwa": true, "mulai": true, "seluruh": true, "warga": true, "wajib": true, "secara": true,
		"melalui": true, "resmi": true, "mengumumkan": true, "sebesar": true, "tahun": true, "bulan": true, "hari": true,
		"akan": true, "telah": true, "sudah": true, "bisa": true, "dapat": true, "harus": true, "dalam": true, "atau": true,
		"indonesia": true, "pemerintah": true, "pendaftaran": true, "transfer": true, "pribadi": true, "aktivasi": true,
		"mewajibkan": true, "membayar": true, "dikenakan": true, "berlaku": true, "terbaru": true, "masyarakat": true,
		"januari": true, "februari": true, "maret": true, "april": true, "mei": true, "juni": true, "juli": true,
		"agustus": true, "september": true, "oktober": true, "november": true, "desember": true,
		"biaya": true, "gratis": true, "online": true, "cara": true, "syarat": true, "info": true, "berita": true,
	}

	debunkRegex    = regexp.MustCompile(`(?i)(\[hoaks\]|\[cek fakta\]|\bhoaks\b|\bhoax\b|tidak benar|faktanya|disinformasi|penipuan)`)
	htmlTagRegex   = regexp.MustCompile(`<[^>]+>`)
	scriptStyleRe  = regexp.MustCompile(`(?is)<(script|style|noscript)[^>]*>.*?</(script|style|noscript)>`)
	nonWordCleanRe = regexp.MustCompile(`[^\p{L}\p{N}\s]+`)
)

type searchCandidate struct {
	Title   string
	URL     string
	Domain  string
	Snippet string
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

func extractCoreKeywords(claim string) []string {
	clean := nonWordCleanRe.ReplaceAllString(claim, " ")
	tokens := strings.Fields(clean)
	var acronyms, proper, other []string

	for _, t := range tokens {
		low := strings.ToLower(t)
		if stopwords[low] || len(t) <= 2 || isAllDigits(t) {
			continue
		}
		if t == strings.ToUpper(t) && hasLetter(t) {
			acronyms = append(acronyms, t)
		} else if len(t) > 0 && unicode.IsUpper(rune(t[0])) {
			proper = append(proper, t)
		} else {
			other = append(other, t)
		}
	}

	combined := append(append(acronyms, proper...), other...)
	return UniqueStrings(combined)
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

func buildSearchQueries(claim string) []string {
	kw := extractCoreKeywords(claim)
	if len(kw) >= 2 {
		pair := fmt.Sprintf(`"%s" "%s"`, kw[0], kw[1])
		plain := fmt.Sprintf("%s %s", kw[0], kw[1])
		return UniqueStrings([]string{pair + " hoaks", plain + " hoaks", plain})
	}
	if len(kw) == 1 {
		return UniqueStrings([]string{fmt.Sprintf(`"%s" hoaks`, kw[0]), kw[0]})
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
	if len(keywords) >= 2 {
		return strings.Contains(lowered, strings.ToLower(keywords[0])) &&
			strings.Contains(lowered, strings.ToLower(keywords[1]))
	}
	return strings.Contains(lowered, strings.ToLower(keywords[0]))
}

func VerifyClaimsOnline(
	ctx context.Context,
	claims []string,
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

	var evidences []models.SourceEvidence
	bestSentence := ""
	bestScore := 0.0
	overallStatus := "Unverified"

	limitClaims := len(claims)
	if limitClaims > 2 {
		limitClaims = 2
	}

	for _, claim := range claims[:limitClaims] {
		items := querySearchEngine(ctx, client, searxngURL, claim, maxURLs)
		if len(items) == 0 {
			continue
		}

		texts := make([]string, len(items))
		var wg sync.WaitGroup
		for idx, item := range items {
			wg.Add(1)
			go func(i int, cand searchCandidate) {
				defer wg.Done()
				texts[i] = scrapeArticle(ctx, client, cand)
			}(idx, item)
		}
		wg.Wait()

		for idx, item := range items {
			articleText := texts[idx]
			rawSents := sentenceSplitRe.Split(articleText, -1)
			var sentences []string
			for _, s := range rawSents {
				trimmed := strings.TrimSpace(s)
				if len(strings.Fields(trimmed)) >= 5 {
					sentences = append(sentences, trimmed)
					if len(sentences) >= 10 {
						break
					}
				}
			}
			if len(sentences) == 0 && item.Snippet != "" {
				sentences = []string{item.Snippet}
			}

			topStance := "Neutral"
			topScore := 0.0
			topSent := item.Snippet

			var pairs []worker.NLIPair
			var pairIndices []int

			for sIdx, sent := range sentences {
				if debunkRegex.MatchString(sent) {
					topStance = "Contradiction"
					topScore = 0.91
					topSent = sent
					break
				}
				pairs = append(pairs, worker.NLIPair{Premise: sent, Hypothesis: claim})
				pairIndices = append(pairIndices, sIdx)
			}

			if topStance == "Neutral" && ml != nil && len(pairs) > 0 {
				if nliResults, err := ml.ScoreNLI(pairs); err == nil {
					for rIdx, res := range nliResults {
						if res.Stance != "Neutral" && res.Score > topScore {
							topStance = res.Stance
							topScore = res.Score
							topSent = sentences[pairIndices[rIdx]]
						}
					}
				}
			}

			displayScore := topScore
			if displayScore == 0 {
				displayScore = 0.5
			}
			evidences = append(evidences, models.SourceEvidence{
				Title:  item.Title,
				Domain: item.Domain,
				URL:    item.URL,
				Stance: topStance,
				Score:  round4(displayScore),
			})

			if (topStance == "Contradiction" || topStance == "Entailment") && topScore > bestScore {
				bestScore = topScore
				bestSentence = topSent
				if topStance == "Contradiction" {
					overallStatus = "Contradicted"
				} else {
					overallStatus = "Verified"
				}
			}
		}
	}

	if bestSentence == "" {
		bestSentence = "Belum ditemukan sumber berita kredibel yang secara langsung mengonfirmasi maupun membantah klaim ini."
	}
	if len(evidences) > 4 {
		evidences = evidences[:4]
	}
	if evidences == nil {
		evidences = []models.SourceEvidence{}
	}
	return overallStatus, bestSentence, evidences
}

func querySearchEngine(ctx context.Context, client *http.Client, searxngURL, claim string, maxURLs int) []searchCandidate {
	keywords := extractCoreKeywords(claim)
	queries := buildSearchQueries(claim)

	if searxngURL != "" {
		for _, q := range queries {
			reqURL := fmt.Sprintf("%s/search?q=%s&format=json&categories=news,general", searxngURL, url.QueryEscape(q))
			reqCtx, cancel := context.WithTimeout(ctx, 1200*time.Millisecond)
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
		rssItems := searchGoogleNewsRSS(ctx, client, q, maxURLs*3)
		var relevant []searchCandidate
		for _, item := range rssItems {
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

	return nil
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
		link := strings.TrimSpace(item.Link)
		cleanDesc := strings.Join(strings.Fields(htmlTagRegex.ReplaceAllString(html.UnescapeString(item.Description), " ")), " ")
		sourceHost := extractHost(item.Source.URL)
		if sourceHost == "" {
			sourceHost = extractHost(link)
		}
		if sourceHost == "" {
			sourceHost = "news.google.com"
		}
		if title != "" && link != "" {
			snippet := title
			if cleanDesc != "" && cleanDesc != title {
				snippet = title + ". " + cleanDesc
			}
			results = append(results, searchCandidate{
				Title:   title,
				URL:     link,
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

func scrapeArticle(ctx context.Context, client *http.Client, cand searchCandidate) string {
	reqCtx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()

	req, err := http.NewRequestWithContext(reqCtx, http.MethodGet, cand.URL, nil)
	if err != nil {
		return cand.Snippet
	}
	req.Header.Set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64)")

	resp, err := client.Do(req)
	if err != nil {
		return cand.Snippet
	}
	defer resp.Body.Close()

	finalURL := resp.Request.URL.String()
	if resp.StatusCode == http.StatusOK && !strings.Contains(finalURL, "news.google.com") {
		bodyBytes, err := io.ReadAll(io.LimitReader(resp.Body, 512*1024))
		if err == nil {
			cleaned := scriptStyleRe.ReplaceAllString(string(bodyBytes), " ")
			cleaned = htmlTagRegex.ReplaceAllString(cleaned, " ")
			cleaned = html.UnescapeString(cleaned)
			cleaned = strings.Join(strings.Fields(cleaned), " ")
			if len(cleaned) > 120 {
				if len(cleaned) > 3500 {
					cleaned = cleaned[:3500]
				}
				return cleaned
			}
		}
	}
	return cand.Snippet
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

func isBlockedDomain(domain string) bool {
	for _, b := range blockedDomains {
		if domain == b || strings.HasSuffix(domain, "."+b) {
			return true
		}
	}
	return false
}
