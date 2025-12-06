@echo off
echo ========================================
echo  NCAA Stats Backend Server
echo ========================================
echo.

cd backend

if not exist venv (
    echo Creating virtual environment...
    python -m venv venv
    echo.
)

echo Activating virtual environment...
call venv\Scripts\activate.bat

echo.
echo Installing/updating dependencies...
pip install -r requirements.txt --quiet

echo.
echo ========================================
echo  Starting Flask server on port 5000
echo ========================================
echo.
echo Backend API will be available at:
echo http://localhost:5000/api
echo.
echo Keep this window open while using the app.
echo Press Ctrl+C to stop the server.
echo.

python app.py
