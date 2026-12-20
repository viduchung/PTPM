import { ImageOff, MapPin } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { PitchStatusBadge } from "@/components/ui/Badge";
import { formatCurrency } from "@/lib/utils/currency";
import type { PitchDto } from "@/lib/types";

const PITCH_TYPE_LABEL: Record<string, string> = {
  san_5: "Sân 5 người",
  san_7: "Sân 7 người",
  san_10: "Sân 10 người",
};

export function FieldCard({ pitch, priority = false }: { pitch: PitchDto; priority?: boolean }) {
  return (
    <Link
      href={`/san/${pitch.id}`}
      className="zoom-parent lift group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-sm hover:border-primary/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:rounded-2xl"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-muted">
        {pitch.thumbnailUrl ? (
          <Image
            src={pitch.thumbnailUrl}
            alt={pitch.name}
            fill
            loading={priority ? "eager" : undefined}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 50vw, 25vw"
            className="object-cover"
            unoptimized
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-1.5 text-muted-foreground">
            <ImageOff className="h-5 w-5 sm:h-6 sm:w-6" />
            <span className="text-[11px] sm:text-xs">Chưa có ảnh</span>
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/65 to-transparent sm:from-black/55" />

        <span className="absolute left-2 top-2 rounded-full bg-surface/95 px-2 py-0.5 text-[10px] font-semibold text-foreground shadow-sm backdrop-blur sm:left-3 sm:top-3 sm:px-2.5 sm:py-1 sm:text-xs">
          {PITCH_TYPE_LABEL[pitch.pitchType] ?? pitch.pitchType}
        </span>
        <span className="absolute bottom-2 left-2 sm:bottom-auto sm:left-auto sm:right-3 sm:top-3">
          <PitchStatusBadge
            status={pitch.status}
            className="px-2 py-0.5 text-[10px] sm:px-2.5 sm:py-1 sm:text-xs"
          />
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-2.5 sm:gap-2 sm:p-4">
        <h3 className="line-clamp-2 text-[13px] font-semibold leading-snug text-foreground transition-colors group-hover:text-primary sm:text-base">
          {pitch.name}
        </h3>
        <p className="flex items-start gap-1 text-[11px] text-muted-foreground sm:gap-1.5 sm:text-sm">
          <MapPin className="mt-0.5 h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
          <span className="line-clamp-1">{pitch.address}</span>
        </p>

        <div className="mt-auto flex items-end justify-between gap-1 border-t border-border pt-2 sm:gap-2 sm:pt-3">
          <span className="flex items-baseline gap-0.5 sm:gap-1">
            <span className="whitespace-nowrap text-sm font-bold tracking-tight text-primary sm:text-lg">
              {formatCurrency(pitch.pricePerHour)}
            </span>
            <span className="text-[10px] text-muted-foreground sm:text-xs">/giờ</span>
          </span>
          <span className="hidden text-xs font-semibold text-primary opacity-0 transition-opacity group-hover:opacity-100 sm:inline">
            Xem chi tiết →
          </span>
        </div>
      </div>
    </Link>
  );
}
