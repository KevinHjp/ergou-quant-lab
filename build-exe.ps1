$ErrorActionPreference = "Stop"
Write-Host "=== ERGOU QUANT V1.0 Windows EXE Builder ===" -ForegroundColor Cyan

$env:ELECTRON_MIRROR = "https://npmmirror.com/mirrors/electron/"
$env:ELECTRON_BUILDER_BINARIES_MIRROR = "https://npmmirror.com/mirrors/electron-builder-binaries/"

Write-Host "[1/3] Building React + ECharts frontend..." -ForegroundColor Yellow
Push-Location "$PSScriptRoot\frontend"
npm run build
Pop-Location

Write-Host "[2/3] Building standalone Python backend (ergou-backend.exe)..." -ForegroundColor Yellow
Push-Location "$PSScriptRoot\backend"
& ".\.venv\Scripts\pyinstaller.exe" --onedir --noconfirm --clean --console --name ergou-backend `
  --hidden-import uvicorn.logging `
  --hidden-import uvicorn.loops.auto `
  --hidden-import uvicorn.protocols.http.auto `
  --hidden-import uvicorn.protocols.http.h11_impl `
  --hidden-import uvicorn.lifespan.on `
  --exclude-module scipy --exclude-module matplotlib --exclude-module tkinter --exclude-module PIL --exclude-module pytest `
  run_server.py
Pop-Location

Write-Host "[3/3] Packaging Electron Windows Installer & Portable EXE..." -ForegroundColor Yellow
Push-Location "$PSScriptRoot\desktop"
npm run dist
Pop-Location

Write-Host "Build completed! Outputs in desktop\release\" -ForegroundColor Green
Get-ChildItem "$PSScriptRoot\desktop\release" | Select-Object Name, Length, LastWriteTime
