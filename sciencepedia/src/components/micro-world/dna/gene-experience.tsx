"use client";

import { useCallback, useState } from "react";
import { useLocale } from "next-intl";
import { ArrowRight } from "lucide-react";

import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import {
  GENE_SEGMENTS,
  GENE_UI,
  HBB_FACTS,
  geneSegment,
  type GeneSegmentId,
} from "@/lib/cell/gene";
import { cn } from "@/lib/utils";

/**
 * Chế độ Gen của trang DNA (Major #1, mockup khung A đã duyệt): sơ đồ
 * SVG minh hoạ một gen điển hình với 4 đoạn chạm được (vùng khởi động ·
 * exon · intron · điểm kết thúc) + ví dụ thật gen HBB (số liệu NCBI
 * Gene ID 3043 / RefSeq NM_000518.5, xem `lib/cell/gene.ts`).
 *
 * Sơ đồ được ghi nhãn “Sơ đồ minh hoạ” và kèm dòng trung thực tách nó
 * khỏi mô hình 3D 1BNA của chế độ Chuỗi ADN — không bao giờ ám chỉ mô
 * hình đó là gen HBB.
 */

/** Khối trên sơ đồ: một đoạn vật lý của gen. Nhiều khối có thể cùng trỏ
 * về một loại đoạn (3 exon, 2 intron trong gen điển hình). */
const BLOCKS: {
  seg: GeneSegmentId;
  x: number;
  w: number;
  thin?: boolean;
  inner?: string;
  labelBelow?: boolean;
}[] = [
  { seg: "promoter", x: 70, w: 82, labelBelow: true },
  { seg: "exon", x: 166, w: 78, inner: "1" },
  { seg: "intron", x: 256, w: 76, thin: true, labelBelow: true },
  { seg: "exon", x: 344, w: 78, inner: "2", labelBelow: true },
  { seg: "intron", x: 434, w: 66, thin: true },
  { seg: "exon", x: 512, w: 72, inner: "3" },
  { seg: "terminator", x: 598, w: 62, labelBelow: true },
];

