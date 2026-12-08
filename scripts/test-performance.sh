#!/bin/bash
# ============================================================================
# [PITCHOS - TH9-10] PERFORMANCE MONITORING & LOAD BALANCING TEST (20 REQUESTS)
# ============================================================================

COUNT="${1:-20}"
URL="${2:-http://localhost:8083/api/v1/bookings/pitch-instance}"
SLOW_MS="${3:-1000}"

echo "============================================================================"
echo "[PITCHOS - TH9-10] PERFORMANCE MONITORING & LOAD BALANCING TEST"
echo "============================================================================"
echo "Timestamp : $(date '+%Y-%m-%d %H:%M:%S')"
echo "Target URL: $URL"
echo "Requests  : $COUNT  | Slow threshold: ${SLOW_MS} ms"
echo "----------------------------------------------------------------------------"
printf "%-4s %-16s %-7s %10s %-22s\n" "#" "Correlation-ID" "Status" "Time (ms)" "Body/Instance"
echo "----------------------------------------------------------------------------"

ok=0
fail=0
slow=0
sum_ms=0
min_ms=999999
max_ms=0

for i in $(seq 1 "$COUNT"); do
    cid=$(printf "perf-req-%02d" "$i")
    tmp_body=$(mktemp)
    meta=$(curl -s --max-time 5 -H "X-Correlation-ID: $cid" -o "$tmp_body" -w "%{http_code} %{time_total}" "$URL" || echo "000 0")
    code=$(echo "$meta" | awk '{print $1}')
    sec=$(echo "$meta" | awk '{print $2}')
    ms=$(awk -v s="$sec" 'BEGIN { printf "%.1f", s * 1000 }')
    ms_int=$(awk -v s="$sec" 'BEGIN { printf "%d", s * 1000 }')
    body=$(tr -d '\r\n' < "$tmp_body" | cut -c1-45)
    rm -f "$tmp_body"

    if [ "$code" -ge 200 ] 2>/dev/null && [ "$code" -lt 300 ] 2>/dev/null; then
        ok=$((ok + 1))
    else
        fail=$((fail + 1))
    fi
    if [ "$ms_int" -ge "$SLOW_MS" ]; then
        slow=$((slow + 1))
    fi
    if [ "$ms_int" -lt "$min_ms" ]; then min_ms=$ms_int; fi
    if [ "$ms_int" -gt "$max_ms" ]; then max_ms=$ms_int; fi
    sum_ms=$((sum_ms + ms_int))

    printf "%-4s %-16s %-7s %10s %s\n" "$i" "$cid" "$code" "$ms" "$body"
done

avg_ms=$(awk -v s="$sum_ms" -v n="$COUNT" 'BEGIN { if (n > 0) printf "%.1f", s / n; else print 0 }')

echo "============================================================================"
echo "TONG KET HIEU NANG:"
echo "  - Thanh cong (2xx) : $ok / $COUNT"
echo "  - That bai         : $fail / $COUNT"
echo "  - Request cham     : $slow (nguong >= ${SLOW_MS} ms)"
echo "  - Response Time    : Min=${min_ms} ms | Avg=${avg_ms} ms | Max=${max_ms} ms"
echo "============================================================================"
