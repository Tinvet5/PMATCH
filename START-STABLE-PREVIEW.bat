@echo off
setlocal
cd /d "%~dp0"
title PLUGIN MATCH - Stable Preview

echo ==========================================================
echo   PLUGIN MATCH - STABLE LOCAL PREVIEW
echo ==========================================================
echo.
echo This preview does NOT use Live Server hot reload.
echo Keep this window open while testing the site.
echo.

set PORT=8080
start "" "http://127.0.0.1:%PORT%/index.html"

where py >nul 2>nul
if %errorlevel%==0 (
  py -3 -m http.server %PORT% --bind 127.0.0.1
  goto :end
)

where python >nul 2>nul
if %errorlevel%==0 (
  python -m http.server %PORT% --bind 127.0.0.1
  goto :end
)

echo.
echo Python was not found on PATH.
echo Open a terminal in this folder and run:
echo   python -m http.server %PORT%
echo.
pause

:end
endlocal
