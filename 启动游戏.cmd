@echo off
setlocal
cd /d "%~dp0"
where.exe node.exe >nul 2>nul || (
 echo Please install Node.js 24 before starting the game.
 pause
 exit /b 1
)
set HOST=127.0.0.1
set PORT=3288
set NODE_ENV=production
curl.exe --noproxy "*" -fsS http://127.0.0.1:3288/logo.svg 2>nul | findstr /C:"crispEdges" >nul && (
 start "" "http://127.0.0.1:3288/"
 exit /b 0
)
set ARENA_INSTALL=0
if not exist node_modules\ws\package.json set ARENA_INSTALL=1
if not exist node_modules\ip2region\data\ip2region_v6.xdb set ARENA_INSTALL=1
if "%ARENA_INSTALL%"=="1" (
 call npm.cmd ci --omit=dev
 if errorlevel 1 (
  pause
  exit /b 1
 )
)
echo Opening http://127.0.0.1:3288/ - leave this window running.
start "" /b powershell.exe -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 2; Start-Process 'http://127.0.0.1:3288/'"
node server.js
if errorlevel 1 pause
