"use client";

import { useLocale, useTranslations } from "next-intl";

import {
  CATEGORY_COLORS,
  elementName,
  type ChemElement,
} from "@/lib/periodic-table/elements";
import { cn } from "@/lib/utils";

/**
 * Một ô nguyên tố của lưới lớn — dùng chung cho lưới fluid (xl trở lên)
 * và chế độ bản đồ (sm → dưới xl). Ô không khớp bộ lọc bị làm mờ thay vì
 * biến mất; vòng sáng = đang chọn, chấm trắng = đang trong khay so sánh.
 */
export function Tile({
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
      title={`${name} (${element.symbol})`}
      className={cn(
        "group relative flex aspect-square w-full flex-col justify-between overflow-hidden rounded-[7px] border p-1 text-left transition-all duration-300 ease-out",
        "hover:z-10 hover:scale-[1.14] hover:shadow-[0_0_22px_-2px_var(--tile)] focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:outline-none",
        dimmed && "opacity-25 saturate-50",
        selected && "ring-2 ring-white",
      )}
      style={
        {
          "--tile": color,
          borderColor: `${color}90`,
          background: `linear-gradient(155deg, ${color}38 0%, rgba(15,23,42,0.92) 62%)`,
          gridColumn: element.xpos,
          gridRow: element.ypos,
        } as React.CSSProperties
      }
    >
      <span className="flex items-start justify-between text-[10px] leading-none text-white/70">
        <span>{element.number}</span>
        {inCompare && (
          <span className="size-1.5 rounded-full bg-white" aria-hidden />
        )}
      </span>
      <span className="text-center font-display text-[15px] leading-none font-bold text-white sm:text-base">
        {element.symbol}
      </span>
      <span className="truncate text-center text-[10px] leading-tight text-white/70">
        {name}
      </span>
      {/* Tooltip preview khi rê chuột */}
      <span className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1.5 hidden w-32 -translate-x-1/2 rounded-lg border border-white/15 bg-[#0b1530]/97 px-2.5 py-2 text-center shadow-xl group-hover:block">
        <span className="block text-xs font-bold text-white">{name}</span>
        <span className="mt-0.5 block text-[10px] text-white/70">
          {element.mass} u · {t(`states.${element.phase}`)}
        </span>
        <span className="mt-0.5 block text-[10px]" style={{ color }}>
          {t(`categories.${element.category}`)}
        </span>
      </span>
    </button>
  );
}

/** Ô giữ chỗ cho dãy Lantan/Actini ở hàng chính (57–70 / 89–102). */
export function Placeholder({
  col,
  row,
  label,
  color,
}: {
  col: number;
  row: number;
  label: string;
  color: string;
}) {
  return (
    <div
      aria-hidden
      className="flex aspect-square w-full flex-col items-center justify-center rounded-[7px] border border-dashed p-1 text-center"
      style={{
        borderColor: `${color}70`,
        background: `${color}14`,
        gridColumn: col,
        gridRow: row,
      }}
    >
      <span className="text-[10px] leading-tight font-semibold" style={{ color }}>
        {label}
      </span>
    </div>
  );
}
