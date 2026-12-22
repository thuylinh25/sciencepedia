"use client";

import { useLocale } from "next-intl";

import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export type DnaMode = "dna" | "gene" | "chromosome";

/**
 * Hàng chuyển chế độ dùng chung của cụm DNA (mockup đã duyệt, khung A):
 * [Chuỗi ADN] [Gen] [Nhiễm sắc thể]. Trang DNA vẽ nó với
 * `active="dna"`, trang Nhiễm sắc thể với `active="chromosome"`.
 *
 * Tab Gen trỏ về `/micro-world/dna?mode=gen` (chế độ Gen đã xây — xem
 * `gene-experience.tsx`). Tab đang chọn không phải liên kết (aria-current).
 *
 * Khi trang DNA tự quản lý chế độ, nó truyền `onSelect`: hai tab ADN/Gen
 * thành nút bấm chuyển chế độ ngay trong trang (đồng bộ URL bằng
 * history.pushState, không tải lại trang); tab Nhiễm sắc thể vẫn là
 * liên kết sang trang riêng. Không truyền `onSelect` (trang Nhiễm sắc
 * thể) thì cả ba tab giữ nguyên hành vi liên kết như trước.
 */
const MODES: {
  id: DnaMode;
  href: string;
  label: { vi: string; en: string };
}[] = [
  {
    id: "dna",
    href: "/micro-world/dna",
    label: { vi: "Chuỗi ADN", en: "DNA strand" },
  },
  {
    id: "gene",
    href: "/micro-world/dna?mode=gen",
    label: { vi: "Gen", en: "Gene" },
  },
  {
    id: "chromosome",
    href: "/micro-world/chromosome",
    label: { vi: "Nhiễm sắc thể", en: "Chromosome" },
  },
];

export function DnaModeSwitch({
  active,
  onSelect,
}: {
  active: DnaMode;
  onSelect?: (mode: DnaMode) => void;
}) {
  const locale = useLocale() as Locale;
  const en = locale === "en";

  return (
    <nav
      aria-label={en ? "DNA exploration modes" : "Chế độ khám phá DNA"}
      className="mb-5 flex gap-1.5 overflow-x-auto pb-0.5 sm:gap-2"
    >
      {MODES.map((mode) => {
        const isActive = mode.id === active;
        const className = cn(
          // min-h-11: sàn chạm 44px cho điều hướng chính (audit H-1).
          "flex min-h-[44px] min-w-0 flex-1 items-center justify-center rounded-full border px-2 text-center text-[11px] leading-[14px] whitespace-nowrap transition-colors sm:px-3 sm:text-sm",
          isActive
            ? "border-amber-400 bg-amber-400/15 font-bold text-amber-200"
            : "border-white/10 bg-white/[0.03] text-muted-foreground hover:bg-white/[0.06] hover:text-foreground",
        );
        const label = en ? mode.label.en : mode.label.vi;
        if (isActive) {
          return (
            <span key={mode.id} aria-current="page" className={className}>
              {label}
            </span>
          );
        }
        // Trong trang DNA (có onSelect), tab ADN/Gen chuyển chế độ tại
        // chỗ; tab Nhiễm sắc thể luôn là liên kết sang trang riêng.
        if (onSelect && mode.id !== "chromosome") {
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => onSelect(mode.id)}
              className={className}
            >
              {label}
            </button>
          );
        }
        return (
          <Link key={mode.id} href={mode.href} className={className}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
