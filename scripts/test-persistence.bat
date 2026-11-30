@echo off
setlocal EnableDelayedExpansion
chcp 65001 >nul
echo ========================================================
echo [PITCHOS] KIỂM TRA BẢO TOÀN DỮ LIỆU QUA DOCKER VOLUME
echo ========================================================
echo.

set "DB_PASS=123456"
if exist ".env" (
    for /f "usebackq tokens=1,* delims==" %%A in (".env") do (
        if /i "%%A"=="MYSQL_PASSWORD" if not "%%B"=="" set "DB_PASS=%%B"
    )
)

echo [BƯỚC 1] Đếm số lượng đơn đặt sân hiện có trong MySQL...
docker exec -e MYSQL_PWD=%DB_PASS% mysql-booking mysql -uroot -e "SELECT count(*) AS total_bookings FROM pitchos_booking_db.bookings;" 2>nul
if %errorlevel% neq 0 (
    docker exec -e MYSQL_PWD=%DB_PASS% pitchos-mysql mysql -uroot -e "SELECT count(*) AS total_bookings FROM pitchos_booking_db.bookings;" 2>nul
)

echo.
echo [BƯỚC 2] Dừng toàn bộ hệ thống bằng Docker Compose (KHÔNG DÙNG cờ -v)...
echo Lệnh: docker compose down
docker compose down

echo.
echo [BƯỚC 3] Khởi động lại toàn bộ hệ thống...
echo Lệnh: docker compose up -d
docker compose up -d

echo.
echo Đang chờ MySQL khởi động lại...
set /a retries=0
:wait_mysql
set /a retries+=1
docker exec -e MYSQL_PWD=%DB_PASS% mysql-booking mysqladmin ping -h localhost -uroot --silent >nul 2>&1
if %errorlevel% equ 0 goto mysql_ready
docker exec -e MYSQL_PWD=%DB_PASS% pitchos-mysql mysqladmin ping -h localhost -uroot --silent >nul 2>&1
if %errorlevel% equ 0 goto mysql_ready
if %retries% geq 20 goto mysql_ready
ping -n 3 127.0.0.1 >nul
goto wait_mysql

:mysql_ready
echo MySQL đã sẵn sàng!

echo.
echo [BƯỚC 4] Kiểm tra lại dữ liệu đơn đặt sân sau khi restart...
docker exec -e MYSQL_PWD=%DB_PASS% mysql-booking mysql -uroot -e "SELECT id, user_id, pitch_id, total_price, status, created_at FROM pitchos_booking_db.bookings ORDER BY id DESC LIMIT 5;" 2>nul
if %errorlevel% neq 0 (
    docker exec -e MYSQL_PWD=%DB_PASS% pitchos-mysql mysql -uroot -e "SELECT id, user_id, pitch_id, total_price, status, created_at FROM pitchos_booking_db.bookings ORDER BY id DESC LIMIT 5;" 2>nul
)

echo.
echo ========================================================
echo Nếu dữ liệu các đơn cũ vẫn xuất hiện đầy đủ:
echo =^> KẾT QUẢ: ĐẠT! Dữ liệu được bảo toàn bền vững qua Named Volume.
echo ========================================================
pause
