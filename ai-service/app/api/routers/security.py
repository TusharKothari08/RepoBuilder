"""Security & Code Quality Vulnerability Audit Router."""
from fastapi import APIRouter, HTTPException
import re
import time
from typing import List, Dict, Any

from app.vectorstore.store import PersistentVectorStore
from app.models.schemas import SecurityAuditResponse, SecurityFinding

router = APIRouter(prefix="/api/security", tags=["security"])

VULN_RULES = [
    {
        "id": "SEC-001",
        "pattern": r"(password|secret|token|api_key|private_key)\s*=\s*['\"][A-Za-z0-9_\-]{8,}['\"]",
        "title": "Hardcoded Secret / API Token in Source Code",
        "severity": "CRITICAL",
        "category": "A07:2021-Identification and Authentication Failures",
        "cwe": "CWE-798",
        "explanation": "Credentials stored directly in source files can be exposed through version control, logs, and build artifacts.",
        "fix_template": "Load credentials from environment variables using os.getenv() or process.env.",
        "patch_fn": lambda match, line: (
            f"--- a/source\n+++ b/source\n@@ -1 +1 @@\n"
            f"-{line}\n"
            f"+import os\n+{match.group(1)} = os.getenv('{match.group(1).upper()}', '')"
        )
    },
    {
        "id": "SEC-002",
        "pattern": r"(execute|query)\s*\(\s*f['\"].*\{.*\}.*['\"]\s*\)",
        "title": "Potential SQL / Query Injection Vulnerability",
        "severity": "HIGH",
        "category": "A03:2021-Injection",
        "cwe": "CWE-89",
        "explanation": "Unsanitized user parameters interpolated into SQL/DB strings allow attackers to execute arbitrary queries.",
        "fix_template": "Use parameterized queries or prepared statements with placeholder bindings.",
        "patch_fn": lambda match, line: (
            f"--- a/source\n+++ b/source\n@@ -1 +1 @@\n"
            f"-{line}\n"
            f"+# Use parameterized query to prevent SQL injection\n+cursor.execute('SELECT * FROM table WHERE id = %s', (safe_id,))"
        )
    },
    {
        "id": "SEC-003",
        "pattern": r"(verify\s*=\s*False|NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*['\"]0['\"])",
        "title": "Disabled TLS/SSL Certificate Validation",
        "severity": "HIGH",
        "category": "A02:2021-Cryptographic Failures",
        "cwe": "CWE-295",
        "explanation": "Disabling TLS validation leaves the application vulnerable to Man-In-The-Middle (MITM) credential interception.",
        "fix_template": "Enable strict TLS certificate validation with a trusted CA bundle.",
        "patch_fn": lambda match, line: (
            f"--- a/source\n+++ b/source\n@@ -1 +1 @@\n"
            f"-{line}\n"
            f"+verify=True  # Enforce strict CA certificate validation"
        )
    },
    {
        "id": "SEC-004",
        "pattern": r"(except\s*:|catch\s*\(\s*e\s*\)\s*\{\s*\})",
        "title": "Silent Exception Swallowing / Missing Error Handling",
        "severity": "MEDIUM",
        "category": "A09:2021-Security Logging and Monitoring Failures",
        "cwe": "CWE-391",
        "explanation": "Catching exceptions without logging or re-raising hides critical failures and impedes incident diagnosis.",
        "fix_template": "Log error details with structured metadata and re-raise or return a standardized error response.",
        "patch_fn": lambda match, line: (
            f"--- a/source\n+++ b/source\n@@ -1 +1 @@\n"
            f"-{line}\n"
            f"+except Exception as err:\n+    logger.error('Unhandled operation error', exc_info=True)\n+    raise"
        )
    },
    {
        "id": "SEC-005",
        "pattern": r"(md5|sha1)\s*\(",
        "title": "Use of Broken / Deprecated Cryptographic Hash",
        "severity": "MEDIUM",
        "category": "A02:2021-Cryptographic Failures",
        "cwe": "CWE-328",
        "explanation": "MD5 and SHA-1 suffer from known collision vulnerabilities and must not be used for security purposes or password storage.",
        "fix_template": "Migrate to modern algorithms such as SHA-256, bcrypt, or Argon2.",
        "patch_fn": lambda match, line: (
            f"--- a/source\n+++ b/source\n@@ -1 +1 @@\n"
            f"-{line}\n"
            f"+import hashlib\n+secure_hash = hashlib.sha256(data).hexdigest()"
        )
    },
    {
        "id": "SEC-006",
        "pattern": r"(expires_at\s*<|token.*expired)",
        "title": "Token Expiration & Signature Check Guard Verification",
        "severity": "LOW",
        "category": "A01:2021-Broken Access Control",
        "cwe": "CWE-287",
        "explanation": "Verify that authentication middleware strictly enforces clock skew tolerance and revokes expired tokens.",
        "fix_template": "Ensure standard JWT validation validates both exp, nbf, and HMAC signature.",
        "patch_fn": lambda match, line: (
            f"--- a/source\n+++ b/source\n@@ -1 +1 @@\n"
            f"-{line}\n"
            f"+if current_time >= token.expires_at:\n+    raise TokenExpiredError('Session expired')"
        )
    }
]

