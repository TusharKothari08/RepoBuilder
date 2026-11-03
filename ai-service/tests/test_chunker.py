"""Unit tests for code-aware chunker and line number preservation."""
from app.ingestion.chunker import chunk_code_file
from app.ingestion.file_filter import is_file_eligible, detect_language

def test_language_detection():
    assert detect_language("app/main.py") == "python"
    assert detect_language("frontend/src/App.tsx") == "typescript"
    assert detect_language("services/auth.js") == "javascript"
    assert detect_language("server/main.go") == "go"
    assert detect_language("Dockerfile") == "dockerfile"
    assert detect_language("notes.md") == "markdown"

def test_file_eligibility_filtering():
    # Eligible code files
    assert is_file_eligible("src/auth.py", 1000)[0] is True
    assert is_file_eligible("frontend/src/App.tsx", 2000)[0] is True

    # Ignored directory
    assert is_file_eligible("node_modules/axios/index.js", 100)[0] is False
    assert is_file_eligible(".git/HEAD", 50)[0] is False
    assert is_file_eligible("dist/bundle.js", 5000)[0] is False

    # Ignored extensions & files
    assert is_file_eligible("assets/logo.png", 50000)[0] is False
    assert is_file_eligible("package-lock.json", 15000)[0] is False
    assert is_file_eligible(".env", 200)[0] is False

def test_chunk_code_file_preserves_lines():
    code_content = """# Header comment
import os
import sys

def calculate_tax(amount, rate):
    tax = amount * rate
    return tax

def generate_invoice(customer_id, items):
    total = sum(item['price'] for item in items)
    tax = calculate_tax(total, 0.05)
    return {
        'customer': customer_id,
        'total': total + tax
    }
"""
    chunks = chunk_code_file("repo_1", "src/billing.py", code_content, target_chunk_lines=8, overlap_lines=2)
    assert len(chunks) > 0

    for chunk in chunks:
        assert chunk.repo_id == "repo_1"
        assert chunk.file_path == "src/billing.py"
        assert chunk.start_line >= 1
        assert chunk.end_line >= chunk.start_line
        assert len(chunk.content.strip()) > 0

def test_chunk_line_coverage():
    lines = [f"line_{i} = {i}" for i in range(1, 101)]
    content = "\n".join(lines)
    chunks = chunk_code_file("test_repo", "big_script.py", content, target_chunk_lines=30, overlap_lines=5)

    assert len(chunks) >= 3
    # Verify first chunk starts at line 1
    assert chunks[0].start_line == 1
    # Verify last chunk ends at line 100
    assert chunks[-1].end_line == 100
