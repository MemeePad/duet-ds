@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js to use this local launcher. & pause & exit /b 1)
start "" "http://127.0.0.1:4786"
node serve.mjs
