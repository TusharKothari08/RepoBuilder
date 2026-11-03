$ErrorActionPreference = "Stop"

Write-Host "=========================================" -ForegroundColor Cyan
Write-Host " RepoPilot AI - React Developer UI       " -ForegroundColor Cyan
Write-Host "=========================================" -ForegroundColor Cyan

Set-Location "$PSScriptRoot\frontend"
Write-Host "Starting Vite frontend server on http://localhost:5173..." -ForegroundColor Green
npm run dev
