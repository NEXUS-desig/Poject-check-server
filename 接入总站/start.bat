@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

echo ========================================
echo    Server Monitor - Client
echo    First run: npm install
echo ========================================
echo.

:: Check Node.js
where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [Error] Node.js not found, please install Node.js 18+
  echo Download: https://nodejs.org/
  pause
  exit /b 1
)

:: Check deps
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

:: Start
echo [Start] Monitor client starting...
echo.
node index.js

pause
