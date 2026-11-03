# RepoPilot AI — System Architecture & Design

RepoPilot AI is an enterprise-grade codebase reasoning platform and application log investigation engine. It combines code-aware AST/structural parsing, hybrid dense-lexical retrieval (Dense Semantic Embeddings + BM25), grounded LLM question-answering with exact source line citations, and runtime stack trace correlation.

---

## 1. High-Level Architecture Diagram

```mermaid
flowchart TD
    subgraph Client Tier
        UI["React 18 + Vite + Tailwind CSS SPA\n(Port 5173 / 80)"]
    end

    subgraph Application Tier
        API["Node.js Express + TypeScript Backend\n(Port 5000)\n- JWT Auth Guard\n- Project Authorization Guard\n- Zip Slip Safe Extraction\n- Centralized Error Handler"]
        DB[("MongoDB\n- User Accounts\n- Repositories\n- Conversations\n- Messages\n- Incident Reports")]
    end

    subgraph AI & Retrieval Tier
        AIService["Python FastAPI Engine\n(Port 8000)\n- Structural Code Chunker\n- Hybrid Retriever (Dense + BM25)\n- Grounded Prompt Synthesizer\n- Log Parser & Correlator"]
        VecDB[("Persistent Vector Store\n(Normalized L2 Unit Vectors)")]
    end

    UI -->|"REST APIs (JSON / JWT)"| API
    API -->|"Persist Metadata"| DB
    API -->|"HTTP Ingest & Query"| AIService
    AIService -->|"Persist / Query Vectors"| VecDB
```

---

## 2. Component Breakdown

### 2.1 Frontend Tier (`frontend/`)
- **Technology**: React 18, Vite, TypeScript, Tailwind CSS, Lucide icons, React Router 7.
- **Role**: Provides a clean, responsive developer dashboard, an interactive file tree explorer, a syntax-highlighted code viewer with line-range highlighting, and a dual-purpose log investigation studio.
- **Key UX Feature**: Clicking any citation pill (`[src/auth.py:10-30]`) in the chat automatically switches to the source viewer, opens the referenced file, and highlights the exact line range.

### 2.2 Application Backend (`backend/`)
- **Technology**: Node.js, Express.js, TypeScript, Mongoose, JWT, Bcrypt.
- **Role**:
  - User authentication and bcrypt password hashing.
  - Project-level authorization boundaries (`repoAccessGuard`) ensuring tenant data isolation.
  - GitHub repository archive download and safe unpacking with Zip Slip traversal protection.
  - Conversational history persistence and metadata management.

### 2.3 AI & Retrieval Service (`ai-service/`)
- **Technology**: Python 3.11+, FastAPI, Pydantic v2, Uvicorn.
- **Role**:
  - **Structural Chunking**: Recognizes functions, classes, and language constructs across Python, JavaScript, TypeScript, Go, Java, Rust, etc., while preserving exact 1-indexed `start_line` and `end_line`.
  - **Hybrid Retrieval**: Blends dense cosine similarity and lexical BM25 token frequencies via linear rank fusion (`α = 0.65`).
  - **Grounded Generation**: Enforces strict hallucination-free generation using retrieved chunks and generates exact citations. Includes a zero-cost deterministic mock provider for instant offline testing and interviews.
  - **Log Investigation**: Parses timestamps, severities, and stack traces, redacts secrets, matches frames against repository files, and formulates a 6-section root-cause investigation report.

---

## 3. End-to-End Request Flows

### 3.1 Repository Ingestion Flow
```mermaid
sequenceDiagram
    autonumber
    actor Dev as Developer
    participant UI as Frontend
    participant Node as Node.js Backend
    participant Git as GitHub API
    participant AI as Python AI Service
    participant Vec as Vector Store

    Dev->>UI: Submit repo URL (e.g. synthetic/mini-repo)
    UI->>Node: POST /api/repositories/import (JWT)
    Node-->>UI: 202 Accepted (Status: QUEUED)
    Node->>Git: Download zipball archive
    Node->>Node: Unpack with Zip Slip validation
    Node->>Node: Filter binaries & secrets
    Node->>AI: POST /api/ingest (File contents & paths)
    AI->>AI: Code-aware structural chunking & line mapping
    AI->>AI: Generate L2 normalized embeddings
    AI->>Vec: Persist chunk records & dense vectors
    AI-->>Node: Ingest statistics (files, chunks, latency)
    Node->>Node: Update status: COMPLETED
```

### 3.2 Question Answering (RAG) Flow
```mermaid
sequenceDiagram
    autonumber
    actor Dev as Developer
    participant UI as Frontend
    participant Node as Node.js Backend
    participant AI as Python AI Service

    Dev->>UI: Ask "How are customer refunds processed?"
    UI->>Node: POST /api/chat/ask (question, repoId)
    Node->>Node: Verify repo ownership (repoAccessGuard)
    Node->>AI: POST /api/query/rag (repo_id, query)
    AI->>AI: BM25 Lexical scoring over chunk tokens
    AI->>AI: Dense semantic cosine similarity
    AI->>AI: Hybrid fusion (alpha=0.65)
    AI->>AI: Synthesize grounded response & extract [path:start-end] citations
    AI-->>Node: Return answer, citations, retrieved chunks
    Node->>Node: Persist user & assistant messages
    Node-->>UI: Return response payload
    UI->>Dev: Render answer with clickable citation pills
```
