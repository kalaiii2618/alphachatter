export type HealthStatus = "PASS" | "WARNING" | "ERROR";

export interface Coin {
  coin: string;
}

export interface CoinsResponse {
  coins: string[];
}

export interface SentimentPoint {
  hour: string;
  mean_sentiment: number;
  post_count: number;
}

export interface PricePoint {
  hour: string;
  close: number;
  volume: number;
}

export interface OverlayResponse {
  coin: string;
  sentiment: SentimentPoint[];
  price: PricePoint[];
}

export interface AnalysisResult {
  coin: string;
  generated_at: string;
  sample_size: number;
  best_lag: number | null;
  correlation: number | null;
  correlation_pvalue: number | null;
  granger_pvalue: number | null;
  walk_forward_score: number | null;
  signal_strength: string;
  confidence: string;
  summary: string;
}

export interface AnalysisListResponse {
  status: string;
  count: number;
  results: AnalysisResult[];
}

export interface AnalysisReportResponse {
  status: string;
  result: AnalysisResult;
}

export interface HealthCheckResult {
  checked_at: string;
  component: string;
  status: HealthStatus;
  message: string;
  duration_ms: number;
}

export interface SystemHealthResponse {
  status: string;
  latest_run: string | null;
  count: number;
  summary: Record<string, HealthCheckResult>;
  history: HealthCheckResult[];
}

export interface PipelineMetric {
  recorded_at: string;
  raw_posts: number;
  price_candles: number;
  sentiment_scores: number;
  hourly_sentiment: number;
  analysis_results: number;
  rows_added: number;
  runtime_ms: number;
}

export interface SystemMetricsResponse {
  status: string;
  count: number;
  latest: PipelineMetric | null;
  delta_vs_previous: Partial<PipelineMetric> | null;
  metrics: PipelineMetric[];
}

export interface SystemAlert {
  created_at: string;
  alert_type: string;
  severity: "critical" | "warning";
  message: string;
  is_open: boolean;
}

export interface SystemAlertsResponse {
  status: string;
  count: number;
  open_count: number;
  alerts: SystemAlert[];
}

export interface DataQualityIssue {
  check: string;
  status: HealthStatus;
  message: string;
}

export interface DataQualityCoin {
  coin: string;
  status: HealthStatus;
  issues: DataQualityIssue[];
}

export interface DataQualityReport {
  generated_at: string;
  status: HealthStatus;
  coins: DataQualityCoin[];
}

export interface DataQualityResponse {
  status: string;
  report_file: string;
  report: DataQualityReport;
}

export interface ApiError {
  detail: string;
}
