# RepoPilot AI — Technical Placement Interview Guide

This guide is specifically designed for technical interviews (SDE, Full-Stack, GenAI/RAG roles), highlighting architectural decisions, design tradeoffs, and system rationale.

---

## 1. High-Impact Elevator Pitch (30 Seconds)

> *"I designed and built **RepoPilot AI**, a full-stack RAG-powered codebase assistant and log investigation platform. Developers connect GitHub repositories, explore the file tree, and ask natural language questions. It uses language-aware structural chunking with line number tracking and a hybrid retrieval engine combining dense vector cosine similarity with BM25 lexical token matching. When a citation like `[src/auth.py:10-30]` is returned, clicking it instantly opens that file in the integrated source viewer and highlights the exact lines. It also includes an automated log investigation module that parses stack traces, redacts secrets, matches frames against repository code, and generates structured root-cause hypotheses."*

---

## 2. Core Architectural Questions & Answers

### Q1: Why separate Node.js for the API and Python for AI retrieval?
**Answer**:
- **Separation of Concerns**: Node.js with Express and TypeScript excels at non-blocking I/O, REST endpoints, JWT authentication, user sessions, and stream handling.
- **AI Ecosystem Alignment**: Python is the lingua franca of data engineering, vector embeddings, BM25 text rankers, and scientific computation.
- **Independent Scalability**: In production, the vector search and chunking pipeline is compute- and memory-intensive and can be scaled horizontally on GPU or memory-optimized clusters independently of the I/O-bound web application.

### Q2: Why use Hybrid Retrieval (Dense + BM25) instead of pure dense embeddings?
**Answer**:
- Dense semantic embeddings capture conceptual meaning (e.g., "charge customer" matches `process_charge`), but struggle on exact syntactical tokens, variable identifiers, function names, and error codes (e.g. `PaymentGatewayTimeoutError`, `cust_102`).
- BM25 lexical search provides exact keyword matching with inverted indices and IDF scoring.
- By combining dense and lexical search via Linear Rank Fusion ($\text{Score} = 0.65 \cdot \text{Dense} + 0.35 \cdot \text{BM25}$), we achieve high semantic comprehension without losing exact keyword recall.

### Q3: How do you prevent hallucinations in codebase question-answering?
**Answer**:
- **Strict Grounding Instructions**: The system prompt orders the model to answer *only* using provided context snippets and mandates stating "cannot find sufficient evidence" when context is missing.
- **Line Preservation**: Chunks store exact 1-indexed `start_line` and `end_line` metadata.
- **Citation Extraction & Verification**: The response pipeline parses citations with regex (`[filepath:start-end]`) and validates that the cited file and lines exist in the actual retrieved chunks before rendering.

### Q4: What security safeguards did you implement for repository import and log uploads?
**Answer**:
- **Zip Slip Vulnerability Defense**: When unpacking repository archives, we verify that `path.resolve(destination, relativePath).startsWith(destination)` to prevent path traversal attacks from malicious archives.
- **Project Isolation**: Every repository query checks ownership via `repoAccessGuard` middleware to prevent unauthorized multi-tenant access.
- **Log Secret Redaction**: Uploaded logs are scrubbed with regex to replace Bearer tokens, passwords, and API keys with `[REDACTED]` before storage or reasoning.
- **Passive Code Analysis**: Imported code is parsed as passive text; no code is ever executed or compiled on the host.

### Q5: How does the application operate without paid LLM API keys?
**Answer**:
- We implemented a deterministic grounded RAG engine and embedding provider. It computes L2-normalized 384-dimensional unit vectors using deterministic subword n-gram hashing and synthesizes technical explanations citing exact file and line ranges from top retrieved chunks.
- This allows 100% offline demonstration, local unit testing, and instant evaluation without needing OpenAI or Anthropic credit.
