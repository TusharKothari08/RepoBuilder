"""Unit tests for log parsing, stack trace extraction, secret redaction, and report generation."""
from app.investigation.log_analyzer import LogAnalyzer, redact_secrets

SAMPLE_RAW_LOG = """
2026-10-31 14:15:02,104 [INFO] [req_9a8b1c] Incoming charge request: customer_id=cust_102, amount=5000, bearer_token=bearer eyJhbGciOiJIUzI1NiJ9.supersecrettoken
2026-10-31 14:15:02,118 [ERROR] [req_9a8b1c] Charge failed with InsufficientFundsError
Traceback (most recent call last):
  File "src/payment_service.py", line 29, in process_charge
    raise InsufficientFundsError("Insufficient funds")
src.errors.InsufficientFundsError: Insufficient funds
"""

def test_secret_redaction():
    redacted = redact_secrets("Request with bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9 and password: mySuperPassword123!")
    assert "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9" not in redacted
    assert "[REDACTED]" in redacted
    assert "mySuperPassword123!" not in redacted

def test_log_parsing_and_stack_trace_extraction():
    analyzer = LogAnalyzer()
    entries, stack_frames, metadata = analyzer.parse_log(SAMPLE_RAW_LOG)

    # Line count check
    assert len(entries) > 0
    # Error count
    assert metadata["error_counts"]["ERROR"] >= 1
    # Request id extracted
    assert "req_9a8b1c" in metadata["request_ids"]
    # Stack frame extracted
    assert len(stack_frames) >= 1
    assert stack_frames[0].file_path == "src/payment_service.py"
    assert stack_frames[0].line_number == 29
    assert stack_frames[0].function_name == "process_charge"

def test_log_investigation_report_structure():
    analyzer = LogAnalyzer()
    # Execute investigation without requiring indexed repo to verify graceful fallback
    report = analyzer.investigate("synthetic_repo", SAMPLE_RAW_LOG)

    assert report.total_log_lines > 0
    assert report.error_count >= 1
    assert len(report.parsed_stack_traces) >= 1
    assert "section_1_observed_log_evidence" in report.report_sections
    assert "section_2_relevant_source_code_evidence" in report.report_sections
    assert "section_3_likely_root_cause_hypotheses" in report.report_sections
    assert len(report.hypotheses) >= 1
    assert report.hypotheses[0].probability == "HIGH"
