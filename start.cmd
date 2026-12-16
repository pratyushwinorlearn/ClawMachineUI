@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || goto runtime
where npm.cmd >nul 2>&1 || goto runtime
node -e "const [a,b]=process.versions.node.split('.').map(Number); process.exit(a>22||a===22&&b>=13?0:1)" || goto runtime
call :running && goto open
call npm.cmd ls --depth=0 --silent >nul 2>&1
if errorlevel 1 (
  call npm.cmd ci --no-audit --no-fund || goto failure
)
start "CLAW local server" /min cmd /k npm.cmd run dev
for /l %%i in (1,1,25) do (
  call :running && goto open
  timeout /t 1 /nobreak >nul
)
echo CLAW could not start. Check the local server window and port 5176.
goto failure
:running
node -e "fetch('http://127.0.0.1:5176/',{signal:AbortSignal.timeout(1400)}).then(r=>r.text()).then(t=>process.exit(t.includes('CLAW.')?0:1)).catch(()=>process.exit(1))"
exit /b %errorlevel%
:open
start "" "http://127.0.0.1:5176/"
exit /b 0
:runtime
echo Install Node.js 22.13 or newer with npm, then run start.cmd again.
:failure
pause
exit /b 1
