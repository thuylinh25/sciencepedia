"use client";

import { useCallback, useState } from "react";
import { useLocale } from "next-intl";
import { ArrowLeft, ArrowRight, Box } from "lucide-react";

import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { assetUrl } from "@/lib/asset";
import {
  CHROMOSOME_LEVELS,
  CHROMOSOME_UI,
  type ChromosomeLevelId,
} from "@/lib/cell/chromosome";
import { CardImage } from "@/components/micro-world/card-image";
import { cn } from "@/lib/utils";

/**
 * Trải nghiệm Nhiễm sắc thể (mockup đã duyệt, khung B): thanh 5 cấp ở
 * trên, sân khấu sơ đồ theo cấp, dòng tỉ lệ "Cấp x/5 · tên · đường
 * kính", tờ giải thích dưới với số liệu có nguồn và chip cấp trước /
 * cấp tiếp.
 *
 * Trung thực về hình ảnh: KHÔNG có mô hình 3D nhiễm sắc thể. Cấp 2
 * (nucleosome) là cấp duy nhất có dữ liệu thật — nó hiện ảnh chụp mô
 * hình 3D thật (PDB 1EQZ) và thẻ liên kết sang trang mô hình; bốn cấp
 * còn lại là sơ đồ SVG và được ghi nhãn "Sơ đồ minh hoạ".
 */

const DNA_STROKE = "#f5c542";
const HISTONE_FILL = "#31456e";
const HISTONE_STROKE = "#7d9bdb";
const FIBRE_STROKE = "#818cf8";
const SCAFFOLD_STROKE = "#94a3b8";

/** Sơ đồ SVG riêng cho từng cấp — vẽ tay theo đúng hình mockup khung B. */
function LevelSchematic({ id }: { id: ChromosomeLevelId }) {
  switch (id) {
    case "dna-strand":
      return (
        <svg viewBox="0 0 358 220" className="h-full w-full" role="img" aria-hidden>
          <path
            d="M20,80 C80,30 140,130 200,80 C260,30 310,120 338,85"
            stroke={DNA_STROKE}
            strokeWidth="4"
            fill="none"
          />
          <path
            d="M20,140 C80,90 140,190 200,140 C260,90 310,180 338,145"
            stroke={DNA_STROKE}
            strokeWidth="4"
            fill="none"
            opacity=".55"
          />
          <g stroke="#8fa8dd" strokeWidth="2.4" opacity=".85">
            <line x1="52" y1="66" x2="52" y2="126" />
            <line x1="86" y1="72" x2="86" y2="132" />
            <line x1="120" y1="92" x2="120" y2="152" />
            <line x1="168" y1="94" x2="168" y2="154" />
            <line x1="232" y1="70" x2="232" y2="130" />
            <line x1="300" y1="88" x2="300" y2="148" />
          </g>
        </svg>
      );
    case "nucleosome":
      return (
        <svg viewBox="0 0 358 220" className="h-full w-full" role="img" aria-hidden>
          <path
            d="M20,110 C80,80 130,140 190,110 C240,84 290,136 338,104"
            stroke={DNA_STROKE}
            strokeWidth="4"
            fill="none"
          />
          <g fill={HISTONE_FILL} stroke={HISTONE_STROKE} strokeWidth="2">
            <circle cx="70" cy="104" r="24" />
            <circle cx="140" cy="118" r="24" />
            <circle cx="212" cy="106" r="24" />
            <circle cx="282" cy="112" r="24" />
          </g>
          <g fill="none" stroke={DNA_STROKE} strokeWidth="2.4" opacity=".8">
            <path d="M48,92 a24,24 0 0 1 44,0" />
            <path d="M118,106 a24,24 0 0 1 44,0" />
            <path d="M190,94 a24,24 0 0 1 44,0" />
            <path d="M260,100 a24,24 0 0 1 44,0" />
          </g>
        </svg>
      );
    case "chromatin-fibre":
      return (
        <svg viewBox="0 0 358 220" className="h-full w-full" role="img" aria-hidden>
          <path
            d="M30,150 C60,60 95,60 110,110 C125,160 160,160 175,110 C190,60 225,60 240,110 C255,160 290,160 320,80"
            stroke={FIBRE_STROKE}
            strokeWidth="17"
            fill="none"
            strokeLinecap="round"
            opacity=".9"
          />
          <path
            d="M30,150 C60,60 95,60 110,110 C125,160 160,160 175,110 C190,60 225,60 240,110 C255,160 290,160 320,80"
            stroke={DNA_STROKE}
            strokeWidth="2.4"
            fill="none"
            strokeDasharray="7 9"
            opacity=".85"
          />
          <g fill={HISTONE_FILL} stroke={HISTONE_STROKE} strokeWidth="1.6">
            <circle cx="66" cy="88" r="9" />
            <circle cx="104" cy="128" r="9" />
            <circle cx="142" cy="140" r="9" />
            <circle cx="182" cy="92" r="9" />
            <circle cx="222" cy="92" r="9" />
            <circle cx="258" cy="132" r="9" />
            <circle cx="298" cy="112" r="9" />
          </g>
        </svg>
      );
    case "looped-domains":
      return (
        <svg viewBox="0 0 358 220" className="h-full w-full" role="img" aria-hidden>
          <line
            x1="179"
            y1="14"
            x2="179"
            y2="206"
            stroke={SCAFFOLD_STROKE}
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray="2 10"
          />
          <g fill="none" stroke={FIBRE_STROKE} strokeWidth="6" opacity=".9">
            <path d="M179,40 C110,10 60,40 74,78 C86,110 150,104 179,84" />
            <path d="M179,40 C248,10 298,40 284,78 C272,110 208,104 179,84" />
            <path d="M179,120 C104,92 52,124 68,162 C82,196 152,186 179,164" />
            <path d="M179,120 C254,92 306,124 290,162 C276,196 206,186 179,164" />
          </g>
          <g fill={HISTONE_FILL} stroke={HISTONE_STROKE} strokeWidth="1.4">
            <circle cx="96" cy="52" r="6" />
            <circle cx="262" cy="52" r="6" />
            <circle cx="90" cy="140" r="6" />
            <circle cx="268" cy="140" r="6" />
          </g>
        </svg>
      );
    case "metaphase-chromosome":
      return (
        <svg viewBox="0 0 358 220" className="h-full w-full" role="img" aria-hidden>
          <g fill="none" strokeLinecap="round">
            <path d="M120,26 C150,80 160,100 179,110 C198,100 208,80 238,26" stroke={FIBRE_STROKE} strokeWidth="21" />
            <path d="M120,194 C150,140 160,120 179,110 C198,120 208,140 238,194" stroke={FIBRE_STROKE} strokeWidth="21" />
            <path d="M120,26 C150,80 160,100 179,110 C198,100 208,80 238,26" stroke={DNA_STROKE} strokeWidth="2.2" strokeDasharray="6 9" opacity=".8" />
            <path d="M120,194 C150,140 160,120 179,110 C198,120 208,140 238,194" stroke={DNA_STROKE} strokeWidth="2.2" strokeDasharray="6 9" opacity=".8" />
          </g>
          <circle cx="179" cy="110" r="10" fill={DNA_STROKE} />
        </svg>
      );
  }
}

