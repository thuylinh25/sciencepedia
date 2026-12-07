"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useLocale, useTranslations } from "next-intl";
import { Flame } from "lucide-react";

import {
  ELEMENT_BY_SYMBOL,
  FLAME_ELEMENTS,
  elementName,
  type FlameElement,
} from "@/lib/periodic-table/elements";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const PARTICLES = [0, 1, 2, 3, 4, 5, 6, 7];

/**
 * Phòng thí nghiệm thử lửa: chọn một trong 7 kim loại có màu lửa đặc trưng,
 * bấm đốt thử → ngọn lửa CSS/motion đổi màu kèm hạt lửa bay lên. Màu lửa là
 * giá trị sách giáo khoa chuẩn (khai báo trong dữ liệu FLAME_ELEMENTS).
 */
export function FlameLab() {
  const t = useTranslations("periodicTable.flame");
  const locale = useLocale();
  const reduced = useReducedMotion();
  const [picked, setPicked] = useState<FlameElement | null>(null);
  const [burnKey, setBurnKey] = useState(0);
  const burning = picked != null && burnKey > 0;

  const element = picked ? ELEMENT_BY_SYMBOL.get(picked.symbol) : null;

  return (
    <section aria-labelledby="flame-lab-title" className="flex flex-col gap-5">
      <div>
        <h2
          id="flame-lab-title"
          className="flex items-center gap-2.5 font-display text-2xl font-bold tracking-tight sm:text-3xl"
        >
          <Flame className="size-7 text-orange-400" aria-hidden />
          {t("title")}
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
          {t("subtitle")}
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        {/* Sân khấu ngọn lửa */}
        <div className="relative flex min-h-[320px] flex-col items-center justify-end overflow-hidden rounded-3xl border bg-[#020617] px-6 pt-10 pb-8">
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background: burning
                ? `radial-gradient(ellipse 60% 45% at 50% 78%, ${picked!.color}30, transparent 70%)`
                : "radial-gradient(ellipse 60% 45% at 50% 78%, rgba(56,189,248,0.10), transparent 70%)",
            }}
            aria-hidden
          />
          {/* Hạt lửa */}
          {burning &&
            !reduced &&
            PARTICLES.map((i) => (
              <motion.span
                key={`${burnKey}-${i}`}
                className="absolute bottom-24 rounded-full"
                style={{
                  left: `${46 + (i % 5) * 2.4}%`,
                  width: 5 - (i % 3),
                  height: 5 - (i % 3),
                  background: picked!.color,
                }}
                initial={{ y: 0, opacity: 0 }}
                animate={{ y: -130 - (i % 4) * 26, opacity: [0, 1, 0] }}
                transition={{
                  duration: 1.5 + (i % 3) * 0.4,
                  repeat: Infinity,
                  delay: i * 0.22,
                  ease: "easeOut",
                }}
                aria-hidden
              />
            ))}
          {/* Ngọn lửa: ba lớp hình giọt nước chồng nhau, nhấp nháy bằng scale/opacity */}
          <div className="relative mb-3 h-44 w-28" aria-hidden>
            {[
              { scale: 1, opacity: 0.55, blur: "blur-md", delay: 0 },
              { scale: 0.72, opacity: 0.8, blur: "", delay: 0.18 },
              { scale: 0.42, opacity: 0.95, blur: "", delay: 0.36 },
            ].map((layer, i) => {
              const color = burning ? picked!.color : "#38bdf8";
              return (
                <motion.div
                  key={`${burnKey}-${i}`}
                  className={cn("absolute inset-x-0 bottom-0 mx-auto", layer.blur)}
                  style={{
                    width: `${layer.scale * 100}%`,
                    height: `${layer.scale * 100}%`,
                    background: `linear-gradient(to top, ${color}, ${color}bb 45%, transparent 92%)`,
                    borderRadius: "50% 50% 50% 50% / 62% 62% 38% 38%",
                    transformOrigin: "50% 100%",
                    opacity: layer.opacity,
                  }}
                  animate={
                    reduced
                      ? undefined
                      : { scaleY: [1, 1.09, 0.96, 1.05, 1], scaleX: [1, 0.96, 1.03, 0.98, 1] }
                  }
                  transition={{ duration: 1.15, repeat: Infinity, delay: layer.delay }}
                />
              );
            })}
          </div>
          {/* Bấc đèn cồn */}
          <div className="h-3.5 w-40 rounded-full bg-gradient-to-b from-slate-500 to-slate-800" aria-hidden />
          <div className="h-7 w-24 rounded-b-2xl bg-gradient-to-b from-slate-700 to-slate-900" aria-hidden />

          <p className="relative mt-6 min-h-6 text-center text-sm font-medium" role="status">
            {burning && element
              ? t("result", {
                  name: elementName(element, locale),
                  color: locale === "en" ? picked!.colorNameEn.toLowerCase() : picked!.colorNameVi.toLowerCase(),
                })
              : t("pick")}
          </p>
        </div>

        {/* Bảng chọn nguyên tố */}
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2">
            {FLAME_ELEMENTS.map((f) => {
              const el = ELEMENT_BY_SYMBOL.get(f.symbol)!;
              const active = picked?.symbol === f.symbol;
              return (
                <button
                  key={f.symbol}
                  type="button"
                  onClick={() => {
                    setPicked(f);
                    setBurnKey(0);
                  }}
                  aria-pressed={active}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all duration-200",
                    "hover:scale-[1.03] focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:outline-none",
                    active && "ring-2 ring-white/80",
                  )}
                  style={{
                    borderColor: `${f.color}80`,
                    background: `linear-gradient(140deg, ${f.color}26, transparent 70%)`,
                  }}
                >
                  <span
                    className="grid size-9 flex-none place-items-center rounded-lg font-display text-sm font-bold text-white"
                    style={{ background: `${f.color}55` }}
                  >
                    {f.symbol}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">
                      {elementName(el, locale)}
                    </span>
                    <span className="block text-[11px] text-muted-foreground">
                      {locale === "en" ? f.colorNameEn : f.colorNameVi}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          <Button
            type="button"
            size="lg"
            disabled={!picked}
            onClick={() => setBurnKey((k) => k + 1)}
            className="gap-2"
          >
            <Flame className="size-4" />
            {burning ? t("again") : t("run")}
          </Button>
          <p className="text-xs leading-relaxed text-muted-foreground">{t("why")}</p>
        </div>
      </div>
    </section>
  );
}
