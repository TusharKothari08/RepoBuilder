"""Pydantic schemas and data contracts for RepoPilot AI Service."""
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any

# --- INGESTION SCHEMAS ---

class IngestFileItem(BaseModel):
    file_path: str = Field(..., description="Relative path in repository")
    content: str = Field(..., description="Plaintext file contents")
    language: Optional[str] = None

class IngestRequest(BaseModel):
    repo_id: str = Field(..., description="Unique repository identifier")
    repo_name: str = Field(..., description="Repository name (e.g. owner/repo)")
    branch: Optional[str] = "main"
    commit_sha: Optional[str] = "HEAD"
    files: Optional[List[IngestFileItem]] = None
    repo_disk_path: Optional[str] = Field(None, description="Local folder path if ingesting directly from disk")

class IngestStats(BaseModel):
    total_files: int
    processed_files: int
    skipped_files: int
    total_chunks: int
    embedding_duration_ms: float
    total_duration_ms: float

class IngestResponse(BaseModel):
    status: str
    repo_id: str
    stats: IngestStats
    message: str

# --- RETRIEVAL & RAG SCHEMAS ---

class RetrievedChunk(BaseModel):
    chunk_id: str
    repo_id: str
    file_path: str
    language: str
    start_line: int
    end_line: int
    content: str
    dense_score: float = 0.0
    lexical_score: float = 0.0
    combined_score: float = 0.0

class CitationItem(BaseModel):
    file_path: str
    start_line: int
    end_line: int
    snippet: str

class SearchRequest(BaseModel):
    repo_id: str
    query: str
    top_k: Optional[int] = 6
    file_filter: Optional[str] = None

class SearchResponse(BaseModel):
    repo_id: str
    query: str
    total_results: int
    chunks: List[RetrievedChunk]

class QueryRequest(BaseModel):
    repo_id: str
    query: str
    top_k: Optional[int] = 6
    conversation_history: Optional[List[Dict[str, str]]] = None
    file_filter: Optional[str] = None

class QueryResponse(BaseModel):
    repo_id: str
    query: str
    answer: str
    citations: List[CitationItem]
    retrieved_chunks: List[RetrievedChunk]
    model_used: str
    provider: str
    latency_ms: float
    confidence_score: float
    is_fallback_mode: bool

# --- LOG INVESTIGATION SCHEMAS ---

class StackTraceFrame(BaseModel):
    file_path: str
    line_number: int
    function_name: Optional[str] = None
    code_snippet: Optional[str] = None
    matched_in_repo: bool = False

class LogEntry(BaseModel):
    raw_line: str
    line_number: int
    timestamp: Optional[str] = None
    level: str = "INFO"
    request_id: Optional[str] = None
    message: str
    has_stack_trace: bool = False

class RootCauseHypothesis(BaseModel):
    hypothesis_id: str
    title: str
    probability: str  # HIGH, MEDIUM, LOW
    explanation: str
    supporting_evidence: List[str]
    affected_files: List[str]
    suggested_fix: str

class LogAnalysisRequest(BaseModel):
    repo_id: str
    log_content: str
    context_note: Optional[str] = None

class LogAnalysisResponse(BaseModel):
    repo_id: str
    total_log_lines: int
    error_count: int
    warning_count: int
    critical_errors: List[str]
    parsed_stack_traces: List[StackTraceFrame]
    correlated_code_chunks: List[RetrievedChunk]
    report_sections: Dict[str, Any]
    hypotheses: List[RootCauseHypothesis]
    analysis_latency_ms: float

# --- EVALUATION SCHEMAS ---

class EvalQuestionResult(BaseModel):
    question_id: str
    question: str
    target_file: str
    target_function: str
    retrieved_top_file: Optional[str] = None
    is_hit: bool
    reciprocal_rank: float
    keywords_matched: List[str]
    score: float

class EvaluationRunResponse(BaseModel):
    benchmark_name: str
    total_questions: int
    hits: int
    recall_at_k: float
    mean_reciprocal_rank: float
    results: List[EvalQuestionResult]
    duration_ms: float

# --- HEALTH & DIAGNOSTICS SCHEMAS ---

class HealthResponse(BaseModel):
    status: str
    service: str
    version: str
    environment: str
    active_embedding_provider: str
    active_llm_provider: str
    total_indexed_repos: int
    vector_store: Optional[Dict[str, Any]] = None

# --- ARCHITECTURE & DEPENDENCY SCHEMAS ---

class ArchitectureNode(BaseModel):
    id: str
    label: str
    type: str  # "service" | "controller" | "model" | "util" | "config" | "module"
    file_path: str
    lines_of_code: int
    functions: List[str] = []
    dependencies_count: int = 0
    dependents_count: int = 0
    complexity_rating: str = "A"  # A, B, C, D

class ArchitectureEdge(BaseModel):
    source: str
    target: str
    relationship: str = "imports"

class ArchitectureResponse(BaseModel):
    repo_id: str
    total_modules: int
    total_dependencies: int
    circular_dependencies: int
    modularity_score: float  # 0 to 100
    coupling_index: float    # 0 to 1
    cohesion_index: float    # 0 to 1
    nodes: List[ArchitectureNode]
    edges: List[ArchitectureEdge]
    clusters: Dict[str, List[str]]

# --- SECURITY & CODE QUALITY AUDIT SCHEMAS ---

class SecurityFinding(BaseModel):
    finding_id: str
    title: str
    severity: str  # CRITICAL, HIGH, MEDIUM, LOW
    category: str  # OWASP category
    file_path: str
    start_line: int
    end_line: int
    code_snippet: str
    explanation: str
    cwe_id: str
    recommended_patch: str
    remediation_guidance: str

class SecurityAuditResponse(BaseModel):
    repo_id: str
    total_scanned_files: int
    critical_count: int
    high_count: int
    medium_count: int
    low_count: int
    security_score: int  # 0-100
    findings: List[SecurityFinding]
    scan_duration_ms: float

# --- PR BLAST RADIUS & IMPACT SCHEMAS ---

class ImpactRequest(BaseModel):
    repo_id: str
    target_file: Optional[str] = None
    git_diff: Optional[str] = None

class DownstreamImpact(BaseModel):
    file_path: str
    risk_level: str  # HIGH, MEDIUM, LOW
    reason: str
    suggested_tests: List[str]

class ImpactResponse(BaseModel):
    repo_id: str
    target_file: str
    blast_radius_score: int  # 0 to 100
    risk_classification: str  # LOW, MEDIUM, HIGH, CRITICAL
    affected_modules_count: int
    downstream_impacts: List[DownstreamImpact]
    recommended_regression_tests: List[str]
    suggested_unit_test_code: str
