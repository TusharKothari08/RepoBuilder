$ErrorActionPreference = "Stop"

# Detect Python executable
$pythonExe = if (Get-Command py -ErrorAction SilentlyContinue) { 
    "py" 
} elseif (Test-Path "$env:LOCALAPPDATA\Python\bin\python.exe") { 
    "$env:LOCALAPPDATA\Python\bin\python.exe" 
} else { 
    "python" 
}

Write-Host "=========================================" -ForegroundColor Cyan
Write-Host " RepoPilot AI - AI & Retrieval Service   " -ForegroundColor Cyan
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host "Using Python engine: $pythonExe" -ForegroundColor Yellow

Set-Location "$PSScriptRoot\ai-service"

# Install or verify dependencies if needed
Write-Host "Starting FastAPI server on http://localhost:8000..." -ForegroundColor Green
& $pythonExe -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
