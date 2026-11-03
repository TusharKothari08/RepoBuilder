"""Log Investigation Engine: Parsing, Stack Trace Extraction, Codebase Correlation, and Hypothesis Generation."""
import re
import time
from typing import List, Dict, Any, Tuple
from app.models.schemas import (
    LogAnalysisResponse,
    LogEntry,
    StackTraceFrame,
    RootCauseHypothesis,
    RetrievedChunk
)
from app.retrieval.hybrid import HybridRetriever

# Regex patterns for parsing log files
TIMESTAMP_PATTERN = re.compile(r"(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:[.,]\d{3})?)")
LEVEL_PATTERN = re.compile(r"\b(DEBUG|INFO|NOTICE|WARN|WARNING|ERROR|CRITICAL|FATAL)\b", re.IGNORECASE)
REQUEST_ID_PATTERN = re.compile(r"\[?(req_[a-zA-Z0-9_\-]+|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\]?")

# Stack trace frame matchers
# Python: File "src/payment_service.py", line 29, in process_charge
PYTHON_STACK_PATTERN = re.compile(r'File "([^"]+)", line (\d+)(?:, in (\w+))?')
# Node.js: at processCharge (/app/src/paymentService.js:45:12) or at src/payment.js:45:12
NODE_STACK_PATTERN = re.compile(r'at (?:(\w+)\s+\()?([a-zA-Z0-9_\-./\\]+\.(?:js|ts|jsx|tsx)):(\d+)')
# Java: at com.example.service.PaymentService.charge(PaymentService.java:45)
JAVA_STACK_PATTERN = re.compile(r'at (?:[\w\.]+\.)?(\w+)\.([a-zA-Z0-9_<>$]+)\(([\w\.\-]+):(\d+)\)')

# Secret redaction patterns
SECRET_PATTERNS = [
    re.compile(r'(?i)(bearer\s+)[a-zA-Z0-9_\-\.]{15,}'),
    re.compile(r'(?i)(password\s*[:=]\s*)[^\s,]+'),
    re.compile(r'(?i)(api[_-]?key\s*[:=]\s*)[^\s,]+'),
    re.compile(r'(?i)(secret\s*[:=]\s*)[^\s,]+')
]

def redact_secrets(text: str) -> str:
    """Redacts potential tokens, passwords, and API keys from logs."""
    sanitized = text
    for pat in SECRET_PATTERNS:
        sanitized = pat.sub(r"\1[REDACTED]", sanitized)
    return sanitized

