# NCAA Stats Backend Server Startup Script
Write-Host "========================================" -ForegroundColor Cyan
Write-Host " NCAA Stats Backend Server" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

Set-Location backend

if (-not (Test-Path venv)) {
    Write-Host "Creating virtual environment..." -ForegroundColor Yellow
    python -m venv venv
    Write-Host ""
}

Write-Host "Activating virtual environment..." -ForegroundColor Yellow
.\venv\Scripts\Activate.ps1

Write-Host ""
Write-Host "Installing/updating dependencies..." -ForegroundColor Yellow
pip install -r requirements.txt --quiet

Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host " Starting Flask server on port 5000" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""
Write-Host "Backend API will be available at:" -ForegroundColor White
Write-Host "http://localhost:5000/api" -ForegroundColor Cyan
Write-Host ""
Write-Host "Keep this window open while using the app." -ForegroundColor Yellow
Write-Host "Press Ctrl+C to stop the server." -ForegroundColor Yellow
Write-Host ""

python app.py
