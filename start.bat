@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

echo ========================================
echo    Server Monitor - Start All
echo ========================================
echo.

:: ===== Check Node.js =====
where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [Error] Node.js not found, please install Node.js 18+
  echo Download: https://nodejs.org/
  echo.
  pause
  exit /b 1
)
for /f "tokens=*" %%v in ('node -v') do set NODE_VER=%%v
echo [Check] Node.js %NODE_VER%  OK

:: ===== Check deps =====
if not exist "node_modules" (
  echo [Install] First run, installing dependencies...
  call npm install --legacy-peer-deps
  if !errorlevel! neq 0 (
    echo [Error] npm install failed
    pause
    exit /b 1
  )
  echo.
)
echo [Check] Dependencies  OK

:: ===== Start backend =====
echo.
echo [1/2] Starting backend server (port 3000)...
start "Monitor-Backend" cmd /k "cd /d "%~dp0" && npx tsx server/index.ts"

:: ===== Start frontend =====
echo [2/2] Starting frontend (port 11011)...
start "Monitor-Frontend" cmd /k "cd /d "%~dp0" && npx vite"

:: ===== Open browser =====
echo.
echo [Wait] Waiting for frontend to start...
timeout /t 4 >nul
start http://localhost:5173

echo.
echo ========================================
echo          All Started!
echo ========================================
echo   Frontend:  http://localhost:11011
echo   Backend:   http://localhost:3000
echo ========================================
echo   Close the window to stop each service
echo   Or run stop.bat to stop all
echo ========================================
echo.
pause
