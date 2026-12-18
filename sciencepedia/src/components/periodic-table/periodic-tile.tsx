"use client";

import { useEffect, useRef, useState } from "react";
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
 *
 * Ngữ nghĩa (A11Y-04): ô là `gridcell` của lưới cha, mang
 * `aria-rowindex`/`aria-colindex` theo toạ độ thật thay cho phần tử
 * `row` — lưới CSS phẳng không có hàng DOM, và bọc hàng bằng
 * `display:contents` thì một số trình đọc màn hình nuốt mất ngữ nghĩa
 * của chính phần tử bọc. `aria-selected` thay `aria-pressed` (thuộc
 * tính của button, không hợp lệ trên gridcell); trạng thái khay so
 * sánh vốn chỉ là chấm trắng nay nằm trong `aria-label`. Roving
 * tabindex do lưới cha cấp qua `tabIndex` (một điểm dừng Tab cho cả
 * lưới, xem `use-roving-grid.ts`); Enter/Space vẫn kích hoạt như nút.
 */
export function Tile({
  element,
  dimmed,
  selected,
  inCompare,
  tabIndex,
  onSelect,
}: {
  element: ChemElement;
  dimmed: boolean;
  selected: boolean;
  inCompare: boolean;
  /** Roving tabindex từ lưới cha: 0 cho ô giữ điểm dừng Tab, -1 còn lại. */
  tabIndex: number;
  onSelect: (e: ChemElement) => void;
}) {
  const locale = useLocale();
  const t = useTranslations("periodicTable");
  const color = CATEGORY_COLORS[element.category];
  const name = elementName(element, locale);

  /* MOB-11/INT-04 (audit UX 2026-12-15): tooltip xem trước trước đây chỉ
     hiện khi rê chuột (group-hover) kèm `title` trùng lặp — chạm là mở
     dialog luôn, focus bàn phím không thấy khối lượng/trạng thái. Nay:
     hover + focus-visible cùng hiện tooltip, bỏ `title`, aria-label mang
     cả khối lượng/trạng thái, và trên thiết bị không-hover chạm lần đầu
     chỉ hiện nhãn xem trước (tự ẩn sau 2,6s), chạm lần nữa mới mở dialog
     — lớp "liếc nhanh" của desktop có đường chạm tương đương. */
  const [preview, setPreview] = useState(false);
  const previewTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(previewTimer.current), []);

  const handleClick = () => {
    if (!preview && window.matchMedia("(hover: none)").matches) {
      setPreview(true);
      window.clearTimeout(previewTimer.current);
      previewTimer.current = window.setTimeout(() => setPreview(false), 2600);
      return;
    }
    setPreview(false);
    onSelect(element);
  };

  return (
    <button
      type="button"
      role="gridcell"
      data-number={element.number}
      tabIndex={tabIndex}
      onClick={handleClick}
      aria-label={`${element.number} · ${element.symbol} · ${name} · ${element.mass} u · ${t(`states.${element.phase}`)} · ${t(`categories.${element.category}`)}${inCompare ? ` · ${t("detail.inCompare")}` : ""}`}
      aria-selected={selected}
      aria-rowindex={element.ypos}
      aria-colindex={element.xpos}
      className={cn(
        "group relative flex aspect-square w-full flex-col justify-between rounded-[7px] border p-1 text-left transition-all duration-300 ease-out",
        "hover:z-10 hover:scale-[1.14] hover:shadow-[0_0_22px_-2px_var(--tile)] focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:outline-none",
        dimmed && "opacity-45 saturate-50",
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
      <span className="flex items-start justify-between text-meta leading-none text-white/70">
        <span>{element.number}</span>
        {inCompare && (
          <span className="size-1.5 rounded-full bg-white" aria-hidden />
        )}
      </span>
      <span className="text-center font-display text-[0.9375rem] leading-none font-bold text-white sm:text-base">
        {element.symbol}
      </span>
      <span className="min-w-0 truncate text-center text-meta leading-tight text-white/70">
        {name}
      </span>
      {/* Tooltip xem trước: rê chuột, focus bàn phím, hoặc chạm lần đầu */}
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute bottom-full left-1/2 z-20 mb-1.5 hidden w-32 -translate-x-1/2 rounded-lg border border-white/15 bg-stage-popover/97 px-2.5 py-2 text-center shadow-xl group-hover:block group-focus-visible:block",
          preview && "block",
        )}
      >
        <span className="block text-xs font-bold text-white">{name}</span>
        <span className="mt-0.5 block text-meta text-white/70">
          {element.mass} u · {t(`states.${element.phase}`)}
        </span>
        <span className="mt-0.5 block text-meta" style={{ color }}>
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
  name,
  color,
}: {
  col: number;
  row: number;
  label: string;
  name: string;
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
      <span className="text-meta leading-tight font-semibold" style={{ color }}>
        {label}
      </span>
      <span className="max-w-full truncate text-meta leading-tight text-white/70">
        {name}
      </span>
    </div>
  );
}
