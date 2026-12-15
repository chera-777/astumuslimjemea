import type { ReactNode } from "react";
import { Calendar as CalendarIcon, MapPin, type LucideIcon } from "lucide-react";
import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { usePrayerTimes } from "@/hooks/usePrayerTimes";
import mosqueHero from "@/assets/mosque-hero.jpg";

export interface PortalHeroMetric {
  label: string;
  value: string | number;
  hint?: string;
}

interface PortalHeroBannerProps {
  portalLabel: string;
  title: string;
  subtitle: string;
  icon: LucideIcon;
  metrics: PortalHeroMetric[];
  actions?: ReactNode;
}

export function PortalHeroBanner({
  portalLabel,
  title,
  subtitle,
  icon: Icon,
  metrics,
  actions,
}: PortalHeroBannerProps) {
  const pt = usePrayerTimes();

  return (
    <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
      <Card className="relative overflow-hidden border border-border/60">
        <div className="absolute inset-0">
          <img
            src={mosqueHero}
            alt="ASTU Muslim Jemea campus mosque"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-emerald-950/90 via-emerald-950/75 to-black/80" />
        </div>

        <CardContent className="relative p-4 md:p-6 text-white space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-body text-white/80">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-200">
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {portalLabel}
              </span>
              <span aria-hidden="true" className="text-white/40">·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3 text-emerald-300" aria-hidden="true" />
                {pt.city || "Adama"}
              </span>
            </div>

            <span className="inline-flex items-center gap-1.5 tabular-nums text-white/80">
              <CalendarIcon className="h-3 w-3 text-emerald-300" aria-hidden="true" />
              {pt.hijriDate || "Hijri Calendar"}
            </span>
          </div>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1 max-w-2xl">
              <h1 className="font-display text-2xl md:text-3xl font-bold leading-tight text-white">
                {title}
              </h1>
              <p className="font-body text-xs md:text-sm text-white/80 leading-relaxed">
                {subtitle}
              </p>
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
            {metrics.slice(0, 4).map((m) => (
              <div
                key={m.label}
                className="rounded-xl bg-white/10 backdrop-blur-sm border border-white/15 px-3 py-2.5"
              >
                <p className="font-display text-lg md:text-xl font-bold tabular-nums text-white leading-none">
                  {m.value}
                </p>
                <p className="font-body text-[11px] font-medium text-white/85 mt-1 truncate">
                  {m.label}
                </p>
                {m.hint && (
                  <p className="font-body text-[10px] text-emerald-200/80 truncate">
                    {m.hint}
                  </p>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
