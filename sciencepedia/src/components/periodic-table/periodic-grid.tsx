"use client";

import { useCallback, useRef } from "react";
import { useLocale, useTranslations } from "next-intl";

import {
  CATEGORY_COLORS,
  ELEMENTS,
  elementName,
  type ChemElement,
} from "@/lib/periodic-table/elements";
import { cn } from "@/lib/utils";
import { PeriodicMap } from "./periodic-map";
import { Placeholder, Tile } from "./periodic-tile";

/**
 * Ô nguyên tố cho chế độ di động (kiểm toán H6): khổ chạm lớn (≥ 64 px),
 * không tooltip hover, chạm để mở cùng hộp thoại chi tiết như lưới lớn.
 */
function MobileTile({
  element,
  dimmed,
  selected,
  inCompare,
  onSelect,
}: {
  element: ChemElement;
  dimmed: boolean;
  selected: boolean;
  inCompare: boolean;
  onSelect: (e: ChemElement) => void;
}) {
  const locale = useLocale();
  const t = useTranslations("periodicTable");
  const color = CATEGORY_COLORS[element.category];
  const name = elementName(element, locale);

  return (
    <button
      type="button"
      data-number={element.number}
      onClick={() => onSelect(element)}
      aria-label={`${element.number} · ${element.symbol} · ${name} · ${t(`categories.${element.category}`)}`}
      aria-pressed={selected}
      className={cn(
        "relative flex min-h-16 flex-col justify-between overflow-hidden rounded-lg border p-1.5 text-left transition-opacity",
        "focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:outline-none",
        dimmed && "opacity-25 saturate-50",
        selected && "ring-2 ring-white",
      )}
      style={
        {
          borderColor: `${color}90`,
          background: `linear-gradient(155deg, ${color}38 0%, rgba(15,23,42,0.92) 62%)`,
        } as React.CSSProperties
      }
    >
      <span className="flex items-start justify-between text-[11px] leading-none text-white/70">
        <span>{element.number}</span>
        {inCompare && <span className="size-1.5 rounded-full bg-white" aria-hidden />}
      </span>
      <span className="font-display text-lg leading-none font-bold text-white">
        {element.symbol}
      </span>
      <span className="truncate text-[11px] leading-tight text-white/70">{name}</span>
    </button>
  );
}

/**
 * Lưới bảng tuần hoàn 18 cột: bảng chính 7 chu kỳ + dãy Lantan/Actini tách
 * xuống dưới (hàng 9/10 trong dữ kiện, hiển thị ở hàng 8/9 sau một khe hở).
 * Ô không khớp bộ lọc bị làm mờ thay vì biến mất — giữ nguyên hình bảng.
 * Ba chế độ theo bề ngang (kiểm toán UX di động 2026-12-09):
 * dưới `sm` là danh sách theo nhóm danh mục + chip nhảy nhóm (H6);
 * `sm` → dưới `xl` là chế độ bản đồ chụm/kéo + minimap (Major 4, xem
 * `periodic-map.tsx`) — ở `lg` khung chứa chỉ còn 928px nên ô fluid
 * ~48px là quá chật, bản đồ chạy tiếp tới `xl`; từ `xl` lưới fluid
 * theo khung chứa (nội dung 1184px, ô ~62px), không cuộn ngang nữa.
 */
export function PeriodicGrid({
  matches,
  selectedNumber,
  compareNumbers,
  onSelect,
}: {
  matches: Set<number> | null; // null = không lọc, mọi ô đều sáng
  selectedNumber: number | null;
  compareNumbers: Set<number>;
  onSelect: (e: ChemElement) => void;
}) {
  const gridRef = useRef<HTMLDivElement>(null);

  const onKeyDown = useCallback((ev: React.KeyboardEvent) => {
    const target = ev.target as HTMLElement;
    const num = Number(target.dataset?.number);
    if (!num) return;
    let next: number | null = null;
    if (ev.key === "ArrowRight") next = Math.min(118, num + 1);
    else if (ev.key === "ArrowLeft") next = Math.max(1, num - 1);
    else if (ev.key === "ArrowDown") next = Math.min(118, num + 18);
    else if (ev.key === "ArrowUp") next = Math.max(1, num - 18);
    if (next != null) {
      ev.preventDefault();
      gridRef.current
        ?.querySelector<HTMLElement>(`[data-number="${next}"]`)
        ?.focus();
    }
  }, []);

  const gridStyle: React.CSSProperties = {
    gridTemplateColumns: "repeat(18, minmax(0, 1fr))",
  };

  const t = useTranslations("periodicTable");
  const categories = (Object.keys(CATEGORY_COLORS) as ChemElement["category"][])
    .map((category) => ({
      category,
      elements: ELEMENTS.filter((e) => e.category === category),
    }))
    .filter((g) => g.elements.length > 0);

  return (
    <>
      {/* Di động (< sm): chip nhảy nhóm + các mục theo danh mục */}
      <div className="sm:hidden">
        <div className="flex flex-wrap gap-1.5 pb-3">
          {categories.map(({ category, elements }) => (
            <a
              key={category}
              href={`#pt-cat-${category}`}
              className="max-lg:min-h-11 inline-flex min-h-10 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-medium text-white/85"
            >
              <span
                aria-hidden
                className="size-2 rounded-full"
                style={{ background: CATEGORY_COLORS[category] }}
              />
              {t(`categories.${category}`)} · {elements.length}
            </a>
          ))}
        </div>
        {categories.map(({ category, elements }) => (
          <section key={category} id={`pt-cat-${category}`} className="scroll-mt-20 pb-4">
            <h3 className="flex items-center gap-2 pb-2 text-sm font-semibold text-white">
              <span
                aria-hidden
                className="h-4 w-1.5 rounded-full"
                style={{ background: CATEGORY_COLORS[category] }}
              />
              {t(`categories.${category}`)}
              <span className="text-xs font-normal text-white/70">{elements.length}</span>
            </h3>
            <div className="grid grid-cols-4 gap-1.5">
              {elements.map((e) => (
                <MobileTile
                  key={e.number}
                  element={e}
                  dimmed={matches != null && !matches.has(e.number)}
                  selected={selectedNumber === e.number}
                  inCompare={compareNumbers.has(e.number)}
                  onSelect={onSelect}
                />
              ))}
            </div>
          </section>
        ))}
      </div>

    <PeriodicMap
      matches={matches}
      selectedNumber={selectedNumber}
      compareNumbers={compareNumbers}
      onSelect={onSelect}
    />

    <div className="hidden xl:block">
      <div
        ref={gridRef}
        onKeyDown={onKeyDown}
        className="grid w-full gap-1"
        style={gridStyle}
        role="grid"
        aria-label="Periodic table"
      >
        {ELEMENTS.map((e) => (
          <Tile
            key={e.number}
            element={e}
            dimmed={matches != null && !matches.has(e.number)}
            selected={selectedNumber === e.number}
            inCompare={compareNumbers.has(e.number)}
            onSelect={onSelect}
          />
        ))}
        <Placeholder col={3} row={6} label="57–70" color={CATEGORY_COLORS.lanthanide} />
        <Placeholder col={3} row={7} label="89–102" color={CATEGORY_COLORS.actinide} />
        {/* Khe hở giữa bảng chính và dãy f */}
        <div style={{ gridColumn: "1 / -1", gridRow: 8 }} className="h-2.5" aria-hidden />
      </div>
    </div>
    </>
  );
}
