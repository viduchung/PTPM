#!/bin/bash
# ============================================================================
# [PITCHOS - TH9-10] KIEM CHUNG TOAN VEN DU LIEU CSDL (TRUOC / SAU LOI)
# ============================================================================

LABEL="${1:-SNAPSHOT}"
DB_PASS="123456"
if [ -f ".env" ]; then
    env_pass=$(grep -E '^MYSQL_PASSWORD=' .env | cut -d '=' -f2- | tr -d '\r')
    if [ -n "$env_pass" ]; then DB_PASS="$env_pass"; fi
fi

echo "============================================================================"
echo "[PITCHOS - TH9-10] KIEM CHUNG TOAN VEN DU LIEU CSDL [$LABEL]"
echo "============================================================================"
echo "Timestamp: $(date '+%Y-%m-%d %H:%M:%S')"
echo ""

echo "[1] Trang thai 3 container MySQL:"
docker ps -a --filter "name=mysql-" --format "table {{.Names}}\t{{.Status}}"
echo ""

echo "[2] Auth DB (pitchos_user_db.users):"
docker exec -e MYSQL_PWD="$DB_PASS" mysql-auth mysql -uroot -e "SELECT COUNT(*) AS total_users FROM pitchos_user_db.users;" 2>/dev/null || echo "  [WARN] Khong truy van duoc mysql-auth"
echo ""

echo "[3] Pitch DB (pitchos_pitch_db.pitches):"
docker exec -e MYSQL_PWD="$DB_PASS" mysql-pitch mysql -uroot -e "SELECT id, name, price_per_hour, status FROM pitchos_pitch_db.pitches ORDER BY id;" 2>/dev/null || echo "  [WARN] Khong truy van duoc mysql-pitch"
echo ""

echo "[4] Booking DB (pitchos_booking_db.bookings):"
if ! docker exec -e MYSQL_PWD="$DB_PASS" mysql-booking mysql -uroot -e "SELECT COUNT(*) AS total_bookings FROM pitchos_booking_db.bookings;" 2>/dev/null; then
    echo "  [WARN] Khong truy van duoc mysql-booking"
    exit 0
fi

echo ""
echo "[5] Ban ghi bat thuong (gia <= 0 hoac end_time <= start_time):"
docker exec -e MYSQL_PWD="$DB_PASS" mysql-booking mysql -uroot -e "SELECT COUNT(*) AS invalid_bookings FROM pitchos_booking_db.bookings WHERE total_price <= 0 OR end_time <= start_time;" 2>/dev/null

echo ""
echo "[6] 10 don dat san moi nhat:"
has_idem=$(docker exec -e MYSQL_PWD="$DB_PASS" mysql-booking mysql -uroot -N -e "SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA='pitchos_booking_db' AND TABLE_NAME='bookings' AND COLUMN_NAME='idempotency_key';" 2>/dev/null)
if [ "$has_idem" = "1" ]; then
    docker exec -e MYSQL_PWD="$DB_PASS" mysql-booking mysql -uroot -e "SELECT id, user_id, pitch_id, start_time, end_time, total_price, status, idempotency_key FROM pitchos_booking_db.bookings ORDER BY id DESC LIMIT 10;" 2>/dev/null
    echo ""
    echo "[7] Kiem tra trung lap idempotency_key (Expected: 0 dong):"
    docker exec -e MYSQL_PWD="$DB_PASS" mysql-booking mysql -uroot -e "SELECT idempotency_key, COUNT(*) AS dup_count FROM pitchos_booking_db.bookings WHERE idempotency_key IS NOT NULL GROUP BY idempotency_key HAVING COUNT(*) > 1;" 2>/dev/null
else
    echo "  [INFO] Cot idempotency_key chua co trong volume hien tai (Baseline KT2)"
    docker exec -e MYSQL_PWD="$DB_PASS" mysql-booking mysql -uroot -e "SELECT id, user_id, pitch_id, start_time, end_time, total_price, status FROM pitchos_booking_db.bookings ORDER BY id DESC LIMIT 10;" 2>/dev/null
fi

echo ""
echo "============================================================================"
echo "Hoan tat kiem chung toan ven CSDL [$LABEL]!"
echo "============================================================================"
