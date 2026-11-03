Write-Host "=================================================" -ForegroundColor Cyan
Write-Host " Launching RepoPilot AI Full Stack Platform      " -ForegroundColor Cyan
Write-Host "=================================================" -ForegroundColor Cyan

$aiScript = Join-Path $PSScriptRoot "start-ai.ps1"
$backendScript = Join-Path $PSScriptRoot "start-backend.ps1"
$frontendScript = Join-Path $PSScriptRoot "start-frontend.ps1"

Write-Host "[1/3] Launching AI & Retrieval Service (Port 8000)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-ExecutionPolicy", "Bypass", "-File", "$aiScript"

Start-Sleep -Seconds 2

Write-Host "[2/3] Launching Application Backend (Port 5000)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-ExecutionPolicy", "Bypass", "-File", "$backendScript"

Start-Sleep -Seconds 2

Write-Host "[3/3] Launching React Frontend (Port 5173)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-ExecutionPolicy", "Bypass", "-File", "$frontendScript"

Write-Host ""
Write-Host "[SUCCESS] All 3 services launched in separate PowerShell windows!" -ForegroundColor Green
Write-Host "Open your browser at: http://localhost:5173" -ForegroundColor White
Write-Host "Explore the platform, connect your GitHub account, or use Quickstart Guest Access." -ForegroundColor Cyan
