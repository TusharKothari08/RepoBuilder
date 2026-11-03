# Changelog

All notable changes to **RepoPilot AI** are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-11-03

### Added
* **GitHub Repository Ingestion Engine**:
  * Safe public repository archive download and extraction with Zip Slip path-traversal safeguards.
  * File-type filtering excluding dependencies (`node_modules/`, `venv/`), binaries, and lockfiles.
  * Asynchronous processing queue with real-time status transitions (`QUEUED`, `DOWNLOADING`, `INDEXING`, `COMPLETED`, `FAILED`).
* **Code-Aware Structural Chunker**:
  * Preserves file paths, exact source line ranges (`start_line`, `end_line`), and function/class structural boundaries.
  * Multi-language support (Python, TypeScript, JavaScript, Go, Java, Rust, C++).
* **Hybrid Retrieval Engine**:
  * Dense semantic cosine similarity search + Lexical BM25 keyword ranker ($\alpha = 0.65$).
  * Persistent JSON-backed vector storage with normalized L2 representations.
* **Grounded RAG Assistant**:
  * Interactive IDE workspace with collapsible file tree and syntax-highlighted source viewer.
  * Line range highlighting navigating directly from verified citations `[filepath:start-end]`.
  * Interactive Retrieval Inspector with live $\alpha$-weighting slider.
* **Incident Log Investigation Studio**:
  * Automatic high-entropy API key and JWT secret redaction.
  * Stack trace extraction, error grouping, and codebase correlation.
  * 6-section evidence-backed root cause hypothesis report and interactive checklist.
* **Architecture & Component Dependency Studio**:
  * AST import call-graph topology map.
  * Modularity score, coupling index, and cohesion indicators.
* **OWASP Security & Vulnerability Audit Studio**:
  * Static code analysis detecting secrets, SQL injection, TLS flaws, and cryptographic weaknesses.
  * Interactive unified git diff patch viewer with 1-click clipboard copy.
* **PR Blast Radius & Regression Simulator**:
  * Blast Radius Index (0–100) and risk classification.
  * Downstream breaking caller mapping and auto-generated regression unit tests.
* **Quantitative Retrieval Benchmarking**:
  * Recall@5 and Mean Reciprocal Rank (MRR) evaluation runner with detailed question-level Hit/Miss matrix.
* **Production Packaging & Deployment**:
  * Multi-stage production Dockerfiles for React, Express, and FastAPI.
  * Production Nginx reverse proxy with gzip compression and cache headers.
  * GitHub Actions automated CI/CD workflow testing backend, frontend, and AI engine.
