# RepoPilot AI

[![CI Pipeline](https://github.com/TusharKothari08/RepoBuilder/actions/workflows/ci.yml/badge.svg)](https://github.com/TusharKothari08/RepoBuilder/actions)
[![Node.js](https://img.shields.io/badge/Node.js-20.x%20%7C%2022.x-339933?logo=nodedotjs)](https://nodejs.org/)
[![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python)](https://python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.110%2B-009688?logo=fastapi)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-18.3-61DAFB?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/TailwindCSS-3.4-06B6D4?logo=tailwindcss)](https://tailwindcss.com/)
[![Docker](https://img.shields.io/badge/Docker-Multi--Container-2496ED?logo=docker)](https://docker.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Tests Passing](https://img.shields.io/badge/Tests-27%20Passed-brightgreen)](#-testing)

RepoPilot AI is a full-stack codebase intelligence and incident triage platform. It indexes Git repositories using AST-aware chunking and **Hybrid RAG (Dense Cosine Similarity + BM25 Lexical Ranking)** to answer architectural questions with line-level source citations, map module dependencies, scan for OWASP vulnerabilities, simulate PR blast radius, and correlate stack traces against indexed source files.

---

## System Architecture

```mermaid
flowchart TD
    subgraph Client ["Client Tier (React 18 + Vite)"]
        UI["Web UI (Tailwind CSS)\n- Codebase Explorer & Syntax Viewer\n- Hybrid RAG Chat with Line Citations\n- Dependency Topology Graph\n- Security & Secret Audit View\n- PR Blast Radius Simulator\n- Incident Log Analyzer\n- Command Palette (Ctrl+K)"]
    end

    subgraph Gateway ["Reverse Proxy (Port 80)"]
        NGINX["Nginx Alpine\n- Gzip & Static Caching\n- Security Headers (CSP, XSS, Frameguard)\n- /api/* -> Backend:5000"]
    end

    subgraph BackendTier ["Backend API (Node.js + Express + TS)"]
        AUTH["Stateless JWT Auth"]
        TENANT["Multi-Tenant Repo Access Guard"]
        RATE["Sliding Window Rate Limiter"]
        GH["GitHub Ingestion (Zip Slip Protected)"]
        CTRL["REST Controllers & Orchestrator"]
    end

    subgraph DatabaseTier ["Persistence (MongoDB 6.0)"]
        MONGO[("MongoDB\n- Users & Auth\n- Repository Metadata\n- Chat History\n- Incident Reports")]
    end

    subgraph AIEngine ["AI & Retrieval Service (Python FastAPI)"]
        CHUNKER["AST Structural Chunker\n- Function/Class Boundaries\n- 1-Indexed Line Offsets"]
        STORE["L2 Vector Store\n- Disk JSON Index\n- Cosine Similarity"]
        BM25["BM25 Lexical Ranker\n- Exact Symbol Matching\n- Reciprocal Rank Fusion (α = 0.65)"]
        TOPO["Dependency Analyzer\n- AST Import & Call-Graph"]
        SEC["Static Security Scanner\n- Secret Detection & Unified Diffs"]
        IMPACT["PR Blast Radius & Test Generator"]
        LLM["LLM Provider\n- Cloud APIs (OpenAI / Gemini / Claude)\n- Offline Fallback Engine"]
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

## Core Modules

### 1. Hybrid Codebase Q&A & Retrieval Inspector
- **Dense + Lexical Fusion**: Combines vector similarity with BM25 keyword ranking via weighted Reciprocal Rank Fusion ($\alpha = 0.65$) so exact function names, error codes, and symbols rank accurately alongside semantic queries.
- **Line-Level Citations**: Responses link directly to source ranges (e.g. `[src/auth.py:12-38]`), opening the file in the viewer and highlighting the referenced lines.
- **Retrieval Inspector**: Exposes the $\alpha$ weighting slider and per-request token context usage in real time.

### 2. Dependency & Architecture Graph (`/architecture`)
- **AST Import Parsing**: Builds a module dependency graph from `import` and `require` statements across the repository.
- **Health Metrics**: Calculates modularity, coupling, and cohesion scores while flagging circular dependencies.
- **Component Metrics**: Displays LOC, function counts, complexity grades (A/B/C), and caller/callee lists per file.

### 3. Security & Secret Scanner (`/security`)
- **Static Pattern & Rule Checks**: Flags hardcoded secrets, SQL injection patterns, disabled TLS verification, and weak cryptographic primitives across indexed chunks.
- **Unified Git Diffs**: Generates side-by-side and unified patches (`--- a/... +++ b/...`) with remediated code.
- **Report Export**: Copy individual patches or export a Markdown security audit report.

### 4. PR Blast Radius Simulator (`/impact`)
- **Downstream Impact Analysis**: Accepts a target file or unified git diff to trace direct and transitive callers across the codebase.
- **Risk Scoring**: Assigns a 0–100 blast radius score (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`) based on caller depth and coupling.
- **Test Stub Generation**: Generates Jest or Pytest regression tests covering modified interfaces.

### 5. Incident Log Triage (`/investigations`)
- **Pre-Ingestion Secret Redaction**: Strips bearer tokens, JWTs (`ey...`), and API keys (`sk-...`) before processing logs.
- **Stack Trace Correlation**: Parses file paths and line numbers from `.log` or `.txt` uploads and links them to indexed code chunks.
- **Structured Triage Report**: Produces a root-cause hypothesis and remediation checklist backed by codebase evidence.

### 6. RAG Evaluation Suite (`/evaluation`)
- Runs benchmark queries against gold-standard target functions, reporting **Recall@5** (`100%`) and **Mean Reciprocal Rank** (`MRR: 0.70`).

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite, TypeScript, Tailwind CSS, Lucide Icons, React Router 6 |
| **Backend API** | Node.js 20, Express, TypeScript, Mongoose, JWT, Axios |
| **Database** | MongoDB 6.0 |
| **AI & Retrieval** | Python 3.11+, FastAPI, Pydantic, L2 Vector Store, BM25 |
| **Infrastructure** | Docker, Docker Compose, Nginx, GitHub Actions |

---

## Quickstart

### Option A: Docker Compose

```bash
git clone [https://github.com/TusharKothari08/RepoBuilder.git](https://github.com/TusharKothari08/RepoBuilder.git)
cd RepoBuilder

docker compose up --build -d
```

- **Frontend:** `http://localhost`
- **Backend Health:** `http://localhost:5000/api/health`
- **AI Service Docs:** `http://localhost:8000/docs`

### Option B: Local Development

On Windows, start all three services with:
```powershell
.\start-all.ps1
```

Or run each tier manually:

```bash
# Terminal 1: AI & Retrieval Service
cd ai-service
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

# Terminal 2: Node.js Backend
cd backend
npm install
npm run dev

# Terminal 3: React Frontend
cd frontend
npm install
npm run dev
```

Open **[http://localhost:5173](http://localhost:5173)**, click **Quickstart Guest Sandbox Account**, and select **Load Sample Payment Microservice** to test the platform.

---

## Testing

The repository includes **27 automated tests** across the AI engine and backend:

```bash
# AI Service & RAG Tests (17 tests)
cd ai-service
pytest tests -v

# Backend Auth & Tenant Isolation Tests (10 tests)
cd backend
npm test

# Frontend Typecheck & Production Build
cd frontend
npm run build
```

---

## Security Controls

- **Zip Slip Protection**: Validates canonical extraction paths on uploaded archives and rejects directory traversal (`../`).
- **Tenant Isolation**: `repoAccessGuard` verifies repository ownership on every protected API route.
- **Log Sanitization**: Redacts high-entropy credentials before logs reach the LLM pipeline.
- **Rate Limiting**: Sliding-window middleware protects API endpoints against request spikes.

---

## License

Licensed under the [MIT License](LICENSE).