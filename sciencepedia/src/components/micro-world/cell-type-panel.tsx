"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Activity, Lightbulb, MapPin, Ruler, X } from "lucide-react";

import type { Locale } from "@/i18n/routing";
import type { CellType } from "@/lib/cell/cell-types";
import { PANEL } from "@/components/human-atlas/panel";
import { Chip } from "@/components/ui/chip";
import { cn } from "@/lib/utils";

function text(field: { vi: string; en: string }, locale: string) {
  return locale === "en" ? field.en : field.vi;
}

/**
 * Panel thông tin của một loại tế bào người: nơi sống, kích thước, vai trò
 * và các điểm đặc biệt (mỗi điểm kèm nguồn của nó). Khi mô hình tách được
 * phần (cơ tim, cơ vân, cơ trơn) thì có thêm hàng chip chọn phần — bấm chip
 * hoặc bấm thẳng vào mô hình đều highlight phần đó trong khung 3D.
 */
export function CellTypePanel({
  type,
  selected,
  onSelect,
  extraAfterChips,
  extraFooter,
}: {
  type: CellType;
  selected: string | null;
  onSelect: (id: string | null) => void;
  /** Khối phụ ngay dưới hàng chip phần (lympho: tên phụ + huy hiệu CD). */
  extraAfterChips?: ReactNode;
  /** Khối phụ cuối panel, sau danh sách fact (lympho: bảng so sánh
   *  dấu CD + ghi chú trung thực). */
  extraFooter?: ReactNode;
}) {
  const t = useTranslations("cellType");
  const locale = useLocale() as Locale;
  const currentPart = type.parts.find((p) => p.id === selected) ?? null;

  return (
    <div className={cn(PANEL, "flex max-h-full flex-col overflow-hidden")}>
      <div className="border-b px-4 py-3">
        <h2 className="text-sm font-semibold tracking-wide">
          {text(type.name, locale)}
        </h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {type.parts.length > 0 ? (
            t("selectHint")
          ) : (
            <>
              {/* Hướng dẫn theo loại con trỏ (quét mobile 2026-12-09,
                  H-4): bản chuột nói "cuộn" — thứ không tồn tại trên
                  điện thoại; bản cảm ứng hiện đúng ở thiết bị
                  pointer: coarse. */}
              <span className="[@media(pointer:coarse)]:hidden">
                {t("infoHint")}
              </span>
              <span className="hidden [@media(pointer:coarse)]:block">
                {t("infoHintTouch")}
              </span>
            </>
          )}
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {type.parts.length > 0 && (
          <div className="border-b px-4 py-3">
            <div className="flex flex-wrap gap-2">
              {type.parts.map((part) => (
                <Chip
                  key={part.id}
                  selected={part.id === selected}
                  onClick={() =>
                    onSelect(part.id === selected ? null : part.id)
                  }
                >
                  <span
                    className="size-2.5 rounded-full"
                    style={{ backgroundColor: part.color ?? type.accent }}
                  />
                  {text(part.name, locale)}
                </Chip>
              ))}
            </div>

            {extraAfterChips}

            {currentPart && (
              <div className="mt-3 rounded-2xl bg-background/60 p-3">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-display text-base font-bold">
                    {text(currentPart.name, locale)}
                  </h3>
                  <button
                    type="button"
                    onClick={() => onSelect(null)}
                    aria-label={t("closeDetail")}
                    className="relative after:absolute after:-inset-2.5 after:content-[''] rounded-full p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <X className="size-4" />
                  </button>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed">
                  {text(currentPart.note, locale)}
                </p>
              </div>
            )}
          </div>
        )}

        <div className="space-y-3 px-4 py-4 text-sm">
          <p className="flex gap-2.5">
            <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <span>
              <span className="font-medium">{t("whereLabel")}: </span>
              {text(type.where, locale)}
            </span>
          </p>
          <p className="flex gap-2.5">
            <Ruler className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <span>
              <span className="font-medium">{t("sizeLabel")}: </span>
              {text(type.size, locale)}
            </span>
          </p>
          <p className="flex gap-2.5">
            <Activity className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <span>
              <span className="font-medium">{t("roleLabel")}: </span>
              {text(type.role, locale)}
            </span>
          </p>
        </div>

        <div className="border-t px-4 py-4">
          <h3 className="text-sm font-semibold tracking-wide">
            {t("factsLabel")}
          </h3>
          <div className="mt-3 space-y-4">
            {type.facts.map((fact, i) => (
              <div key={i} className="flex gap-2.5 text-sm">
                <Lightbulb className="mt-0.5 size-4 shrink-0 text-amber-400" />
                <div>
                  <p className="leading-relaxed">{text(fact.text, locale)}</p>
                  <p className="mt-1 text-meta leading-relaxed text-muted-foreground">
                    {t("sourceLabel")}: {fact.source}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {extraFooter}
      </div>
    </div>
  );
}
