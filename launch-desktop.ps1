$ErrorActionPreference = "Stop"
Write-Host "Launching ERGOU QUANT V1.0 Native Desktop App (二狗量化实验室桌面客户端)..." -ForegroundColor Cyan

$env:ELECTRON_MIRROR = "https://npmmirror.com/mirrors/electron/"
$env:ELECTRON_BUILDER_BINARIES_MIRROR = "https://npmmirror.com/mirrors/electron-builder-binaries/"

# Ensure frontend production bundle is up-to-date
if (-not (Test-Path "$PSScriptRoot\frontend\dist")) {
    Push-Location "$PSScriptRoot\frontend"
    npm run build
    Pop-Location
}

# Launch Electron native desktop window (auto-starts local Python quant engine)
Push-Location "$PSScriptRoot\desktop"
if (-not (Test-Path ".\node_modules\electron\dist\electron.exe")) {
    Write-Host "Downloading Electron desktop runtime via China mirror..." -ForegroundColor Yellow
    node .\node_modules\electron\install.js
}
& ".\node_modules\.bin\electron.cmd" .
Pop-Location
