@echo off
setlocal
cd /d "%~dp0"
set "ALPHANEXUS_NODE="
where node >nul 2>&1
if not errorlevel 1 (
    node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 22 ? 0 : 1)" >nul 2>&1
    if not errorlevel 1 set "ALPHANEXUS_NODE=node"
)
if not defined ALPHANEXUS_NODE if exist "%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" set "ALPHANEXUS_NODE=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if not defined ALPHANEXUS_NODE (
    echo Node.js 22 or newer is required. Install Node.js and try again.
    pause
    exit /b 1
)
"%ALPHANEXUS_NODE%" scripts/dev.mjs
if errorlevel 1 pause