class LogAnalyzer:
    def __init__(self, retriever: HybridRetriever = None):
        self.retriever = retriever or HybridRetriever()

    def parse_log(self, raw_content: str) -> Tuple[List[LogEntry], List[StackTraceFrame], Dict[str, Any]]:
        """Parses log content into structured entries and extracts stack traces."""
        cleaned_content = redact_secrets(raw_content)
        lines = cleaned_content.splitlines()

        entries: List[LogEntry] = []
        stack_frames: List[StackTraceFrame] = []
        error_counts = {"DEBUG": 0, "INFO": 0, "WARN": 0, "ERROR": 0, "FATAL": 0}
        request_ids = set()
        critical_errors = []

        for line_idx, line in enumerate(lines, 1):
            if not line.strip():
                continue

            # Detect timestamp
            ts_match = TIMESTAMP_PATTERN.search(line)
            ts = ts_match.group(1) if ts_match else None

            # Detect level
            lvl_match = LEVEL_PATTERN.search(line)
            lvl = lvl_match.group(1).upper() if lvl_match else "INFO"
            if lvl in ["WARNING"]:
                lvl = "WARN"
            if lvl in ["CRITICAL"]:
                lvl = "FATAL"

            if lvl in error_counts:
                error_counts[lvl] += 1
            else:
                error_counts["INFO"] += 1

            # Detect Request ID
            req_match = REQUEST_ID_PATTERN.search(line)
            req_id = req_match.group(1) if req_match else None
            if req_id:
                request_ids.add(req_id)

            has_trace = False

            # Python stack trace match
            py_match = PYTHON_STACK_PATTERN.search(line)
            if py_match:
                has_trace = True
                stack_frames.append(
                    StackTraceFrame(
                        file_path=py_match.group(1),
                        line_number=int(py_match.group(2)),
                        function_name=py_match.group(3) or "unknown"
                    )
                )

            # Node stack trace match
            node_match = NODE_STACK_PATTERN.search(line)
            if node_match:
                has_trace = True
                stack_frames.append(
                    StackTraceFrame(
                        file_path=node_match.group(2),
                        line_number=int(node_match.group(3)),
                        function_name=node_match.group(1) or "unknown"
                    )
                )

            # Java stack trace match
            java_match = JAVA_STACK_PATTERN.search(line)
            if java_match:
                has_trace = True
                stack_frames.append(
                    StackTraceFrame(
                        file_path=java_match.group(3),
                        line_number=int(java_match.group(4)),
                        function_name=java_match.group(2) or "unknown"
                    )
                )

            if lvl in ["ERROR", "FATAL"] and len(critical_errors) < 10:
                critical_errors.append(line.strip())

            entries.append(
                LogEntry(
                    raw_line=line,
                    line_number=line_idx,
                    timestamp=ts,
                    level=lvl,
                    request_id=req_id,
                    message=line.strip(),
                    has_stack_trace=has_trace
                )
            )

        metadata = {
            "error_counts": error_counts,
            "request_ids": list(request_ids),
            "critical_errors": critical_errors
        }
        return entries, stack_frames, metadata

    def investigate(self, repo_id: str, log_content: str, context_note: str = None) -> LogAnalysisResponse:
        """
        Runs comprehensive log investigation:
        1. Parses log lines and extracts stack traces.
        2. Retrieves relevant source code chunks from indexed repo.
        3. Formulates structured 6-section evidence report with hypotheses.
        """
        start_time = time.time()
        entries, stack_frames, metadata = self.parse_log(log_content)

        # Build retrieval query from critical errors and stack frames
        search_terms = []
        for frame in stack_frames:
            search_terms.append(frame.file_path)
            if frame.function_name and frame.function_name != "unknown":
                search_terms.append(frame.function_name)

        for err in metadata["critical_errors"][:3]:
            # Extract exception names and key error phrases
            words = re.findall(r"[A-Za-z]+Error|[A-Za-z]+Exception|\b[a-zA-Z_]{5,}\b", err)
            search_terms.extend(words[:5])

        query = " ".join(set(search_terms)) if search_terms else "error exception failure"

        # Correlate with codebase chunks
        correlated_chunks: List[RetrievedChunk] = []
        try:
            correlated_chunks = self.retriever.retrieve(repo_id=repo_id, query=query, top_k=5)
        except Exception:
            correlated_chunks = []

        # Mark stack frames that exist in repository chunks
        for frame in stack_frames:
            for chunk in correlated_chunks:
                if frame.file_path in chunk.file_path or chunk.file_path.endswith(frame.file_path):
                    frame.matched_in_repo = True
                    break

        # Generate 6-section investigation report
        observed_log_evidence = []
        if metadata["critical_errors"]:
            observed_log_evidence.extend(metadata["critical_errors"][:5])
        else:
            observed_log_evidence.append("No explicit FATAL or ERROR severity tags detected; reviewed warning/info traces.")

        relevant_source_evidence = []
        for chunk in correlated_chunks[:3]:
            relevant_source_evidence.append(
                f"`{chunk.file_path}:{chunk.start_line}-{chunk.end_line}` (score {chunk.combined_score})"
            )

        # Formulate root cause hypotheses
        hypotheses: List[RootCauseHypothesis] = []
        if stack_frames or metadata["critical_errors"]:
            primary_file = stack_frames[0].file_path if stack_frames else (correlated_chunks[0].file_path if correlated_chunks else "unknown")
            primary_line = stack_frames[0].line_number if stack_frames else 0

            hypotheses.append(
                RootCauseHypothesis(
                    hypothesis_id="hyp-1",
                    title="Exception Triggered in Application Logic Path",
                    probability="HIGH",
                    explanation=(
                        f"Stack trace and error logs point directly to an exception thrown at `{primary_file}`"
                        f"{f' around line {primary_line}' if primary_line else ''}. The condition likely failed "
                        f"due to invalid input parameters, boundary condition violation, or timeout."
                    ),
                    supporting_evidence=[
                        f"Stack trace points to `{primary_file}`",
                        f"Observed error: {metadata['critical_errors'][0] if metadata['critical_errors'] else 'Uncaught exception'}"
                    ],
                    affected_files=[primary_file],
                    suggested_fix=(
                        f"Inspect input validation and error handling in `{primary_file}`. "
                        "Add defensive checks, verify parameter boundaries, and wrap external calls with retry/fallback."
                    )
                )
            )

            hypotheses.append(
                RootCauseHypothesis(
                    hypothesis_id="hyp-2",
                    title="External Dependency / Upstream Resource State Anomaly",
                    probability="MEDIUM",
                    explanation=(
                        "The failure may have been triggered by upstream caller supplying mismatched payloads "
                        "or backend database state (e.g. balance, record existence) not satisfying invariants."
                    ),
                    supporting_evidence=[
                        "Correlated log entries demonstrate request-scoped abort.",
                        "Database or transaction handler returned failure response."
                    ],
                    affected_files=[primary_file],
                    suggested_fix="Validate upstream request payload schemas before processing and add structured telemetry."
                )
            )

        report_sections = {
            "section_1_observed_log_evidence": observed_log_evidence,
            "section_2_relevant_source_code_evidence": relevant_source_evidence,
            "section_3_likely_root_cause_hypotheses": [h.model_dump() for h in hypotheses],
            "section_4_alternative_explanations": [
                "Transient network partition or downstream service latency spike.",
                "Stale cache or concurrent mutation on customer account."
            ],
            "section_5_recommended_debugging_steps": [
                f"1. Reproduce with the specific request parameters from trace {metadata['request_ids'][:1]}.",
                f"2. Inspect unit tests for `{primary_file if stack_frames else 'affected service'}` under edge-case inputs.",
                "3. Verify database state integrity for affected customer/transaction IDs.",
                "4. Add detailed debug logging around conditional branching."
            ],
            "section_6_missing_information_and_uncertainty": [
                "Full upstream HTTP payload and headers were not present in log extract.",
                "Database transaction locks and concurrent query logs were not captured.",
                "Analysis represents probabilistic correlation rather than mathematical proof of bug origin."
            ]
        }

        latency = round((time.time() - start_time) * 1000, 2)

        return LogAnalysisResponse(
            repo_id=repo_id,
            total_log_lines=len(entries),
            error_count=metadata["error_counts"]["ERROR"] + metadata["error_counts"]["FATAL"],
            warning_count=metadata["error_counts"]["WARN"],
            critical_errors=metadata["critical_errors"],
            parsed_stack_traces=stack_frames,
            correlated_code_chunks=correlated_chunks,
            report_sections=report_sections,
            hypotheses=hypotheses,
            analysis_latency_ms=latency
        )
