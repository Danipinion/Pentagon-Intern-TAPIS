package models

type SourceEvidence struct {
	Title  string  `json:"title"`
	Domain string  `json:"domain"`
	URL    string  `json:"url"`
	Stance string  `json:"stance"`
	Score  float64 `json:"score"`
}

type SignalBreakdown struct {
	AIGeneratedProb       float64 `json:"ai_generated_prob"`
	PhishingRiskProb      float64 `json:"phishing_risk_prob"`
	LinguisticAnomalyProb float64 `json:"linguistic_anomaly_prob"`
	FactCheckStatus       string  `json:"fact_check_status"`
}

type PathwayDetail struct {
	BadgeLabel       string `json:"badge_label"`
	Detail           string `json:"detail"`
	SummaryMiniLabel string `json:"summary_mini_label"`
	SummaryMiniValue string `json:"summary_mini_value"`
	Skipped          bool   `json:"skipped"`
}

type PathwayBreakdown struct {
	PathwayA PathwayDetail `json:"pathway_a"`
	PathwayB PathwayDetail `json:"pathway_b"`
	PathwayC PathwayDetail `json:"pathway_c"`
}

type SummaryCardPayload struct {
	Headline      string           `json:"headline"`
	KeyFinding    string           `json:"key_finding"`
	CheckedClaims []string         `json:"checked_claims"`
	Sources       []SourceEvidence `json:"sources"`
}

type AnalysisResponse struct {
	RequestID        string             `json:"request_id"`
	Cached           bool               `json:"cached"`
	Verdict          string             `json:"verdict"`
	VerdictCategory  string             `json:"verdict_category"`
	ContextArchetype string             `json:"context_archetype,omitempty"`
	PositiveScore    float64            `json:"positive_score"`
	NegativeScore    float64            `json:"negative_score"`
	LatencySec       float64            `json:"latency_sec"`
	ContentHash      string             `json:"content_hash"`
	ShortCircuit     bool               `json:"short_circuit"`
	IsGrayZone       bool               `json:"is_gray_zone"`
	Signals          SignalBreakdown    `json:"signals"`
	Pathways         PathwayBreakdown   `json:"pathways"`
	SummaryCard      SummaryCardPayload `json:"summary_card"`
	GrayZoneSteps    []string           `json:"gray_zone_steps,omitempty"`
	SafeActionHint   string             `json:"safe_action_hint,omitempty"`
	ExtractedURLs    []string           `json:"extracted_urls"`
	QRURLs           []string           `json:"qr_urls"`
}
