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
 * Tab Gen trỏ về `/micro-world/dna?mode=gen`: chế độ Gen do một PR tiếp
 * theo xây — cho tới lúc đó tham số `mode` bị bỏ qua và trang DNA hiện
 * như thường. Tab đang chọn không phải liên kết (aria-current).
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

export function DnaModeSwitch({ active }: { active: DnaMode }) {
  const locale = useLocale() as Locale;
  const en = locale === "en";

  return (
    <nav
      aria-label={en ? "DNA exploration modes" : "Chế độ khám phá DNA"}
      className="mb-5 flex gap-2"
    >
      {MODES.map((mode) => {
        const isActive = mode.id === active;
        const className = cn(
          // min-h-11: sàn chạm 44px cho điều hướng chính (audit H-1).
          "flex min-h-11 flex-1 items-center justify-center rounded-full border px-3 text-center text-sm transition-colors",
          isActive
            ? "border-amber-400 bg-amber-400/15 font-bold text-amber-200"
            : "border-white/10 bg-white/[0.03] text-muted-foreground hover:bg-white/[0.06] hover:text-foreground",
        );
        return isActive ? (
          <span key={mode.id} aria-current="page" className={className}>
            {en ? mode.label.en : mode.label.vi}
          </span>
        ) : (
          <Link key={mode.id} href={mode.href} className={className}>
            {en ? mode.label.en : mode.label.vi}
          </Link>
        );
      })}
    </nav>
  );
}
