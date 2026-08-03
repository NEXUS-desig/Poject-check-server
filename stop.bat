@echo off
title Server Monitor - Stop All
echo ========================================
echo    Server Monitor - Stop All
echo ========================================
echo.

echo [Stop] Closing backend (tsx/server)...
taskkill /fi "WINDOWTITLE eq Monitor-Backend*" /f >nul 2>nul
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3000" ^| findstr "LISTENING"') do (
  taskkill /pid %%a /f >nul 2>nul
  echo         Killed PID %%a
)

echo [Stop] Closing frontend (vite)...
taskkill /fi "WINDOWTITLE eq Monitor-Frontend*" /f >nul 2>nul
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":11011" ^| findstr "LISTENING"') do (
  taskkill /pid %%a /f >nul 2>nul
  echo         Killed PID %%a
)

echo.
echo ========================================
echo          All Stopped
echo ========================================
echo.
pause
