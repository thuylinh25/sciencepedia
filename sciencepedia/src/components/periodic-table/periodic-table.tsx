"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Scale, Search, X } from "lucide-react";

import {
  CATEGORY_COLORS,
  CATEGORY_ORDER,
  ELEMENTS,
  elementName,
  foldText,
  type ChemElement,
  type ElementCategory,
} from "@/lib/periodic-table/elements";
import { FLOATING_TRAY } from "@/components/tools/shell-kit";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { CompareDialog } from "./compare-dialog";
import { ElementDetail } from "./element-detail";
import { FlameLab } from "./flame-lab";
import { PeriodicGrid } from "./periodic-grid";
import { StoriesSection } from "./stories-section";

/* h-11 dưới lg theo sàn chạm 44px của site (TOOL-10): select trần
   không qua ui/select nên phải tự giữ sàn. */
const selectClass =
  "h-11 rounded-lg border border-input bg-background px-2.5 text-sm shadow-xs focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none lg:h-9";

/**
 * Khối khám phá chính của trang Bảng tuần hoàn: tìm kiếm + lọc tức thì
 * (ô không khớp bị làm mờ, không biến mất), lưới 118 ô, panel chi tiết,
 * khay so sánh, và các mục Thử lửa / Câu chuyện bên dưới.
 */