export function ChromosomeExperience() {
  const locale = useLocale() as Locale;
  const en = locale === "en";
  const txt = useCallback(
    (f: { vi: string; en: string }) => (en ? f.en : f.vi),
    [en],
  );

  const [index, setIndex] = useState(0);
  const level = CHROMOSOME_LEVELS[index];
  const total = CHROMOSOME_LEVELS.length;
  const isNucleosome = level.id === "nucleosome";

  return (
    <div>
      {/* Thanh chọn 5 cấp — nút nào cũng ≥44px chiều cao chạm. */}
      <ol className="flex items-start">
        {CHROMOSOME_LEVELS.map((l, i) => {
          const isActive = i === index;
          return (
            <li key={l.id} className="relative flex-1">
              {i > 0 && (
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-[15px] right-1/2 left-[-50%] h-0.5 transition-colors duration-500",
                    i <= index ? "bg-amber-400/60" : "bg-white/10",
                  )}
                />
              )}
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-current={isActive ? "step" : undefined}
                className="relative z-10 flex min-h-11 w-full flex-col items-center gap-1.5 px-0.5"
              >
                <span
                  className={cn(
                    "grid size-[30px] place-items-center rounded-full border text-sm font-bold transition-all duration-300",
                    isActive
                      ? "scale-110 border-amber-400 bg-amber-400/20 text-amber-200 shadow-[0_0_16px_rgba(251,191,36,0.35)] ring-2 ring-amber-400/30"
                      : i < index
                        ? "border-amber-400/40 bg-[#141b2e] text-amber-200/80"
                        : "border-white/20 bg-[#141b2e] text-white/70",
                  )}
                >
                  {i + 1}
                </span>
                <span
                  className={cn(
                    "text-center text-meta leading-tight",
                    isActive
                      ? "font-bold text-amber-200"
                      : "text-muted-foreground",
                  )}
                >
                  {txt(l.name)}
                  <br />
                  {txt(l.diameter)}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      {/* Sân khấu sơ đồ của cấp đang chọn */}
      <div className="relative mt-3 h-[280px] overflow-hidden rounded-3xl border bg-stage-deep sm:h-[320px]">
        {/* Nền sân khấu: hai quầng sáng + lưới chấm mờ — cùng ngôn ngữ
            khí quyển với cảnh 3D, sơ đồ vẫn là SVG chính xác ghi nhãn. */}
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(340px 220px at 50% 42%, rgba(49,68,126,0.6), transparent 70%), radial-gradient(220px 160px at 82% 88%, rgba(120,84,20,0.22), transparent 70%)",
          }}
        />
        <div
          aria-hidden
          className="absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage:
              "radial-gradient(rgba(148,175,230,0.16) 1px, transparent 1px)",
            backgroundSize: "22px 22px",
            maskImage:
              "radial-gradient(70% 70% at 50% 50%, black, transparent)",
            WebkitMaskImage:
              "radial-gradient(70% 70% at 50% 50%, black, transparent)",
          }}
        />
        <div
          key={level.id}
          className="absolute inset-0 px-4 pt-16 pb-10 [filter:drop-shadow(0_10px_24px_rgba(0,0,0,0.45))] motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 motion-safe:duration-500 sm:p-4"
        >
          <LevelSchematic id={level.id} />
        </div>
        <p className="absolute top-3 right-4 left-4 mx-auto w-fit max-w-full rounded-full border border-white/10 bg-stage-bg/60 px-3.5 py-1.5 text-center text-xs leading-relaxed text-white/90 backdrop-blur-glass sm:text-sm">
          {txt(level.annotation)}
        </p>
        <p className="absolute bottom-3 left-4 rounded-full border border-white/10 bg-stage-bg/60 px-2.5 py-1 text-meta text-white/75 backdrop-blur-glass">
          {isNucleosome
            ? txt(CHROMOSOME_UI.realModelTitle)
            : txt(CHROMOSOME_UI.schematicNote)}
        </p>
      </div>

      {/* Dòng tỉ lệ dưới sân khấu */}
      <div className="mt-2.5 flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium">
          {txt(CHROMOSOME_UI.levelWord)} {index + 1} / {total} · {txt(level.name)}
        </span>
        <span className="text-muted-foreground">
          {txt(CHROMOSOME_UI.diameterWord)} {txt(level.diameter)}
        </span>
      </div>

      {/* Thẻ mô hình THẬT cho cấp nucleosome — ảnh chụp từ mô hình
          PDB 1EQZ có sẵn của site, không phải tranh sơ đồ. */}
      {isNucleosome && (
        <div className="mt-4 flex flex-col gap-4 rounded-3xl border border-indigo-300/30 bg-indigo-400/[0.07] p-4 sm:flex-row sm:items-center">
          <div className="relative aspect-[8/5] w-full shrink-0 overflow-hidden rounded-2xl sm:w-52">
            <CardImage
              src={assetUrl("explore/nucleosome.jpg")}
              name="Nucleosome"
              color="#818cf8"
            />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold">
              {txt(CHROMOSOME_UI.realModelTitle)}
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {txt(CHROMOSOME_UI.realModelBody)}
            </p>
            <Link
              href="/micro-world/nucleosome"
              className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-indigo-400 px-4 text-sm font-bold text-stage-bg transition-transform hover:scale-[1.03]"
            >
              <Box className="size-4" />
              {txt(CHROMOSOME_UI.realModelCta)}
              <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      )}

      {/* Tờ giải thích của cấp */}
      <section
        key={level.id}
        className="mt-4 rounded-3xl border bg-white/[0.03] p-5 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-500"
      >
        <h2 className="font-display text-xl font-bold tracking-tight">
          {txt(level.heading)}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {txt(level.body)}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
          {level.figures.map((f, fi) => (
            <div
              key={f.value}
              className="rounded-2xl border bg-white/[0.03] p-3.5 transition-colors hover:border-amber-300/30 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:fill-mode-both motion-safe:duration-500"
              style={{ animationDelay: `${fi * 70}ms` }}
            >
              <p className="font-display text-2xl font-bold text-amber-300">
                {f.value}
              </p>
              <p className="mt-1 text-xs leading-relaxed font-medium">
                {txt(f.label)}
              </p>
              <p className="mt-1.5 text-meta text-muted-foreground">
                {txt(CHROMOSOME_UI.sourceWord)}: {f.source}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {index > 0 && (
            <button
              type="button"
              onClick={() => setIndex(index - 1)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors hover:bg-white/[0.05]"
            >
              <ArrowLeft className="size-4" />
              {txt(CHROMOSOME_UI.prevLevel)}: {txt(CHROMOSOME_LEVELS[index - 1].name)}
            </button>
          )}
          {index < total - 1 && (
            <button
              type="button"
              onClick={() => setIndex(index + 1)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors hover:bg-white/[0.05]"
            >
              {txt(CHROMOSOME_UI.nextLevel)}: {txt(CHROMOSOME_LEVELS[index + 1].name)}
              <ArrowRight className="size-4" />
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
