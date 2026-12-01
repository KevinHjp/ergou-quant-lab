$ErrorActionPreference = "Stop"
Write-Host "Starting ERGOU QUANT V1.0 (二狗量化实验室)..." -ForegroundColor Cyan

# Ensure frontend build exists so FastAPI serves everything on http://127.0.0.1:8000
if (-not (Test-Path "$PSScriptRoot\frontend\dist")) {
    Write-Host "Building frontend..." -ForegroundColor Yellow
    Push-Location "$PSScriptRoot\frontend"
    npm run build
    Pop-Location
}

Write-Host "Launching unified server at http://127.0.0.1:8000" -ForegroundColor Green
Push-Location "$PSScriptRoot\backend"
& ".\.venv\Scripts\python.exe" -m uvicorn app.main:app --host 127.0.0.1 --port 8000
Pop-Location
