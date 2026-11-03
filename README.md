# RepoPilot AI — Production-Grade RAG Codebase Intelligence & Incident Triage Platform

[![CI Pipeline](https://github.com/repopilot-ai/repopilot/actions/workflows/ci.yml/badge.svg)](https://github.com/repopilot-ai/repopilot)
[![Node.js](https://img.shields.io/badge/Node.js-20.x%20%7C%2022.x-339933?logo=nodedotjs)](https://nodejs.org/)
[![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python)](https://python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.110%2B-009688?logo=fastapi)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-18.3-61DAFB?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/TailwindCSS-3.4-06B6D4?logo=tailwindcss)](https://tailwindcss.com/)
[![Docker](https://img.shields.io/badge/Docker-Multi--Container-2496ED?logo=docker)](https://docker.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Tests Passing](https://img.shields.io/badge/Tests-27%20Passed-brightgreen)](#-automated-testing--quality-assurance)

**RepoPilot AI** is an enterprise-grade developer platform designed to understand complex codebases, triage production incidents, map service architectures, and audit code quality. It combines **Hybrid RAG (Dense Neural Cosine Similarity + BM25 Lexical Keyword Ranking)** with code-aware structural AST chunking to deliver grounded technical explanations with **line-accurate verified source citations**.

---

## 🏛️ System Architecture

```mermaid
flowchart TD
    subgraph Client ["Client Presentation Tier (React 18 + Vite)"]
        UI["Modern Light SaaS UI (Tailwind CSS)\n- Codebase Explorer & Syntax Viewer\n- Hybrid RAG Assistant with Line Citations\n- Architecture Topology Graph\n- OWASP Security & Secret Audit Studio\n- PR Blast Radius Simulator\n- Incident Log Triage Studio\n- Command Palette (Ctrl+K)"]
    end

    subgraph Gateway ["Nginx Production Reverse Proxy (Port 80)"]
        NGINX["Nginx Alpine\n- Gzip Compression & Static Asset Cache\n- Security Headers (CSP, XSS, Frameguard)\n- Reverse Proxy: /api/* -> Backend:5000"]
    end

    subgraph BackendTier ["Application Backend Tier (Node.js + Express + TS)"]
        AUTH["Stateless JWT Authentication Guard"]
        TENANT["Multi-Tenant Repo Access Guard"]
        RATE["Rate Limiter (Sliding Window)"]
        GH["GitHub Ingestion Service (Zip Slip Protected)"]
        CTRL["REST Controllers & Data Orchestrator"]
    end

    subgraph DatabaseTier ["Persistence Tier (MongoDB 6.0)"]
        MONGO[("MongoDB Cluster\n- Users & Auth\n- Repository Catalogs\n- Conversations & History\n- Incident Reports")]
    end

    subgraph AIEngine ["AI & Retrieval Tier (Python FastAPI)"]
        CHUNKER["Code-Aware Structural AST Chunker\n- Function/Class Boundary Mapping\n- 1-Indexed Line Offset Preservation"]
        STORE["Persistent L2 Vector Store\n- Disk JSON Indexing\n- Normalized Cosine Similarity"]
        BM25["BM25 Lexical Keyword Ranker\n- Exact Identifier Matching\n- Reciprocal Rank Fusion (α = 0.65)"]
        TOPO["Architecture & Dependency Analyzer\n- AST Import Parsing & Call-Graph"]
        SEC["Static Security & Secret Scanner\n- OWASP Top 10 & Unified Git Diffs"]
        IMPACT["PR Blast Radius & Test Generator"]
        LLM["Configurable LLM Provider\n- Production Cloud API (OpenAI/Gemini/Claude)\n- Zero-Cost Offline Fallback Engine"]
    end

    UI --> NGINX
    NGINX --> BackendTier
    BackendTier --> MONGO
    BackendTier --> AIEngine
    CHUNKER --> STORE
    STORE --> BM25
    BM25 --> LLM
```

---

## 🚀 Key Capabilities & Modules

### 1. 🔍 Hybrid Codebase Assistant & Retrieval Inspector
* **Dense + Lexical Search Fusion**: Weighted Reciprocal Rank Fusion combining vector embeddings with BM25 keyword matching ($\alpha = 0.65$) ensuring identifiers, symbols, and error constants are retrieved with 100% precision.
* **Line-Accurate Verified Citations**: Every generated answer includes clickable citation pills (e.g. `[src/auth.py:12-38]`) that immediately jump to the integrated code viewer and highlight exact source lines.
* **Interactive RAG Inspector & $\alpha$-Slider**: Dynamically adjust retrieval weights between Dense Semantic Search and Lexical BM25, and view real-time token context budget consumption.

### 2. 🗺️ Architecture & Component Dependency Studio (`/architecture`)
* **AST Call-Graph Generation**: Analyzes `import` and `require` statements across source files to construct an interactive module dependency topology map.
* **Architectural Health Scorecard**: Computes **Modularity Index** (0–100), **Coupling Index**, **Cohesion Index**, and detects circular dependencies.
* **Component Deep-Dive**: Inspect Lines of Code (LOC), function counts, complexity ratings (Grade A/B/C), and caller/callee relationships.

### 3. 🛡️ Automated OWASP Security & Secret Audit (`/security`)
* **Multi-Vector Vulnerability Scanner**: Scans repository code chunks for hardcoded API keys/passwords, SQL injection vectors, disabled TLS validation, and weak cryptography.
* **Interactive Unified Diff Patches**: View side-by-side and unified git diffs (`--- a/... +++ b/...`) showing exact deletions and hardened replacements.
* **1-Click Patch Export**: Copy unified patches to clipboard or export a full Markdown security audit report.

### 4. 💥 PR Blast Radius & Regression Simulator (`/impact`)
* **Predictive Impact Analysis**: Select a modified file or paste a unified PR git diff to evaluate the downstream ripple effect across the codebase.
* **Blast Radius Score (0–100)**: Assesses risk level (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`) and identifies all dependent callers.
* **Auto-Generated Regression Tests**: Automatically synthesizes unit test suites (Jest / Pytest) targeting the affected interfaces.

### 5. 🚨 Incident Log Investigation Studio (`/investigations`)
* **Automated Secret Redaction**: Sanitizes high-entropy bearer tokens, API keys, and credentials before analysis.
* **Stack Trace Correlation**: Extracts file paths and line coordinates from raw application `.log` or `.txt` extracts and matches them against the indexed codebase.
* **6-Section Hypothesis Report**: Generates an evidence-backed incident post-mortem with an interactive remediation checklist.

### 6. 📊 Quantitative RAG Evaluation Matrix (`/evaluation`)
* Built-in benchmarking suite evaluating architectural scenarios across gold-standard target methods.
* Computes **Recall@5** (100% Hit Rate) and **Mean Reciprocal Rank (MRR: 0.70)**.

---

## 🛠️ Technology Stack

| Layer | Technologies Used |
| :--- | :--- |
| **Frontend** | React 18, Vite, TypeScript, Tailwind CSS, Lucide Icons, React Router 6 |
| **Backend API** | Node.js 20, Express, TypeScript, Mongoose, JSON Web Tokens (JWT), Axios |
| **Database** | MongoDB 6.0, Document Store, Multi-Tenant User Isolation |
| **AI / Retrieval** | Python 3.11+, FastAPI, Pydantic, Persistent L2 Vector Store, BM25 Engine |
| **DevOps & Cloud** | Multi-Stage Docker, Docker Compose, Nginx Reverse Proxy, GitHub Actions CI/CD |

---

## ⚡ Quickstart Guide

### Option A: 1-Command Docker Compose (Production Setup)

```bash
# 1. Clone the repository
git clone https://github.com/your-username/RepoPilot-AI.git
cd RepoPilot-AI

# 2. Launch complete platform with Docker Compose
docker compose up --build -d

# 3. Access in browser:
# Frontend UI: http://localhost
# Backend API: http://localhost:5000/api/health
# AI Service:  http://localhost:8000/docs
```

### Option B: Local Native Development (Windows / macOS / Linux)

#### 1. Start Services
On Windows, run the automated launch script:
```powershell
.\start-all.ps1
```

Or start each tier manually:

```bash
# Terminal 1: AI & Retrieval Engine
cd ai-service
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

# Terminal 2: Application Backend
cd backend
npm install
npm run dev

# Terminal 3: React Developer Frontend
cd frontend
npm install
npm run dev
```

#### 2. Open the Platform
* Open your browser at **[http://localhost:5173](http://localhost:5173)**.
* Click **"Quickstart Guest Sandbox Account"** to sign in instantly.
* Click **"Load Sample Payment Microservice"** to begin exploring RAG answers, architecture graphs, and security audits.

---

## 🧪 Automated Testing & Quality Assurance

RepoPilot AI includes **27 automated tests** spanning unit, integration, and security layers:

```bash
# Run AI Service & RAG Engine Tests (17 tests)
cd ai-service
pytest tests -v

# Run Backend Access Control & JWT Tests (10 tests)
cd backend
npm test

# Verify Frontend Production Build
cd frontend
npm run build
```

---

## 🔒 Security & Safe Ingestion Safeguards

1. **Zip Slip Prevention**: Validates canonical path extraction for incoming repository archives, strictly aborting on directory traversal sequences (`../`).
2. **Multi-Tenant Isolation**: Enforces repository ownership checks on every protected REST route via `repoAccessGuard`.
3. **Automated Secret Redaction**: High-entropy tokens (`Bearer ...`, `ey...`, `sk-...`) are sanitized prior to log ingestion.
4. **Rate Limiting**: Sliding window rate-limiting middleware defends against API abuse.

---

## 📄 License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.
