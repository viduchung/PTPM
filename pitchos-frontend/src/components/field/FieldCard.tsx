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

export function FieldCard({ pitch }: { pitch: PitchDto }) {
  return (
    <Link
      href={`/san/${pitch.id}`}
      className="zoom-parent lift group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-sm hover:border-primary/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-muted">
        {pitch.thumbnailUrl ? (
          <Image
            src={pitch.thumbnailUrl}
            alt={pitch.name}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            className="object-cover"
            unoptimized
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-1.5 text-muted-foreground">
            <ImageOff className="h-6 w-6" />
            <span className="text-xs">Chưa có ảnh</span>
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/55 to-transparent" />

        <span className="absolute left-3 top-3 rounded-full bg-surface/95 px-2.5 py-1 text-xs font-semibold text-foreground shadow-sm backdrop-blur">
          {PITCH_TYPE_LABEL[pitch.pitchType] ?? pitch.pitchType}
        </span>
        <span className="absolute right-3 top-3">
          <PitchStatusBadge status={pitch.status} />
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="line-clamp-2 font-semibold leading-snug text-foreground transition-colors group-hover:text-primary">
          {pitch.name}
        </h3>
        <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span className="line-clamp-1">{pitch.address}</span>
        </p>

        <div className="mt-auto flex items-end justify-between gap-2 border-t border-border pt-3">
          <span className="flex items-baseline gap-1">
            <span className="text-lg font-bold tracking-tight text-primary">
              {formatCurrency(pitch.pricePerHour)}
            </span>
            <span className="text-xs text-muted-foreground">/giờ</span>
          </span>
          <span className="text-xs font-semibold text-primary opacity-0 transition-opacity group-hover:opacity-100">
            Xem chi tiết →
          </span>
        </div>
      </div>
    </Link>
  );
}
