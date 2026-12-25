@echo off
cd /d "%~dp0"
if exist "serve.mjs" (
  set "ENTRY=serve.mjs"
) else (
  set "ENTRY=scripts\serve.mjs"
)
where node >nul 2>&1 || (echo Node.js is required. & pause & exit /b 1)
node "%ENTRY%" --open
if errorlevel 1 pause