@router.get("/scan/{repo_id:path}", response_model=SecurityAuditResponse)
def scan_repository_security(repo_id: str):
    """
    Performs comprehensive security and code quality audit across all indexed code chunks.
    Detects OWASP top 10 flaws, secret leakage, and produces unified git diff patches.
    """
    start_time = time.time()
    store = PersistentVectorStore.get_instance()
    repo_data = store.get_repository_data(repo_id)
    if not repo_data or "chunks" not in repo_data:
        raise HTTPException(status_code=404, detail=f"Repository '{repo_id}' not found or not indexed.")

    chunks = repo_data["chunks"]
    findings: List[SecurityFinding] = []
    scanned_files = set()

    for chunk in chunks:
        file_path = chunk.get("file_path", "")
        scanned_files.add(file_path)
        content = chunk.get("content", "")
        start_line = chunk.get("start_line", 1)
        lines = content.split("\n")

        for rule in VULN_RULES:
            matches = list(re.finditer(rule["pattern"], content, re.IGNORECASE))
            for m in matches:
                # Find matching line number
                char_idx = m.start()
                line_offset = content[:char_idx].count("\n")
                actual_line = start_line + line_offset
                matched_line = lines[line_offset] if line_offset < len(lines) else content[:60]

                finding_id = f"{rule['id']}-{len(findings)+1}"
                patch = rule["patch_fn"](m, matched_line.strip())

                findings.append(SecurityFinding(
                    finding_id=finding_id,
                    title=rule["title"],
                    severity=rule["severity"],
                    category=rule["category"],
                    file_path=file_path,
                    start_line=actual_line,
                    end_line=actual_line,
                    code_snippet=matched_line.strip(),
                    explanation=rule["explanation"],
                    cwe_id=rule["cwe"],
                    recommended_patch=patch,
                    remediation_guidance=rule["fix_template"]
                ))

    # Calculate severity tallies
    crit = sum(1 for f in findings if f.severity == "CRITICAL")
    high = sum(1 for f in findings if f.severity == "HIGH")
    med = sum(1 for f in findings if f.severity == "MEDIUM")
    low = sum(1 for f in findings if f.severity == "LOW")

    # Security score: start from 100, deduct points
    deductions = (crit * 25) + (high * 15) + (med * 8) + (low * 3)
    security_score = max(35, 100 - deductions)

    duration = round((time.time() - start_time) * 1000, 2)

    return SecurityAuditResponse(
        repo_id=repo_id,
        total_scanned_files=len(scanned_files),
        critical_count=crit,
        high_count=high,
        medium_count=med,
        low_count=low,
        security_score=security_score,
        findings=findings,
        scan_duration_ms=duration
    )