export function GeneExperience() {
  const locale = useLocale() as Locale;
  const en = locale === "en";
  const txt = useCallback(
    (f: { vi: string; en: string }) => (en ? f.en : f.vi),
    [en],
  );
  const [selected, setSelected] = useState<GeneSegmentId>("promoter");
  const seg = geneSegment(selected);

  const keySelect = (id: GeneSegmentId) => (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setSelected(id);
    }
  };

  // ---- Thẻ giải thích đoạn đang chọn — panel bên (desktop) / dưới
  // khung (mobile), cùng khuôn thẻ chi tiết của chế độ Chuỗi ADN ----
  const explainer = (
    <div
      key={selected}
      className="flex h-full flex-col rounded-3xl border bg-stage-bg/90 p-5 text-white motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300"
    >
      <p className="text-label font-semibold tracking-wider text-white/70 uppercase">
        {txt(GENE_UI.roleTitle)}
      </p>
      <h3 className="font-display mt-2 flex items-center gap-2.5 text-lg font-bold">
        <span
          className="size-3.5 shrink-0 rounded-full"
          style={{ backgroundColor: seg.color }}
        />
        {txt(seg.name)}
      </h3>
      <p className="mt-2 text-sm leading-relaxed text-white/85">{txt(seg.role)}</p>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {GENE_SEGMENTS.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={s.id === selected}
            onClick={() => setSelected(s.id)}
            className={cn(
              "max-lg:min-h-11 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
              s.id === selected
                ? "border-amber-300/60 bg-amber-400/15 text-amber-200"
                : "border-white/15 bg-white/[0.04] text-white/75 hover:bg-white/[0.08] hover:text-white",
            )}
          >
            {txt(s.name)}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div>
      <h2 className="font-display text-2xl font-bold tracking-tight">
        {txt(GENE_UI.heading)}
      </h2>
      <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        {txt(GENE_UI.intro)}
      </p>

      <div className="mt-4 lg:flex lg:items-stretch lg:gap-4">
        {/* Sân khấu sơ đồ */}
        <div className="relative flex-1 overflow-hidden rounded-3xl border bg-stage-deep px-2 pt-12 pb-4 sm:px-4 sm:py-4">
          {/* Nền sân khấu cùng ngôn ngữ khí quyển với stepper nhiễm
              sắc thể — sơ đồ SVG vẫn ghi nhãn minh hoạ như cũ. */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(420px 240px at 50% 45%, rgba(49,68,126,0.5), transparent 70%), radial-gradient(240px 160px at 88% 90%, rgba(120,84,20,0.18), transparent 70%)",
            }}
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-[0.3]"
            style={{
              backgroundImage:
                "radial-gradient(rgba(148,175,230,0.16) 1px, transparent 1px)",
              backgroundSize: "22px 22px",
              maskImage:
                "radial-gradient(72% 72% at 50% 50%, black, transparent)",
              WebkitMaskImage:
                "radial-gradient(72% 72% at 50% 50%, black, transparent)",
            }}
          />
          <span className="absolute top-3 left-3 z-10 rounded-full border border-white/15 bg-stage-bg/70 px-2.5 py-1 text-label font-semibold tracking-wider text-white/75 uppercase backdrop-blur-glass">
            {txt(GENE_UI.schematicLabel)}
          </span>
          <svg
            viewBox="0 0 720 250"
            className="relative mx-auto w-full max-w-[760px]"
            role="group"
            aria-label={txt(GENE_UI.tapHint)}
          >
            {/* Hai mạch ADN chạy xuyên suốt — phần ngoài gen mờ hơn */}
            <path
              d="M16,96 C160,64 320,128 480,96 C580,76 660,110 704,92"
              stroke="#5f7fc9"
              strokeWidth="5"
              fill="none"
              opacity="0.55"
            />
            <path
              d="M16,140 C160,108 320,172 480,140 C580,120 660,154 704,136"
              stroke="#5f7fc9"
              strokeWidth="5"
              fill="none"
              opacity="0.35"
            />
            <text x="16" y="66" fontSize="13" fill="#8b96ad">5′</text>
            <text x="688" y="66" fontSize="13" fill="#8b96ad">3′</text>

            {BLOCKS.map((b, i) => {
              const s = geneSegment(b.seg);
              const isSel = b.seg === selected;
              const y = b.thin ? 100 : 84;
              const h = b.thin ? 36 : 68;
              return (
                <g
                  key={i}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSel}
                  aria-label={txt(s.name)}
                  onClick={() => setSelected(b.seg)}
                  onKeyDown={keySelect(b.seg)}
                  className="cursor-pointer outline-none transition-opacity duration-300 [&:focus-visible_rect]:stroke-[#ffd97a]"
                  opacity={isSel ? 1 : 0.45}
                >
                  <rect
                    x={b.x}
                    y={y}
                    width={b.w}
                    height={h}
                    rx={b.thin ? 8 : 12}
                    fill={s.color}
                    fillOpacity={b.thin ? 0.25 : 0.85}
                    stroke={s.color}
                    strokeWidth={isSel ? 3 : 1.5}
                    strokeDasharray={b.thin ? "5 4" : undefined}
                    style={
                      isSel
                        ? { filter: `drop-shadow(0 0 10px ${s.color}66)` }
                        : undefined
                    }
                  />
                  {b.inner && (
                    <text
                      x={b.x + b.w / 2}
                      y={y + h / 2 + 5}
                      textAnchor="middle"
                      fontSize="15"
                      fontWeight="700"
                      fill="#0b0e14"
                    >
                      {b.inner}
                    </text>
                  )}
                  {b.labelBelow && (
                    <text
                      x={b.x + b.w / 2}
                      y={196}
                      textAnchor="middle"
                      fontSize="13.5"
                      fontWeight={isSel ? 700 : 400}
                      fill={isSel ? "#ffd97a" : "#c3cbdd"}
                    >
                      {txt(s.name)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
          <p className="relative pb-1 text-center text-xs text-white/70">
            {txt(GENE_UI.tapHint)}
          </p>
        </div>

        {/* Thẻ giải thích: panel phải trên desktop */}
        <div className="hidden w-[364px] shrink-0 lg:block">{explainer}</div>
      </div>

      {/* Thẻ giải thích dưới khung (mobile) */}
      <div className="mt-4 lg:hidden">{explainer}</div>

      {/* Dòng trung thực — không bao giờ được bỏ */}
      <p className="mt-4 rounded-2xl border border-dashed border-white/15 bg-white/[0.03] px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        {txt(GENE_UI.honesty)}
      </p>

      {/* Ví dụ thật: gen HBB */}
      <section className="mt-8">
        <h3 className="font-display text-2xl font-bold tracking-tight">
          {txt(GENE_UI.hbbTitle)}
        </h3>
        <p className="mt-1 text-sm font-semibold text-amber-300">
          {txt(GENE_UI.hbbMeta)}
        </p>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
          {txt(GENE_UI.hbbBody)}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {GENE_SEGMENTS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSelected(s.id)}
              className="max-lg:min-h-11 rounded-full border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs font-medium transition-colors hover:bg-white/[0.08]"
            >
              {s.id === "exon" ? txt(GENE_UI.exonChip) : txt(s.name)}
            </button>
          ))}
          <Link
            href="/glossary/gen"
            className="max-lg:min-h-11 inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-400/20"
          >
            {txt(GENE_UI.geneToProtein)}
            <ArrowRight className="size-3.5" />
          </Link>
        </div>

        <h4 className="font-display mt-8 text-lg font-bold">
          {txt(GENE_UI.hbbFactsTitle)}
        </h4>
        <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-3">
          {HBB_FACTS.map((f) => (
            <div
              key={f.value}
              className="rounded-3xl border bg-white/[0.03] p-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-amber-300/30"
            >
              <p className="font-display text-2xl font-bold break-words text-amber-300">
                {f.value}
              </p>
              <p className="mt-1.5 text-sm font-medium">{txt(f.label)}</p>
              <p className="mt-2 text-meta text-muted-foreground">
                {txt(GENE_UI.source)}: {f.source}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
