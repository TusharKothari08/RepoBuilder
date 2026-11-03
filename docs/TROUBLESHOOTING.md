# RepoPilot AI — Troubleshooting Guide

This guide provides resolutions for common setup, startup, and testing scenarios on Windows and Linux/macOS.

---

## 1. Port Conflicts

RepoPilot AI uses standard ports:
- **Frontend**: Port `5173` (development) or `80` (Docker)
- **Backend**: Port `5000`
- **AI Service**: Port `8000`
- **MongoDB**: Port `27017`

### Checking and Releasing Ports on Windows PowerShell:
```powershell
# Check which process is using port 5000 or 8000
Get-NetTCPConnection -LocalPort 5000 -ErrorAction SilentlyContinue | Select-Object OwningProcess

# Stop process by PID if needed
Stop-Process -Id <PID> -Force
```

---

## 2. MongoDB Not Installed Locally

If MongoDB is not installed on your Windows machine:
- The backend automatically detects connection failure and logs:
  `[Database Warning] Could not connect to MongoDB ... Running in memory/fallback mode for development/testing.`
- Alternatively, launch MongoDB using Docker:
  ```powershell
  docker run -d -p 27017:27017 --name mongo-dev mongo:6.0
  ```

---

## 3. GitHub API Rate Limits (403 Forbidden)

Unauthenticated requests to `api.github.com` have a limit of 60 requests/hour per IP.
- **Solution 1**: Add your personal GitHub token in `backend/.env`:
  `GITHUB_TOKEN=ghp_yourpersonaltokenhere`
- **Solution 2 (Offline Demo)**: Use the built-in synthetic demo repository by clicking **"Load Synthetic Demo Repo"** or entering `synthetic/mini-repo` in the repository import modal. This loads locally without any internet or GitHub API calls!

---

## 4. Python Environment on Windows

If `python` defaults to the Microsoft Store alias instead of the installed Python binary:
- Use the direct executable path:
  `C:\Users\<user>\AppData\Local\Python\bin\python.exe`
- Or disable the execution alias in:
  *Windows Settings > Apps > Advanced app settings > App execution aliases > Turn off python.exe*.

---

## 5. Running Full Test Suites

### Python AI Service Tests:
```powershell
cd RepoPilot-AI\ai-service
python -m pytest tests -v
```

### Node.js Backend Tests:
```powershell
cd RepoPilot-AI\backend
npm test
```

### Frontend Production Build Check:
```powershell
cd RepoPilot-AI\frontend
npm run build
```
