@echo off
setlocal EnableDelayedExpansion
set "NO_PAUSE=0"
set "PS_ARGS="
for %%A in (%*) do (
    if /i "%%~A"=="--no-pause" (
        set "NO_PAUSE=1"
    ) else if /i "%%~A"=="-NoPause" (
        set "NO_PAUSE=1"
    ) else (
        set "PS_ARGS=!PS_ARGS! %%A"
    )
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0test-performance.ps1" !PS_ARGS!
set "EXIT_CODE=%ERRORLEVEL%"
if "%NO_PAUSE%"=="0" pause
endlocal & exit /b %EXIT_CODE%
