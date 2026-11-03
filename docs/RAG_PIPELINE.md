# RepoPilot AI — Codebase RAG Pipeline Deep Dive

## 1. Overview

Retrieval-Augmented Generation (RAG) for source code differs fundamentally from traditional document search. Source code contains:
- Deeply nested structural boundaries (classes, functions, methods, modules).
- Exact syntactic identifiers and symbols (e.g. `InsufficientFundsError`, `verify_signature`).
- Strict requirement for line-number accuracy for developer trust and navigation.

RepoPilot AI solves these challenges through a 5-stage pipeline:

```
[1. Safe Ingestion & Filtering] 
       ↓
[2. Code-Aware Structural Chunking & Line Preservation]
       ↓
[3. Embeddings & Persistent Vector Storage]
       ↓
[4. Hybrid Retrieval (Dense Vector + BM25 Lexical Fusion)]
       ↓
[5. Grounded Prompt Synthesis & Citation Verification]
```

---

## 2. Step 1: File Ingestion & Filtering

To prevent polluting the vector index with irrelevant or noisy data, incoming repositories pass through strict eligibility checks:
- **Ignored Directories**: `node_modules`, `.git`, `dist`, `build`, `__pycache__`, `.venv`, `.next`, `target`, `vendor`.
- **Ignored Extensions**: Binary files (`.exe`, `.dll`, `.bin`), archives (`.zip`, `.tar`), media (`.png`, `.jpg`, `.mp4`), fonts (`.woff2`), documents (`.pdf`), minified bundles (`.min.js`, `.min.css`), and lockfiles (`package-lock.json`, `yarn.lock`).
- **Secret Rejection**: Files matching `.env*`, `id_rsa`, `*.pem` are rejected immediately.
- **Null-Byte Binary Check**: Scans initial 1024 bytes for `\x00`.

---

## 3. Step 2: Code-Aware Structural Chunking

Rather than naive character or word chunking (which cuts functions in half), RepoPilot AI employs language-aware structural chunking:

1. **Language Detection**: Determines language from extension (`.py`, `.ts`, `.js`, `.go`, `.java`, `.rs`, `.cpp`, etc.).
2. **Boundary Detection**: Uses compiled regex patterns to detect declarations:
   - Python: `^(?:async\s+)?(?:def|class)\s+([a-zA-Z0-9_]+)`
   - TypeScript/JavaScript: `^(?:export\s+)?(?:default\s+)?(?:function|class|interface|type|const)\s+([a-zA-Z0-9_]+)`
   - Go: `^func\s+(?:\([^)]+\)\s+)?([a-zA-Z0-9_]+)|^type\s+([a-zA-Z0-9_]+)\s+struct`
   - Java: `^(?:public|protected|private|static|\s)+[\w<>\[\]]+\s+([a-zA-Z0-9_]+)\s*\(`
3. **Line Preservation**: Every chunk maintains 1-indexed `start_line` and `end_line`.
4. **Adaptive Sliding Window**: If a function exceeds `target_chunk_lines` (default 35 lines), it is gracefully subdivided with overlapping lines (default 7 lines) while retaining exact line coordinates.

---

## 4. Step 3: Embeddings & Vector Storage

Each chunk generates a chunk header containing file path and symbol name to preserve namespace context:
`"File: src/payment_service.py Symbol: process_charge\n<code content>"`

- **Providers**:
  - `DeterministicMockEmbeddingProvider`: Produces deterministic 384-dimensional L2-normalized unit vectors via subword n-gram hashing. Guarantees 100% offline functionality, fast testing, and zero PyTorch/GPU dependency.
  - `OpenAIEmbeddingProvider`: `text-embedding-3-small` (1536 dimensions).
- **Persistent Storage**: Saved in JSON/binary format under `data/vector_stores/{repo_id}.json`, cached in memory with read-write mutex locks.

---

## 5. Step 4: Hybrid Retrieval (Dense Semantic + BM25 Lexical)

Pure semantic vector search frequently fails on exact variable names or error identifiers (e.g., `cust_102`, `PaymentGatewayTimeoutError`).
RepoPilot AI combines:

1. **Dense Vector Search**:
   - Calculates cosine similarity: `cos_sim = dot(q, v)`.
   - Captures high-level conceptual meaning (e.g. "charging customer money" maps to `process_charge`).
2. **Lexical BM25 Search**:
   - Tokenizes code into identifiers, splitting camelCase (`processCharge` -> `process`, `charge`) and snake_case (`customer_id` -> `customer`, `id`).
   - Computes IDF and document term frequencies.
   - Provides a 1.3x boost if query terms match the file path.
3. **Linear Rank Fusion**:
   $$\text{Score} = \alpha \cdot \text{Score}_{\text{dense}} + (1 - \alpha) \cdot \text{Score}_{\text{lexical}} \quad (\alpha = 0.65)$$

---

## 6. Step 5: Grounded Prompting & Citation Extraction

The system builds a grounded prompt enforcing strict instructions:
1. "Only answer based on the provided code chunks."
2. "Cite exact file and line ranges using `[filepath:start-end]`."
3. "If evidence is insufficient, explicitly state: 'Based on the provided codebase context, I cannot find sufficient evidence to answer this question.'"

The citation validation post-processor parses citations with regex, verifies that the file exists in the retrieved chunks, and attaches the snippet for one-click navigation in the UI.
