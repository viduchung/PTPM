"use client";

import {
  BellRing,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  RefreshCw,
  Send,
  ShieldAlert,
  Unplug,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorState, SkeletonRow } from "@/components/ui/States";
import { useToast } from "@/context/ToastContext";
import { ApiClientError } from "@/lib/apiClient";
import {
  createOwnerTelegramToken,
  disconnectOwnerTelegram,
  getOwnerTelegramStatus,
  verifyOwnerTelegramConnection,
} from "@/lib/services/telegram";
import type { TelegramOwnerStatusDto } from "@/lib/types";

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export default function ChuSanSettingsPage() {
  const { success, error, info } = useToast();

  const [status, setStatus] = useState<TelegramOwnerStatusDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [generating, setGenerating] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [disconnectOpen, setDisconnectOpen] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadStatus = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setLoadError(null);
    }
    try {
      const data = await getOwnerTelegramStatus();
      setStatus(data);
      setCooldown(data.cooldownRemainingSeconds ?? 0);
    } catch (err) {
      if (!silent) {
        setLoadError(err instanceof ApiClientError ? err.message : "Không tải được trạng thái Telegram.");
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await getOwnerTelegramStatus();
        if (cancelled) return;
        setStatus(data);
        setCooldown(data.cooldownRemainingSeconds ?? 0);
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof ApiClientError ? err.message : "Không tải được trạng thái Telegram.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Dem nguoc cooldown moi giay
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  // Tu dong kiem tra ket noi moi 4 giay khi dang cho chu san bam /start tren Telegram
  useEffect(() => {
    if (!status || status.connected || !status.activeToken) return;
    const poll = window.setInterval(async () => {
      try {
        const updated = await verifyOwnerTelegramConnection();
        setStatus(updated);
        setCooldown(updated.cooldownRemainingSeconds ?? 0);
        if (updated.connected) {
          success("Kết nối Telegram thành công! Bạn sẽ nhận thông báo ngay khi có đơn đặt sân mới.");
        }
      } catch {
        // Bo qua loi mang tam thoi khi dang tu dong kiem tra
      }
    }, 4000);
    return () => window.clearInterval(poll);
  }, [status, success]);

  const handleConnectTelegram = async () => {
    setGenerating(true);
    try {
      const tokenRes = await createOwnerTelegramToken();
      setCooldown(tokenRes.cooldownSeconds || status?.cooldownSeconds || 60);
      await loadStatus(true);
      success("Đã tạo mã kết nối 16 ký tự (dùng 1 lần)! Hãy bấm 'Mở Telegram & Start Bot'.");
    } catch (err) {
      if (err instanceof ApiClientError) {
        error(err.message);
        if (err.status === 429) {
          setCooldown(err.retryAfterSeconds ?? status?.cooldownSeconds ?? 60);
        }
      } else {
        error("Không tạo được mã kết nối Telegram.");
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleVerifyNow = async () => {
    setVerifying(true);
    try {
      const updated = await verifyOwnerTelegramConnection();
      setStatus(updated);
      setCooldown(updated.cooldownRemainingSeconds ?? 0);
      if (updated.connected) {
        success("Đã kết nối Telegram thành công!");
      } else {
        info("Chưa nhận được lệnh /start từ Telegram. Hãy đảm bảo bạn đã bấm nút Start trong khung chat bot.");
      }
    } catch (err) {
      error(err instanceof ApiClientError ? err.message : "Không thể kiểm tra kết nối.");
    } finally {
      setVerifying(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      await disconnectOwnerTelegram();
      setDisconnectOpen(false);
      success("Đã ngắt kết nối thông báo Telegram.");
      await loadStatus(true);
    } catch (err) {
      error(err instanceof ApiClientError ? err.message : "Không thể ngắt kết nối.");
    }
  };

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      success("Đã sao chép vào bộ nhớ tạm");
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      error("Không thể sao chép tự động.");
    }
  };

  const startCommand = status?.activeToken ? `/start ${status.activeToken}` : "";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cài đặt thông báo"
        description="Kết nối Telegram Bot để nhận thông báo tức thì mỗi khi khách hàng đặt sân của bạn."
      />

      {loading ? (
        <Card className="p-6">
          <SkeletonRow />
        </Card>
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={() => loadStatus()} />
      ) : !status ? null : (
        <Card className="p-5 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                <BellRing className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-base font-bold text-foreground">Thông báo đặt sân qua Telegram</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Nhận tin nhắn tự động kèm tên sân, khung giờ, tổng tiền ngay khi có đơn đặt mới.
                </p>
              </div>
            </div>

            {status.connected ? (
              <Badge tone="success" dot>
                Đã kết nối
              </Badge>
            ) : status.activeToken ? (
              <Badge tone="info" dot>
                Đang chờ xác nhận /start
              </Badge>
            ) : (
              <Badge tone="neutral">Chưa kết nối</Badge>
            )}
          </div>

          {/* Truong hop Admin chua cau hinh bot */}
          {!status.botConfigured ? (
            <div className="mt-5 flex items-start gap-3 rounded-xl border border-warning/30 bg-warning-soft p-4 text-sm text-warning">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <div className="font-semibold">Hệ thống chưa cấu hình Telegram Bot</div>
                <p className="mt-0.5 text-xs opacity-90">
                  Quản trị viên cần nhập Telegram Bot Token trong mục <strong>Quản trị → Cài đặt</strong> trước khi bạn
                  có thể kết nối.
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-5 space-y-5">
              {/* Thong tin Bot do Admin cau hinh */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-muted/70 px-4 py-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <Bot className="h-4 w-4 text-primary" />
                  <span className="text-muted-foreground">Bot hệ thống:</span>
                  <span className="font-semibold text-foreground">{status.botName}</span>
                  <span className="font-mono text-xs text-primary">@{status.botUsername}</span>
                </div>
                {!status.botEnabled && <Badge tone="warning">Admin đang tạm tắt thông báo</Badge>}
              </div>

              {/* Trang thai DA KET NOI */}
              {status.connected && (
                <div className="space-y-3 rounded-xl border border-primary/30 bg-primary-soft/45 p-4">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                    <div className="min-w-0 text-sm">
                      <div className="font-bold text-foreground">
                        Đã liên kết với tài khoản Telegram{" "}
                        <span className="text-primary">
                          {status.telegramUsername
                            ? `@${status.telegramUsername}`
                            : status.telegramFirstName || "của bạn"}
                        </span>
                      </div>
                      {status.connectedAt && (
                        <div className="mt-0.5 text-xs text-muted-foreground">
                          Kết nối lúc {formatDateTime(status.connectedAt)}. Mọi đơn đặt sân mới sẽ được gửi về khung
                          chat của bot <span className="font-mono">@{status.botUsername}</span>.
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={cooldown > 0 || !status.botEnabled}
                      loading={generating}
                      onClick={handleConnectTelegram}
                    >
                      {cooldown > 0 ? <Clock className="h-4 w-4" /> : <Send className="h-4 w-4" />}
                      {cooldown > 0 ? `Đổi tài khoản sau ${cooldown}s` : "Kết nối tài khoản Telegram khác"}
                    </Button>
                    <Button variant="danger" size="sm" onClick={() => setDisconnectOpen(true)}>
                      <Unplug className="h-4 w-4" />
                      Ngắt kết nối
                    </Button>
                  </div>
                </div>
              )}

              {/* Nut chinh: KET NOI THONG BAO TELEGRAM (khi chua ket noi) */}
              {!status.connected && (
                <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-foreground">
                      Bắt đầu nhận thông báo đặt sân trên Telegram
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Hệ thống sẽ sinh một mã ngẫu nhiên gồm <strong>16 ký tự</strong> (chỉ kết nối được{" "}
                      <strong>1 lần duy nhất</strong>) để liên kết an toàn với bot @{status.botUsername}.
                    </p>
                  </div>
                  <Button
                    variant="primary"
                    disabled={cooldown > 0 || !status.botEnabled}
                    loading={generating}
                    onClick={handleConnectTelegram}
                    className="w-full sm:w-auto"
                  >
                    {cooldown > 0 ? <Clock className="h-4 w-4" /> : <Send className="h-4 w-4" />}
                    {cooldown > 0
                      ? `Tạo mã mới sau ${cooldown}s`
                      : status.activeToken
                        ? "Tạo lại mã 16 ký tự"
                        : "Kết nối thông báo Telegram"}
                  </Button>
                </div>
              )}

              {/* Hien thi MA 16 KY TU & LINK DEEP-LINK khi dang cho /start */}
              {status.activeToken && status.deepLink && (
                <div className="space-y-4 rounded-xl border-2 border-primary/35 bg-primary-soft/35 p-4 sm:p-5">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2 text-sm font-bold text-primary">
                      <span className="inline-flex h-2.5 w-2.5 animate-pulse rounded-full bg-primary" />
                      Đang chờ bạn bấm Start trên Telegram...
                    </div>
                    {status.tokenExpiresAt && (
                      <span className="text-xs text-muted-foreground">
                        Hết hạn lúc {formatDateTime(status.tokenExpiresAt)}
                      </span>
                    )}
                  </div>

                  {/* Nut mo truc tiep Telegram app/web */}
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <a
                      href={status.deepLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary-hover"
                    >
                      <Send className="h-4 w-4" />
                      Mở Telegram & bấm Start Bot
                      <ExternalLink className="h-3.5 w-3.5 opacity-80" />
                    </a>
                    <Button variant="outline" size="lg" loading={verifying} onClick={handleVerifyNow} fullWidth>
                      <RefreshCw className="h-4 w-4" />
                      Tôi đã bấm Start — Kiểm tra ngay
                    </Button>
                  </div>

                  {/* Ma 16 ky tu + lenh /start thu cong */}
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3 py-2.5">
                      <div className="min-w-0">
                        <div className="text-[11px] font-medium text-muted-foreground">
                          Mã ngẫu nhiên 16 ký tự (dùng 1 lần)
                        </div>
                        <div className="truncate font-mono text-sm font-bold tracking-wider text-foreground">
                          {status.activeToken}
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleCopy(status.activeToken!, "token")}
                      >
                        {copiedKey === "token" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        Chép
                      </Button>
                    </div>

                    <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3 py-2.5">
                      <div className="min-w-0">
                        <div className="text-[11px] font-medium text-muted-foreground">
                          Hoặc gửi thủ công cho @{status.botUsername}
                        </div>
                        <div className="truncate font-mono text-xs font-semibold text-foreground">{startCommand}</div>
                      </div>
                      <Button variant="outline" size="sm" onClick={() => handleCopy(startCommand, "cmd")}>
                        {copiedKey === "cmd" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        Chép
                      </Button>
                    </div>
                  </div>

                  <p className="text-xs text-muted-foreground">
                    ⚠️ Bảo mật: Mỗi mã 16 ký tự chỉ sử dụng được <strong>đúng 1 lần</strong>. Sau khi bạn bấm{" "}
                    <strong>Start</strong> trên Telegram, trang này sẽ tự động cập nhật sang trạng thái{" "}
                    <strong>Đã kết nối</strong> trong vài giây.
                  </p>
                </div>
              )}
            </div>
          )}
        </Card>
      )}

      <ConfirmDialog
        open={disconnectOpen}
        title="Ngắt kết nối Telegram?"
        message="Bạn sẽ không còn nhận được thông báo đặt sân tự động qua Telegram cho tới khi kết nối lại bằng một mã 16 ký tự mới."
        confirmLabel="Ngắt kết nối"
        danger
        onConfirm={handleDisconnect}
        onCancel={() => setDisconnectOpen(false)}
      />
    </div>
  );
}
