@echo off
echo ========================================
echo XGBoost Backend Setup
echo ========================================
echo.

cd backend

echo [1/3] Installing Python dependencies...
pip install -r requirements.txt

echo.
echo [2/3] Creating models directory...
if not exist "models" mkdir models

echo.
echo [3/3] Testing backend...
echo Starting Flask server in background...
start /B python app.py

timeout /t 5 /nobreak >nul

echo.
echo ========================================
echo Setup Complete!
echo ========================================
echo.
echo Backend running on: http://localhost:5000
echo API Health Check: http://localhost:5000/api/health
echo.
echo To stop the backend: 
echo   taskkill /F /IM python.exe
echo.
pause
