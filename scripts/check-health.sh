#!/bin/bash
# ============================================================================
# [PITCHOS - TH9-10] HEALTH PROBES (LIVENESS / READINESS), METRICS & SECURITY
# ============================================================================

echo "============================================================================"
echo "[PITCHOS - TH9-10] HEALTH PROBES (LIVENESS / READINESS), METRICS & SECURITY"
echo "============================================================================"
echo "Timestamp: $(date '+%Y-%m-%d %H:%M:%S')"
echo ""

probe() {
    local label="$1"
    local url="$2"
    local tmp_body
    tmp_body=$(mktemp)
    local code
    code=$(curl -s --max-time 3 -o "$tmp_body" -w "%{http_code}" "$url" || echo "000")
    local body
    body=$(cat "$tmp_body")
    rm -f "$tmp_body"

    if [ "$code" = "200" ]; then
        echo "  [OK  ] $label : HTTP $code  $body"
    elif [ "$code" = "503" ]; then
        echo "  [DOWN] $label : HTTP $code  $body"
    elif [ "$code" = "404" ]; then
        echo "  [N/A ] $label : HTTP 404  (Chua bat probe tren service nay)"
    elif [ "$code" = "000" ]; then
        echo "  [FAIL] $label : Khong ket noi duoc (Service dang tat hoac timeout)"
    else
        echo "  [WARN] $label : HTTP $code  $body"
    fi
}

probe_env() {
    local url="$1"
    local code
    code=$(curl -s --max-time 3 -o /dev/null -w "%{http_code}" "$url" || echo "000")
    if [ "$code" = "404" ] || [ "$code" = "401" ] || [ "$code" = "403" ]; then
        echo "  [SAFE] env check : HTTP $code  (Endpoint nhay cam /actuator/env da duoc bao ve)"
    elif [ "$code" = "000" ]; then
        echo "  [FAIL] env check : Khong ket noi duoc"
    else
        echo "  [RISK] env check : HTTP $code  (CANH BAO: /actuator/env dang bi lo!)"
    fi
}

check_service() {
    local name="$1"
    local base_url="$2"
    echo "----------------------------------------------------------------------------"
    echo "$name  [$base_url]"
    echo "----------------------------------------------------------------------------"
    probe "health   " "$base_url/actuator/health"
    probe "liveness " "$base_url/actuator/health/liveness"
    probe "readiness" "$base_url/actuator/health/readiness"
    probe "metrics  " "$base_url/actuator/metrics/http.server.requests"
    probe_env "$base_url/actuator/env"
    echo ""
}

check_service "1. Service Registry (:8761)" "http://localhost:8761"
check_service "2. Auth Service     (:8081)" "http://localhost:8081"
check_service "3. Pitch Instance 1 (:8082)" "http://localhost:8082"
check_service "4. Pitch Instance 2 (:8084)" "http://localhost:8084"
check_service "5. Booking Service  (:8083)" "http://localhost:8083"

echo "============================================================================"
echo "Ket thuc kiem tra Health Probes, Metrics va Bao mat Actuator!"
echo "============================================================================"
