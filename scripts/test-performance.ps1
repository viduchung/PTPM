param(
    [int]$Count = 20,
    [string]$Url = "http://localhost:8083/api/v1/bookings/pitch-instance",
    [int]$SlowThresholdMs = 1000,
    [int]$TimeoutSec = 5,
    [switch]$NoPause
)

Write-Host "============================================================================"
Write-Host "[PITCHOS - TH9-10] PERFORMANCE MONITORING & LOAD BALANCING TEST"
Write-Host "============================================================================"
Write-Host ("Timestamp : {0}" -f (Get-Date -Format "yyyy-MM-dd HH:mm:ss"))
Write-Host ("Target URL: {0}" -f $Url)
Write-Host ("Requests  : {0}  | Slow threshold: {1} ms  | Timeout: {2} s" -f $Count, $SlowThresholdMs, $TimeoutSec)
Write-Host "----------------------------------------------------------------------------"
Write-Host ("{0,-4} {1,-16} {2,-7} {3,10} {4,-20} {5}" -f "#", "Correlation-ID", "Status", "Time (ms)", "Instance", "Echo-CID")
Write-Host "----------------------------------------------------------------------------"

$times = New-Object System.Collections.Generic.List[double]
$okCount = 0
$failCount = 0
$slowCount = 0
$echoCidCount = 0
$instanceCounts = @{}

for ($i = 1; $i -le $Count; $i++) {
    $cid = ("perf-req-{0:D2}" -f $i)
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $status = 0
    $instanceId = "-"
    $echoCid = "none"

    try {
        $resp = Invoke-WebRequest -Uri $Url -Method Get -Headers @{ "X-Correlation-ID" = $cid } -TimeoutSec $TimeoutSec -UseBasicParsing -ErrorAction Stop
        $sw.Stop()
        $status = [int]$resp.StatusCode
        if ($resp.Headers["X-Correlation-ID"]) {
            $echoCid = [string]$resp.Headers["X-Correlation-ID"]
            if ($echoCid -eq $cid) { $echoCidCount++ }
        }
        try {
            $json = $resp.Content | ConvertFrom-Json
            if ($json.instanceId) {
                $instanceId = [string]$json.instanceId
            } elseif ($json.pitchInstance -and $json.pitchInstance.instanceId) {
                $instanceId = [string]$json.pitchInstance.instanceId
            } elseif ($json.id) {
                $instanceId = ("pitchId=" + $json.id)
            }
        } catch {
            $instanceId = "non-json"
        }
    } catch {
        $sw.Stop()
        if ($_.Exception.Response) {
            try { $status = [int]$_.Exception.Response.StatusCode.value__ } catch { $status = 0 }
        }
        $instanceId = "ERROR"
    }

    $elapsedMs = [math]::Round($sw.Elapsed.TotalMilliseconds, 1)
    $times.Add($elapsedMs)

    if ($status -ge 200 -and $status -lt 300) {
        $okCount++
    } else {
        $failCount++
    }
    if ($elapsedMs -ge $SlowThresholdMs) {
        $slowCount++
    }
    if ($instanceId -ne "-" -and $instanceId -ne "ERROR") {
        if (-not $instanceCounts.ContainsKey($instanceId)) {
            $instanceCounts[$instanceId] = 0
        }
        $instanceCounts[$instanceId]++
    }

    $slowTag = if ($elapsedMs -ge $SlowThresholdMs) { " [SLOW]" } else { "" }
    Write-Host ("{0,-4} {1,-16} {2,-7} {3,10} {4,-20} {5}{6}" -f $i, $cid, $status, $elapsedMs, $instanceId, $echoCid, $slowTag)
}

$sorted = $times | Sort-Object
$minMs = if ($sorted.Count -gt 0) { $sorted[0] } else { 0 }
$maxMs = if ($sorted.Count -gt 0) { $sorted[$sorted.Count - 1] } else { 0 }
$avgMs = if ($sorted.Count -gt 0) { [math]::Round((($times | Measure-Object -Average).Average), 1) } else { 0 }
$p95Idx = [math]::Min($sorted.Count - 1, [math]::Max(0, [int][math]::Ceiling($sorted.Count * 0.95) - 1))
$p95Ms = if ($sorted.Count -gt 0) { $sorted[$p95Idx] } else { 0 }

Write-Host "============================================================================"
Write-Host "TONG KET HIEU NANG (PERFORMANCE SUMMARY):"
Write-Host ("  - Thanh cong (2xx) : {0} / {1}" -f $okCount, $Count)
Write-Host ("  - That bai         : {0} / {1}" -f $failCount, $Count)
Write-Host ("  - Request cham     : {0}  (nguong >= {1} ms)" -f $slowCount, $SlowThresholdMs)
Write-Host ("  - Echo X-Corr-ID   : {0} / {1}" -f $echoCidCount, $Count)
Write-Host ("  - Response Time    : Min={0} ms | Avg={1} ms | P95={2} ms | Max={3} ms" -f $minMs, $avgMs, $p95Ms, $maxMs)
if ($instanceCounts.Count -gt 0) {
    Write-Host "  - Phan bo instance :"
    foreach ($k in ($instanceCounts.Keys | Sort-Object)) {
        Write-Host ("      * {0}: {1} requests" -f $k, $instanceCounts[$k])
    }
}
Write-Host "============================================================================"
