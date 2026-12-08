"use client";

import { useLocale, useTranslations } from "next-intl";
import { X } from "lucide-react";

import {
  CATEGORY_COLORS,
  elementName,
  formatMass,
  kelvinToCelsius,
  type ChemElement,
} from "@/lib/periodic-table/elements";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { ConfigText } from "./element-detail";

interface Row {
  label: string;
  values: (string | null)[];
  numeric?: (number | null)[];
}

/**
 * Bảng so sánh tối đa 3 nguyên tố. Giá trị số: cực trị trong hàng được đánh
 * dấu (chấm màu) để mắt đọc nhanh điểm khác biệt; ô thiếu dữ liệu hiện "—".
 */
export function CompareDialog({
  elements,
  open,
  onOpenChange,
  onRemove,
}: {
  elements: ChemElement[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRemove: (e: ChemElement) => void;
}) {
  const t = useTranslations("periodicTable");
  const locale = useLocale();

  const rows: Row[] = [
    {
      label: t("compare.atomicNumber"),
      values: elements.map((e) => String(e.number)),
      numeric: elements.map((e) => e.number),
    },
    {
      label: t("detail.atomicMass"),
      values: elements.map((e) => `${formatMass(e.mass)} u`),
      numeric: elements.map((e) => e.mass),
    },
    {
      label: t("detail.category"),
      values: elements.map((e) => t(`categories.${e.category}`)),
    },
    {
      label: t("detail.phase"),
      values: elements.map((e) => t(`states.${e.phase}`)),
    },
    {
      label: t("detail.density"),
      values: elements.map((e) =>
        e.density != null ? `${e.density} ${e.densityUnit}` : null,
      ),
      numeric: elements.map((e) => e.density),
    },
    {
      label: t("detail.meltingPoint"),
      values: elements.map((e) =>
        e.meltK != null ? `${kelvinToCelsius(e.meltK)} °C` : null,
      ),
      numeric: elements.map((e) => e.meltK),
    },
    {
      label: t("detail.boilingPoint"),
      values: elements.map((e) =>
        e.boilK != null ? `${kelvinToCelsius(e.boilK)} °C` : null,
      ),
      numeric: elements.map((e) => e.boilK),
    },
    {
      label: t("detail.electronegativity"),
      values: elements.map((e) =>
        e.electronegativity != null ? String(e.electronegativity) : null,
      ),
      numeric: elements.map((e) => e.electronegativity),
    },
    {
      label: t("detail.atomicRadius"),
      values: elements.map((e) => (e.radiusPm != null ? `${e.radiusPm} pm` : null)),
      numeric: elements.map((e) => e.radiusPm),
    },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display">{t("compare.title")}</DialogTitle>
        </DialogHeader>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className="p-2 text-left align-bottom text-xs font-medium text-muted-foreground">
                  {" "}
                </th>
                {elements.map((e) => (
                  <th key={e.number} className="p-2 text-left align-bottom">
                    <div className="flex items-start justify-between gap-1">
                      <div>
                        <span
                          className="font-display text-xl font-bold"
                          style={{ color: CATEGORY_COLORS[e.category] }}
                        >
                          {e.symbol}
                        </span>
                        <span className="block text-xs font-normal text-muted-foreground">
                          {elementName(e, locale)}
                        </span>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-10 lg:size-8"
                        onClick={() => onRemove(e)}
                        aria-label={t("compare.remove", { symbol: e.symbol })}
                      >
                        <X className="size-3.5" />
                      </Button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const nums = (row.numeric ?? []).filter(
                  (v): v is number => v != null,
                );
                const min = nums.length > 1 ? Math.min(...nums) : null;
                const max = nums.length > 1 ? Math.max(...nums) : null;
                return (
                  <tr key={row.label} className="border-t">
                    <th className="p-2 text-left text-xs font-medium whitespace-nowrap text-muted-foreground">
                      {row.label}
                    </th>
                    {row.values.map((v, i) => {
                      const n = row.numeric?.[i];
                      const isExtreme =
                        n != null && (n === min || n === max) && min !== max;
                      return (
                        <td
                          key={i}
                          className={cn("p-2", isExtreme && "font-semibold")}
                        >
                          {v ?? <span className="text-muted-foreground">—</span>}
                          {isExtreme && (
                            <span
                              className={cn(
                                "ml-1.5 inline-block size-1.5 rounded-full align-middle",
                                n === max ? "bg-emerald-400" : "bg-sky-400",
                              )}
                              aria-hidden
                            />
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
              <tr className="border-t">
                <th className="p-2 text-left text-xs font-medium whitespace-nowrap text-muted-foreground">
                  {t("detail.electronConfigShort")}
                </th>
                {elements.map((e) => (
                  <td key={e.number} className="p-2 text-[13px]">
                    <ConfigText config={e.configSemantic} />
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </DialogContent>
    </Dialog>
  );
}
