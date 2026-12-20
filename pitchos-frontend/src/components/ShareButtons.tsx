"use client";

import { useState } from "react";
import { Check, Link2, Share2 } from "lucide-react";
import { Button } from "@/components/ui/Button";

/** Logo Facebook (lucide 1.x da bo icon thuong hieu nen ve inline). */
function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5 3.66 9.15 8.44 9.94v-7.03H7.9v-2.9h2.54V9.85c0-2.5 1.49-3.89 3.77-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56v1.88h2.78l-.44 2.9h-2.34V22c4.78-.79 8.44-4.93 8.44-9.94Z" />
    </svg>
  );
}

type Props = {
  /** Tieu de dem theo khi chia se (thuong la ten san). */
  title: string;
  /** Mo ta ngan kem theo. */
  text?: string;
};

/**
 * Nut chia se trang hien tai.
 *
 * - "Chia sẻ": dung Web Share API -> tren dien thoai mo khay chia se cua he dieu hanh,
 *   trong do co san Zalo / Messenger / Facebook. Day la cach chia se Zalo thuc te nhat
 *   (nut Zalo chinh thuc doi SDK + Official Account ID).
 * - Facebook: mo hop thoai sharer (chay ca tren may tinh).
 * - Chép link: phuong an luon dung duoc.
 */
export function ShareButtons({ title, text }: Props) {
  const [copied, setCopied] = useState(false);

  const currentUrl = () => (typeof window === "undefined" ? "" : window.location.href);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(currentUrl());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Trinh duyet chan clipboard (vd khong phai https) - bo qua im lang.
    }
  };

  const nativeShare = async () => {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text, url: currentUrl() });
      } catch {
        // Nguoi dung dong khay chia se - khong coi la loi.
      }
      return;
    }
    // May tinh khong ho tro Web Share -> chep link cho tien.
    void copyLink();
  };

  const shareFacebook = () => {
    const u = encodeURIComponent(currentUrl());
    window.open(
      `https://www.facebook.com/sharer/sharer.php?u=${u}`,
      "_blank",
      "noopener,noreferrer,width=600,height=560",
    );
  };

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <span className="text-sm text-muted-foreground">Chia sẻ:</span>

      <Button variant="outline" size="sm" onClick={nativeShare} aria-label="Chia sẻ sân này">
        <Share2 className="h-4 w-4" />
        Chia sẻ
      </Button>

      <Button variant="outline" size="sm" onClick={shareFacebook} aria-label="Chia sẻ lên Facebook">
        <FacebookIcon className="h-4 w-4" />
        Facebook
      </Button>

      <Button variant="outline" size="sm" onClick={copyLink} aria-label="Chép liên kết sân này">
        {copied ? <Check className="h-4 w-4 text-primary" /> : <Link2 className="h-4 w-4" />}
        {copied ? "Đã chép" : "Chép link"}
      </Button>
    </div>
  );
}