export function PeriodicTableExplorer() {
  const t = useTranslations("periodicTable");
  const locale = useLocale();

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<ElementCategory | "">("");
  const [state, setState] = useState("");
  const [period, setPeriod] = useState("");
  const [group, setGroup] = useState("");
  const [selected, setSelected] = useState<ChemElement | null>(null);
  const [compare, setCompare] = useState<ChemElement[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const filtering =
    query.trim() !== "" || category !== "" || state !== "" || period !== "" || group !== "";

  const matches = useMemo(() => {
    if (!filtering) return null;
    const q = foldText(query.trim());
    const set = new Set<number>();
    for (const e of ELEMENTS) {
      if (category && e.category !== category) continue;
      if (state && e.phase !== state) continue;
      if (period && e.period !== Number(period)) continue;
      if (group && e.group !== Number(group)) continue;
      if (q) {
        const hit =
          foldText(e.name).includes(q) ||
          foldText(e.nameVi).includes(q) ||
          e.symbol.toLowerCase() === q ||
          String(e.number) === q;
        if (!hit) continue;
      }
      set.add(e.number);
    }
    return set;
  }, [filtering, query, category, state, period, group]);

  const clearFilters = () => {
    setQuery("");
    setCategory("");
    setState("");
    setPeriod("");
    setGroup("");
  };

  const toggleCompare = (e: ChemElement) => {
    setCompare((prev) => {
      if (prev.some((c) => c.number === e.number)) {
        return prev.filter((c) => c.number !== e.number);
      }
      if (prev.length >= 3) return prev;
      return [...prev, e];
    });
  };

  const compareNumbers = useMemo(
    () => new Set(compare.map((e) => e.number)),
    [compare],
  );

  return (
    <div className="flex flex-col gap-14">
      <div className="flex flex-col gap-4">
        {/* Hàng điều khiển: tìm kiếm + bộ lọc */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              value={query}
              onChange={(ev) => setQuery(ev.target.value)}
              placeholder={t("searchPlaceholder")}
              className="h-11 pl-9 lg:h-10"
              type="search"
              aria-label={t("searchPlaceholder")}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              className={selectClass}
              value={state}
              onChange={(ev) => setState(ev.target.value)}
              aria-label={t("filterState")}
            >
              <option value="">{t("allStates")}</option>
              <option value="solid">{t("states.solid")}</option>
              <option value="liquid">{t("states.liquid")}</option>
              <option value="gas">{t("states.gas")}</option>
            </select>
            <select
              className={selectClass}
              value={period}
              onChange={(ev) => setPeriod(ev.target.value)}
              aria-label={t("filterPeriod")}
            >
              <option value="">{t("allPeriods")}</option>
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <option key={n} value={n}>
                  {t("periodN", { n })}
                </option>
              ))}
            </select>
            <select
              className={selectClass}
              value={group}
              onChange={(ev) => setGroup(ev.target.value)}
              aria-label={t("filterGroup")}
            >
              <option value="">{t("allGroups")}</option>
              {Array.from({ length: 18 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {t("groupN", { n })}
                </option>
              ))}
            </select>
            {filtering && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={clearFilters}
                className="gap-1.5"
              >
                <X className="size-3.5" />
                {t("clearFilters")}
              </Button>
            )}
          </div>
        </div>

        {/* Chú thích màu = bộ lọc theo nhóm. Chỉ hiện từ `sm` trở lên: dưới
            `sm`, danh sách theo danh mục đã có chip nhảy nhóm kèm số lượng
            (PeriodicGrid) đóng vai trò chú thích màu, hiện cả hai là trùng. */}
        <div className="hidden flex-wrap items-center gap-1.5 sm:flex" role="group" aria-label={t("filterCategory")}>
          {CATEGORY_ORDER.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={active}
                onClick={() => setCategory(active ? "" : cat)}
                className={cn(
                  "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-2.5 py-2 text-xs font-medium transition-all duration-200 lg:min-h-9",
                  "hover:scale-[1.04] focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:outline-none",
                  active && "ring-2 ring-white/80",
                )}
                style={{
                  borderColor: `${CATEGORY_COLORS[cat]}80`,
                  background: active
                    ? `${CATEGORY_COLORS[cat]}33`
                    : `${CATEGORY_COLORS[cat]}14`,
                }}
              >
                <span
                  className="size-2 rounded-full"
                  style={{ background: CATEGORY_COLORS[cat] }}
                  aria-hidden
                />
                {t(`categories.${cat}`)}
              </button>
            );
          })}
          <span className="ml-auto text-xs text-muted-foreground" role="status">
            {matches ? t("matchCount", { count: matches.size }) : t("allCount")}
          </span>
        </div>

        {/* Đếm kết quả lọc trên điện thoại (TOOL-13): hàng chú thích
            chứa dòng đếm ẩn dưới sm, nên lọc xong không biết còn bao
            nhiêu ô khớp. Dòng riêng chỉ hiện <sm, cùng khoá dịch. */}
        <p className="text-xs text-muted-foreground sm:hidden" role="status">
          {matches ? t("matchCount", { count: matches.size }) : t("allCount")}
        </p>

        <PeriodicGrid
          matches={matches}
          selectedNumber={selected?.number ?? null}
          compareNumbers={compareNumbers}
          onSelect={setSelected}
        />
        <p className="text-xs text-muted-foreground">{t("sourceNote")}</p>
      </div>

      <FlameLab />
      <StoriesSection onSelect={setSelected} />

      {/* Khay so sánh nổi */}
      {compare.length > 0 && (
        <div className={FLOATING_TRAY}>
          <Scale className="size-4 flex-none text-muted-foreground" aria-hidden />
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
            {compare.map((e) => (
              <span
                key={e.number}
                className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold"
                style={{
                  borderColor: `${CATEGORY_COLORS[e.category]}80`,
                  background: `${CATEGORY_COLORS[e.category]}1f`,
                }}
              >
                {e.symbol}
                <span className="hidden font-normal text-muted-foreground sm:inline">
                  {elementName(e, locale)}
                </span>
                {/* Vùng bấm 40px (p-3 + icon 16) nhưng -m-2 kéo hộp luồng
                    về gần cỡ cũ: khay nổi không phình theo vùng chạm
                    (quét mobile 2026-12-08, H3 còn lại — nút xoá ~16px). */}
                <button
                  type="button"
                  onClick={() => toggleCompare(e)}
                  aria-label={t("compare.remove", { symbol: e.symbol })}
                  className="-m-2 rounded-full p-3 hover:bg-white/15"
                >
                  <X className="size-4" />
                </button>
              </span>
            ))}
            {compare.length >= 3 && (
              <span className="text-meta text-muted-foreground">{t("compare.max")}</span>
            )}
          </div>
          <Button
            type="button"
            size="sm"
            disabled={compare.length < 2}
            onClick={() => setCompareOpen(true)}
          >
            {t("compare.view")}
          </Button>
        </div>
      )}

      <CompareDialog
        elements={compare}
        open={compareOpen}
        onOpenChange={setCompareOpen}
        onRemove={toggleCompare}
      />

      {/* Panel chi tiết — hộp thoại căn giữa (trước đây là ngăn kéo dính phải;
          chủ sở hữu phản ánh thông tin "bị lệch sang bên phải" nên đổi vị trí,
          nội dung giữ nguyên) */}
      <Dialog
        open={selected != null}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[680px]">
          <DialogHeader className="sr-only">
            <DialogTitle>{selected ? elementName(selected, locale) : ""}</DialogTitle>
            <DialogDescription>{selected?.symbol}</DialogDescription>
          </DialogHeader>
          {selected && (
            <ElementDetail
              element={selected}
              inCompare={compareNumbers.has(selected.number)}
              onToggleCompare={toggleCompare}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
