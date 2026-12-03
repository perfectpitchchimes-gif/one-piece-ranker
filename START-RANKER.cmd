@echo off
setlocal
pushd "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install Node.js 22 LTS or later from https://nodejs.org/ and reopen this file.
  pause
  popd
  exit /b 1
)
node "%~dp0portable-local.mjs" --open
set "RANKER_EXIT=%ERRORLEVEL%"
if not "%RANKER_EXIT%"=="0" pause
popd
exit /b %RANKER_EXIT%
