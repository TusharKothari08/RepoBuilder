# RepoPilot AI — API Documentation

This document describes the REST APIs exposed by the Node.js application backend (Port `5000`) and the Python AI retrieval service (Port `8000`).

---

## 1. Application Backend APIs (Node.js Express — Port 5000)

All protected endpoints require the HTTP header:
`Authorization: Bearer <jwt_token>`

### 1.1 Authentication (`/api/auth`)

#### `POST /api/auth/register`
Creates a new developer account.
- **Request Body**:
  ```json
  {
    "username": "jane_doe",
    "email": "jane@example.com",
    "password": "Password123!"
  }
  ```
- **Response** (`201 Created`):
  ```json
  {
    "success": true,
    "data": {
      "token": "eyJhbGciOi...",
      "user": { "id": "660c1...", "username": "jane_doe", "email": "jane@example.com", "role": "developer" }
    }
  }
  ```

#### `POST /api/auth/login`
Authenticates existing user and returns JWT token.
- **Response** (`200 OK`):
  ```json
  {
    "success": true,
    "data": { "token": "...", "user": { ... } }
  }
  ```

#### `GET /api/auth/me`
Retrieves current authenticated user profile.

---

### 1.2 Repository Management (`/api/repositories`)

#### `POST /api/repositories/import`
Queues a public GitHub repository or local synthetic repo for ingestion.
- **Request Body**:
  ```json
  {
    "url": "https://github.com/facebook/react",
    "branch": "main"
  }
  ```
- **Response** (`202 Accepted`):
  ```json
  {
    "success": true,
    "message": "Repository import queued.",
    "data": {
      "_id": "660c2...",
      "fullName": "facebook/react",
      "status": "QUEUED",
      "branch": "main"
    }
  }
  ```

#### `GET /api/repositories`
Lists all repositories imported by the current user.

#### `GET /api/repositories/:repoId`
Retrieves repository status, chunk count, file count, and indexed timestamp.

#### `GET /api/repositories/:repoId/tree`
Returns the recursive directory file tree for the codebase explorer.

#### `GET /api/repositories/:repoId/file?path=src/auth.py`
Reads source code file contents for syntax-highlighted viewer (includes path traversal protection).

#### `DELETE /api/repositories/:repoId`
Removes repository record, deletes local extracted files, and clears vector store index.

---

### 1.3 Codebase Assistant & RAG (`/api/chat`)

#### `POST /api/chat/ask`
Submits a natural-language question grounded in the repository.
- **Request Body**:
  ```json
  {
    "repoId": "660c2...",
    "question": "How are customer refunds processed?",
    "conversationId": "660c3..."
  }
  ```
- **Response** (`200 OK`):
  ```json
  {
    "success": true,
    "data": {
      "conversationId": "660c3...",
      "userMessage": { "content": "How are customer refunds processed?" },
      "assistantMessage": {
        "content": "Customer refunds are handled by `refund_transaction` in `[src/payment_service.py:45-72]`...",
        "citations": [
          { "filePath": "src/payment_service.py", "startLine": 45, "endLine": 72, "snippet": "..." }
        ],
        "latencyMs": 42.1,
        "confidenceScore": 0.89
      }
    }
  }
  ```

---

### 1.4 Application Log Investigation (`/api/investigations`)

#### `POST /api/investigations/analyze`
Submits application logs for stack trace extraction and codebase correlation.
- **Request Body**:
  ```json
  {
    "repoId": "660c2...",
    "logContent": "2026-10-31 14:15:02 [ERROR] InsufficientFundsError...",
    "fileName": "payment_failure.log"
  }
  ```
- **Response** (`200 OK`):
  ```json
  {
    "success": true,
    "data": {
      "totalLogLines": 12,
      "errorCount": 1,
      "parsedStackTraces": [
        { "filePath": "src/payment_service.py", "lineNumber": 29, "functionName": "process_charge", "matchedInRepo": true }
      ],
      "hypotheses": [
        {
          "hypothesisId": "hyp-1",
          "title": "Exception Triggered in Application Logic Path",
          "probability": "HIGH",
          "suggestedFix": "Inspect input validation and error handling in src/payment_service.py..."
        }
      ],
      "reportSections": { ... }
    }
  }
  ```

---

## 2. AI & Retrieval Service APIs (Python FastAPI — Port 8000)

- `GET /api/health`: Service telemetry, active embedding model, active LLM model.
- `POST /api/ingest`: Ingests files or disk folder, chunks code, computes vectors, persists index.
- `POST /api/query/search`: Hybrid dense + lexical search returning ranked chunks.
- `POST /api/query/rag`: Grounded Q&A prompt assembly, generation, and citation extraction.
- `POST /api/investigate`: Log parsing, stack trace correlation, and root cause report formulation.
- `POST /api/evaluation/run/{repo_id}`: Executes benchmark evaluation suite and reports Hits, Recall@K, and MRR.
