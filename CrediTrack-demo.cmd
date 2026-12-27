@echo off
title CrediTrack demo
cd /d "%~dp0"
where node >nul 2>nul || (echo CrediTrack needs Node.js 22 or newer: https://nodejs.org & pause & exit /b 1)
for %%d in (dev app admin) do if not exist "%%d\node_modules" (echo Installing %%d... & call npm install --prefix %%d)
node dev\dev.mjs demo
pause
