@echo off
setlocal EnableDelayedExpansion

set "NO_PAUSE=0"
if /i "%~1"=="--no-pause" set "NO_PAUSE=1"
set "TMP_BODY=%TEMP%\pitchos_hc_body.tmp"
set "TMP_CODE=%TEMP%\pitchos_hc_code.tmp"

echo ============================================================================
echo [PITCHOS - TH9-10] HEALTH PROBES (LIVENESS / READINESS), METRICS ^& SECURITY
echo ============================================================================
echo Timestamp: %DATE% %TIME%
echo.

call :check_service "1. Service Registry (:8761)" "http://localhost:8761"
call :check_service "2. Auth Service     (:8081)" "http://localhost:8081"
call :check_service "3. Pitch Instance 1 (:8082)" "http://localhost:8082"
call :check_service "4. Pitch Instance 2 (:8084)" "http://localhost:8084"
call :check_service "5. Booking Service  (:8083)" "http://localhost:8083"

if exist "%TMP_BODY%" del /q "%TMP_BODY%" >nul 2>&1
if exist "%TMP_CODE%" del /q "%TMP_CODE%" >nul 2>&1

echo ============================================================================
echo Ghi chu danh gia theo TH9-10:
echo  - /actuator/health/liveness  : Chi phan anh tien trinh JVM con song
echo  - /actuator/health/readiness : Phan anh dich vu + ket noi DB san sang
echo  - /actuator/metrics          : Chi so hieu nang http.server.requests
echo  - /actuator/env              : PHAI bi chan (HTTP 404, khong duoc 200)
echo ============================================================================
if "%NO_PAUSE%"=="0" pause
endlocal
exit /b 0

:check_service
set "SVC_NAME=%~1"
set "BASE_URL=%~2"
echo ----------------------------------------------------------------------------
echo %SVC_NAME%  [%BASE_URL%]
echo ----------------------------------------------------------------------------
call :probe "health   " "%BASE_URL%/actuator/health"
call :probe "liveness " "%BASE_URL%/actuator/health/liveness"
call :probe "readiness" "%BASE_URL%/actuator/health/readiness"
call :probe_metrics "%BASE_URL%/actuator/metrics/http.server.requests"
call :probe_env "%BASE_URL%/actuator/env"
echo.
goto :eof

:probe
set "P_LABEL=%~1"
set "P_URL=%~2"
curl.exe -s --max-time 3 -o "%TMP_BODY%" -w "%%{http_code}" "%P_URL%" > "%TMP_CODE%" 2>nul
set "CODE=000"
if exist "%TMP_CODE%" set /p CODE=<"%TMP_CODE%"
set "BODY="
if exist "%TMP_BODY%" set /p BODY=<"%TMP_BODY%"
if "%CODE%"=="200" (
    echo   [OK  ] %P_LABEL% : HTTP %CODE%  !BODY!
) else if "%CODE%"=="503" (
    echo   [DOWN] %P_LABEL% : HTTP %CODE%  !BODY!
) else if "%CODE%"=="404" (
    echo   [N/A ] %P_LABEL% : HTTP 404  ^(Chua bat probe tren service nay^)
) else if "%CODE%"=="000" (
    echo   [FAIL] %P_LABEL% : Khong ket noi duoc ^(Service dang tat hoac timeout^)
) else (
    echo   [WARN] %P_LABEL% : HTTP %CODE%  !BODY!
)
goto :eof

:probe_metrics
set "M_URL=%~1"
curl.exe -s --max-time 3 -o "%TMP_BODY%" -w "%%{http_code}" "%M_URL%" > "%TMP_CODE%" 2>nul
set "CODE=000"
if exist "%TMP_CODE%" set /p CODE=<"%TMP_CODE%"
if "%CODE%"=="200" (
    for /f "usebackq delims=" %%M in (`powershell -NoProfile -Command "$j = Get-Content -Raw '%TMP_BODY%' | ConvertFrom-Json; $c = ($j.measurements | Where-Object { $_.statistic -eq 'COUNT' }).value; $t = ($j.measurements | Where-Object { $_.statistic -eq 'TOTAL_TIME' }).value; $mx = ($j.measurements | Where-Object { $_.statistic -eq 'MAX' }).value; Write-Output ('count=' + [math]::Round($c,0) + ', totalTime=' + [math]::Round($t,3) + 's, max=' + [math]::Round($mx,3) + 's')"`) do (
        echo   [OK  ] metrics   : HTTP 200  ^(http.server.requests: %%M^)
    )
) else if "%CODE%"=="404" (
    echo   [N/A ] metrics   : HTTP 404  ^(Chua mo /actuator/metrics hoac chua co request^)
) else if "%CODE%"=="000" (
    echo   [FAIL] metrics   : Khong ket noi duoc
) else (
    echo   [WARN] metrics   : HTTP %CODE%
)
goto :eof

:probe_env
set "E_URL=%~1"
curl.exe -s --max-time 3 -o nul -w "%%{http_code}" "%E_URL%" > "%TMP_CODE%" 2>nul
set "CODE=000"
if exist "%TMP_CODE%" set /p CODE=<"%TMP_CODE%"
if "%CODE%"=="404" (
    echo   [SAFE] env check : HTTP 404  ^(Da khoa endpoint nhay cam /actuator/env^)
) else if "%CODE%"=="401" (
    echo   [SAFE] env check : HTTP 401  ^(Duoc bao ve xac thuc^)
) else if "%CODE%"=="403" (
    echo   [SAFE] env check : HTTP 403  ^(Bi cam truy cap^)
) else if "%CODE%"=="000" (
    echo   [FAIL] env check : Khong ket noi duoc
) else (
    echo   [RISK] env check : HTTP %CODE%  ^(CANH BAO: /actuator/env dang bi lo^)
)
goto :eof
