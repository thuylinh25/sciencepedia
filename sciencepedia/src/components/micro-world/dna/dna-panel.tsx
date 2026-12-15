"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Activity, ArrowUpRight, Lightbulb, MapPin, Ruler } from "lucide-react";

import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import type { CellType } from "@/lib/cell/cell-types";
import {
  APPLICATION_ITEMS,
  BASE_COLORS,
  BASE_INFO,
  DNA_SEQUENCE,
  DNA_UI,
  FUNCTION_SECTIONS,
  baseAt,
  pairPartnerLetter,
  type BaseLetter,
  type DnaFocus,
} from "@/lib/cell/dna-experience";
import { PANEL } from "@/components/human-atlas/panel";
import { cn } from "@/lib/utils";

type TabId = "overview" | "structure" | "function" | "applications";
const TABS: TabId[] = ["overview", "structure", "function", "applications"];

/**
 * Panel 4 tab riêng của trang DNA (Tổng quan / Cấu trúc / Chức năng /
 * Ứng dụng). Tab Cấu trúc là nơi điều khiển highlight theo loại base và
 * dải trình tự 12 cặp — bấm vào đâu cũng đi qua cùng một `DnaFocus`.
 */
export function DnaPanel({
  type,
  focus,
  onFocus,
}: {
  type: CellType;
  focus: DnaFocus | null;
  onFocus: (f: DnaFocus | null) => void;
}) {
  const t = useTranslations("cellType");
  const locale = useLocale() as Locale;
  const en = locale === "en";
  const [tab, setTab] = useState<TabId>("overview");
  const txt = (f: { vi: string; en: string }) => (en ? f.en : f.vi);

  const toggle = (f: DnaFocus, key: string) =>
    onFocus(JSON.stringify(focus) === key ? null : f);

  return (
    <div className={cn(PANEL, "flex max-h-full flex-col overflow-hidden")}>
      <div className="border-b px-4 py-3">
        <h2 className="text-sm font-semibold tracking-wide">{txt(type.name)}</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">{txt(DNA_UI.panelHint)}</p>
      </div>

      <div
        role="tablist"
        aria-label="DNA"
        className="flex shrink-0 gap-1 overflow-x-auto border-b px-2 py-2"
      >
        {TABS.map((id) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            type="button"
            onClick={() => setTab(id)}
            className={cn(
              "max-lg:min-h-11 shrink-0 rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors",
              tab === id
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {txt(DNA_UI.tabs[id])}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {tab === "overview" && (
          <>
            <div className="space-y-3 px-4 py-4 text-sm">
              <p className="flex gap-2.5">
                <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <span>
                  <span className="font-medium">{t("whereLabel")}: </span>
                  {txt(type.where)}
                </span>
              </p>
              <p className="flex gap-2.5">
                <Ruler className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <span>
                  <span className="font-medium">{t("sizeLabel")}: </span>
                  {txt(type.size)}
                </span>
              </p>
              <p className="flex gap-2.5">
                <Activity className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <span>
                  <span className="font-medium">{t("roleLabel")}: </span>
                  {txt(type.role)}
                </span>
              </p>
            </div>
            <div className="border-t px-4 py-4">
              <h3 className="text-sm font-semibold tracking-wide">{t("factsLabel")}</h3>
              <div className="mt-3 space-y-4">
                {type.facts.map((fact, i) => (
                  <div key={i} className="flex gap-2.5 text-sm">
                    <Lightbulb className="mt-0.5 size-4 shrink-0 text-amber-400" />
                    <div>
                      <p className="leading-relaxed">{txt(fact.text)}</p>
                      <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                        {t("sourceLabel")}: {fact.source}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === "structure" && (
          <div className="px-4 py-4">
            <button
              type="button"
              onClick={() => toggle({ kind: "backbone" }, '{"kind":"backbone"}')}
              className={cn(
                "flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition-colors",
                focus?.kind === "backbone"
                  ? "border-foreground/50 bg-background/70"
                  : "hover:border-foreground/30",
              )}
            >
              <span className="mt-1 size-3.5 shrink-0 rounded-full bg-[#b6c2d9]" />
              <span>
                <span className="block text-sm font-semibold">
                  {en ? "Sugar–phosphate backbone" : "Khung đường–phosphate"}
                </span>
                <span className="mt-0.5 block text-sm leading-relaxed text-muted-foreground">
                  {en
                    ? "Two twisting rails of alternating deoxyribose and phosphate — the durable frame of the molecule."
                    : "Hai dải xoắn từ đường deoxyribose và nhóm phosphate xen kẽ — bộ khung bền vững của phân tử."}
                </span>
              </span>
            </button>

            <div className="mt-3 space-y-2">
              {(Object.keys(BASE_INFO) as BaseLetter[]).map((letter) => {
                const info = BASE_INFO[letter];
                const active = focus?.kind === "type" && focus.letter === letter;
                return (
                  <button
                    key={letter}
                    type="button"
                    onClick={() =>
                      toggle({ kind: "type", letter }, `{"kind":"type","letter":"${letter}"}`)
                    }
                    className={cn(
                      "flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition-colors",
                      active
                        ? "border-foreground/50 bg-background/70"
                        : "hover:border-foreground/30",
                    )}
                  >
                    <span
                      className="grid size-8 shrink-0 place-items-center rounded-lg text-sm font-bold text-slate-950"
                      style={{ backgroundColor: BASE_COLORS[letter] }}
                    >
                      {letter}
                    </span>
                    <span>
                      <span className="block text-sm font-semibold">
                        {txt(info.name)} · {txt(info.kind)}
                      </span>
                      <span className="mt-0.5 block text-sm leading-relaxed text-muted-foreground">
                        {txt(info.note)}
                      </span>
                      <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-background/60 px-2 py-0.5 text-[11px] font-medium">
                        {letter} ↔ {pairPartnerLetter(letter)} ·{" "}
                        {letter === "A" || letter === "T" ? 2 : 3} {txt(DNA_UI.hbondRule)}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => toggle({ kind: "hbonds" }, '{"kind":"hbonds"}')}
              className={cn(
                "mt-3 flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition-colors",
                focus?.kind === "hbonds"
                  ? "border-foreground/50 bg-background/70"
                  : "hover:border-foreground/30",
              )}
            >
              <span className="mt-1 size-3.5 shrink-0 rounded-full bg-[#fde68a]" />
              <span>
                <span className="block text-sm font-semibold">
                  {en ? "Hydrogen bonds" : "Liên kết hydro"}
                </span>
                <span className="mt-0.5 block text-sm leading-relaxed text-muted-foreground">
                  {en
                    ? "32 in this segment — 2 per A–T pair, 3 per G–C pair — computed from the 1BNA coordinates."
                    : "Đoạn này có 32 liên kết — mỗi cặp A–T góp 2, mỗi cặp G–C góp 3 — tính từ tọa độ 1BNA."}
                </span>
              </span>
            </button>

            <div className="mt-5">
              <h3 className="text-sm font-semibold tracking-wide">
                {txt(DNA_UI.sequenceTitle)}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {txt(DNA_UI.sequenceHint)}
              </p>
              <div className="mt-3 overflow-x-auto pb-1">
                <div className="min-w-[430px]">
                  {[1, 2].map((strand) => (
                    <div key={strand} className="mb-1.5 flex items-center gap-1">
                      <span className="w-6 shrink-0 text-[10px] font-semibold text-muted-foreground">
                        {strand === 1 ? "5'" : "3'"}
                      </span>
                      {Array.from({ length: 12 }, (_, k) => {
                        // Cột k (từ trái) là cặp số k+1 ở cả hai hàng: hàng
                        // trên là base mạch 1 của cặp, hàng dưới là base
                        // mạch 2 bắt cặp với nó (vị trí 13-(k+1) của mạch 2).
                        const pairIndex = k + 1;
                        const letter =
                          strand === 1
                            ? baseAt(1, pairIndex)
                            : baseAt(2, 13 - pairIndex);
                        const active =
                          (focus?.kind === "pair" && focus.index === pairIndex) ||
                          (focus?.kind === "base" &&
                            (focus.strand === 1
                              ? focus.position
                              : 13 - focus.position) === pairIndex);
                        return (
                          <button
                            key={k}
                            type="button"
                            aria-label={`${txt(DNA_UI.pair)} ${pairIndex}: ${letter}`}
                            onClick={() => onFocus({ kind: "pair", index: pairIndex })}
                            className={cn(
                              "max-lg:min-h-11 max-lg:min-w-11 grid size-8 shrink-0 place-items-center rounded-lg border text-sm font-bold transition-all",
                              active
                                ? "scale-110 border-white text-slate-950"
                                : "border-white/10 text-slate-950/90 hover:scale-105",
                            )}
                            style={{ backgroundColor: BASE_COLORS[letter] }}
                          >
                            {letter}
                          </button>
                        );
                      })}
                      <span className="w-6 shrink-0 text-right text-[10px] font-semibold text-muted-foreground">
                        {strand === 1 ? "3'" : "5'"}
                      </span>
                    </div>
                  ))}
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {DNA_SEQUENCE} · {"5'→3'"}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === "function" && (
          <div className="space-y-5 px-4 py-4">
            {FUNCTION_SECTIONS.map((s, i) => (
              <section key={i}>
                <h3 className="text-sm font-semibold tracking-wide">{txt(s.title)}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {txt(s.body)}
                </p>
              </section>
            ))}
          </div>
        )}

        {tab === "applications" && (
          <div className="space-y-5 px-4 py-4">
            {APPLICATION_ITEMS.map((item, i) => (
              <section key={i}>
                <h3 className="text-sm font-semibold tracking-wide">{txt(item.title)}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {txt(item.body)}
                </p>
                {item.glossaryHref && (
                  <Link
                    href={item.glossaryHref}
                    className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-amber-300 hover:underline"
                  >
                    {txt(DNA_UI.glossaryLink)}: {txt(item.title)}
                    <ArrowUpRight className="size-3.5" />
                  </Link>
                )}
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
