@echo off
echo ============================================================
echo   Starting TasqOn Setup & Launch
echo ============================================================
echo.

:: Auto-restore .env files if missing
if not exist backend\.env (
    if exist backend\env.txt copy backend\env.txt backend\.env
)
if not exist frontend\.env.local (
    if exist frontend\env.txt copy frontend\env.txt frontend\.env.local
)

echo [1/2] Installing Backend Dependencies...
cd backend
call npm install
call npx prisma generate
start "TasqOn Backend (Port 5001)" cmd /k "npm run dev"
cd ..

echo.
echo [2/2] Installing Frontend Dependencies...
cd frontend
call npm install
start "TasqOn Frontend (Port 3000)" cmd /k "npm run dev"

echo.
echo ============================================================
echo   Both Servers are Launching!
echo   Frontend: http://localhost:3000
echo   Backend:  http://localhost:5001
echo ============================================================
pause
