$ErrorActionPreference = "Stop"

Write-Host "=========================================" -ForegroundColor Cyan
Write-Host " RepoPilot AI - Application Backend      " -ForegroundColor Cyan
Write-Host "=========================================" -ForegroundColor Cyan

Set-Location "$PSScriptRoot\backend"
Write-Host "Starting Node.js Express server on http://localhost:5000..." -ForegroundColor Green
npm run dev
