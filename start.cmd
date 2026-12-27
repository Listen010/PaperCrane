@echo off
setlocal
cd /d "%~dp0"
if exist ".\runtime\node.exe" (
  ".\runtime\node.exe" scripts\launch.mjs
  if errorlevel 1 (
    pause
    exit /b 1
  )
  exit /b 0
)
where node >nul 2>&1
if errorlevel 1 (
  echo Please install Node.js 24 or later from https://nodejs.org/
  pause
  exit /b 1
)
node scripts\launch.mjs
if errorlevel 1 pause
