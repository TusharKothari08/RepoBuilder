# Contributing to RepoPilot AI

Thank you for your interest in contributing to **RepoPilot AI**! We welcome contributions from developers, researchers, and open-source enthusiasts.

## Code of Conduct
Please treat all contributors with respect and professionalism.

## Getting Started

1. **Fork the repository** on GitHub.
2. **Clone your fork**:
   ```bash
   git clone https://github.com/your-username/RepoPilot-AI.git
   cd RepoPilot-AI
   ```
3. **Set up local development**:
   ```bash
   # Option A: One-command launch with PowerShell
   .\start-all.ps1

   # Option B: Docker Compose
   docker compose up --build
   ```

## Development Standards

### Application Backend (Node.js & TypeScript)
* Run tests before submitting: `npm test` inside `backend/`
* Ensure clean TypeScript compilation: `npm run build`

### AI Service (Python & FastAPI)
* Follow PEP 8 guidelines.
* Run pytest suite: `pytest tests -v` inside `ai-service/`
* Keep chunk line offsets strictly mapped to indexed source lines.

### Frontend (React & Tailwind CSS)
* Maintain the design system in `frontend/src/index.css`.
* Verify production build: `npm run build` inside `frontend/`

## Submitting Pull Requests
* Branch naming: `feature/short-description` or `fix/issue-description`
* Ensure CI pipeline checks pass on all pull requests.
* Provide a descriptive PR summary explaining changes and testing steps.
