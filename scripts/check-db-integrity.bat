@echo off
setlocal EnableDelayedExpansion

set "LABEL=SNAPSHOT"
set "NO_PAUSE=0"

for %%A in (%*) do (
    if /i "%%~A"=="--no-pause" (
        set "NO_PAUSE=1"
    ) else (
        set "LABEL=%%~A"
    )
)

set "DB_PASS=123456"
if exist ".env" (
    for /f "usebackq tokens=1,* delims==" %%A in (".env") do (
        if /i "%%A"=="MYSQL_PASSWORD" if not "%%B"=="" set "DB_PASS=%%B"
    )
)

echo ============================================================================
echo [PITCHOS - TH9-10] KIEM CHUNG TOAN VEN DU LIEU CSDL [%LABEL%]
echo ============================================================================
echo Timestamp: %DATE% %TIME%
echo.

echo [1] Trang thai 3 container MySQL (Database-per-Service):
docker ps -a --filter "name=mysql-" --format "table {{.Names}}\t{{.Status}}"
echo.

echo [2] Thong ke ban ghi tren Auth DB (pitchos_user_db.users):
docker exec -e MYSQL_PWD=%DB_PASS% mysql-auth mysql -uroot -e "SELECT COUNT(*) AS total_users FROM pitchos_user_db.users;" 2>nul
if %errorlevel% neq 0 echo   [WARN] Khong truy van duoc mysql-auth (container dang tat hoac chua san sang)
echo.

echo [3] Danh sach san bong tren Pitch DB (pitchos_pitch_db.pitches):
docker exec -e MYSQL_PWD=%DB_PASS% mysql-pitch mysql -uroot -e "SELECT id, name, price_per_hour, status FROM pitchos_pitch_db.pitches ORDER BY id;" 2>nul
if %errorlevel% neq 0 echo   [WARN] Khong truy van duoc mysql-pitch (container dang tat hoac chua san sang)
echo.

echo [4] Kiem tra bang bookings tren Booking DB (pitchos_booking_db.bookings):
docker exec -e MYSQL_PWD=%DB_PASS% mysql-booking mysql -uroot -e "SELECT COUNT(*) AS total_bookings FROM pitchos_booking_db.bookings;" 2>nul
if %errorlevel% neq 0 (
    echo   [WARN] Khong truy van duoc mysql-booking ^(container dang tat hoac chua san sang^)
    goto :done
)

echo.
echo [5] Kiem tra ban ghi bat thuong (gia ^<= 0 hoac end_time ^<= start_time):
docker exec -e MYSQL_PWD=%DB_PASS% mysql-booking mysql -uroot -e "SELECT COUNT(*) AS invalid_bookings FROM pitchos_booking_db.bookings WHERE total_price <= 0 OR end_time <= start_time;" 2>nul

echo.
echo [6] 10 don dat san moi nhat:
docker exec -e MYSQL_PWD=%DB_PASS% mysql-booking mysql -uroot -N -e "SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA='pitchos_booking_db' AND TABLE_NAME='bookings' AND COLUMN_NAME='idempotency_key';" > "%TEMP%\pitchos_col.tmp" 2>nul
set "HAS_IDEM=0"
if exist "%TEMP%\pitchos_col.tmp" set /p HAS_IDEM=<"%TEMP%\pitchos_col.tmp"
if exist "%TEMP%\pitchos_col.tmp" del /q "%TEMP%\pitchos_col.tmp" >nul 2>&1

if "%HAS_IDEM%"=="1" (
    docker exec -e MYSQL_PWD=%DB_PASS% mysql-booking mysql -uroot -e "SELECT id, user_id, pitch_id, start_time, end_time, total_price, status, idempotency_key FROM pitchos_booking_db.bookings ORDER BY id DESC LIMIT 10;" 2>nul
    echo.
    echo [7] Kiem tra trung lap idempotency_key (Expected: 0 dong):
    docker exec -e MYSQL_PWD=%DB_PASS% mysql-booking mysql -uroot -e "SELECT idempotency_key, COUNT(*) AS dup_count FROM pitchos_booking_db.bookings WHERE idempotency_key IS NOT NULL GROUP BY idempotency_key HAVING COUNT(*) > 1;" 2>nul
) else (
    echo   [INFO] Cot idempotency_key chua co trong volume hien tai ^(Baseline KT2^)
    docker exec -e MYSQL_PWD=%DB_PASS% mysql-booking mysql -uroot -e "SELECT id, user_id, pitch_id, start_time, end_time, total_price, status FROM pitchos_booking_db.bookings ORDER BY id DESC LIMIT 10;" 2>nul
)

:done
echo.
echo ============================================================================
echo Hoan tat kiem chung toan ven CSDL [%LABEL%].
echo ============================================================================
if "%NO_PAUSE%"=="0" pause
endlocal
exit /b 0
