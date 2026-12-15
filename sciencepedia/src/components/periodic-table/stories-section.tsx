"use client";

import { useLocale, useTranslations } from "next-intl";
import { BookOpen, Lightbulb } from "lucide-react";

import {
  CATEGORY_COLORS,
  ELEMENT_BY_SYMBOL,
  elementName,
  type ChemElement,
} from "@/lib/periodic-table/elements";
import { DISCOVERY_STORIES } from "@/lib/periodic-table/stories";

/** Thẻ câu chuyện khám phá — bấm vào thẻ để mở panel của nguyên tố đó. */
export function StoriesSection({
  onSelect,
}: {
  onSelect: (e: ChemElement) => void;
}) {
  const t = useTranslations("periodicTable.stories");
  const locale = useLocale();

  return (
    <section aria-labelledby="stories-title" className="flex flex-col gap-5">
      <div>
        <h2
          id="stories-title"
          className="flex items-center gap-2.5 font-display text-2xl font-bold tracking-tight sm:text-3xl"
        >
          <BookOpen className="size-7 text-sky-400" aria-hidden />
          {t("title")}
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
          {t("subtitle")}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {DISCOVERY_STORIES.map((story) => {
          const el = ELEMENT_BY_SYMBOL.get(story.symbol)!;
          const color = CATEGORY_COLORS[el.category];
          return (
            <button
              key={story.symbol}
              type="button"
              onClick={() => onSelect(el)}
              className="group flex flex-col gap-3 rounded-3xl border bg-card/70 p-5 text-left shadow-raised transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_44px_-18px_var(--tile)] focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:outline-none"
              style={{ "--tile": color } as React.CSSProperties}
            >
              <div className="flex items-center justify-between">
                <span
                  className="grid size-12 place-items-center rounded-xl border font-display text-lg font-bold"
                  style={{
                    borderColor: `${color}90`,
                    background: `linear-gradient(150deg, ${color}30, transparent 70%)`,
                  }}
                >
                  {el.symbol}
                </span>
                <span className="rounded-full border px-2.5 py-1 text-meta font-semibold text-muted-foreground">
                  {story.year}
                </span>
              </div>
              <h3 className="font-display text-lg leading-snug font-bold">
                {locale === "en" ? story.titleEn : story.titleVi}
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {locale === "en" ? story.bodyEn : story.bodyVi}
              </p>
              <p className="mt-auto flex items-start gap-2 border-t pt-3 text-panel leading-relaxed">
                <Lightbulb className="mt-0.5 size-4 flex-none text-amber-400" aria-hidden />
                <span>
                  <span className="font-medium text-amber-500 dark:text-amber-300">
                    {t("funFact")}:{" "}
                  </span>
                  {locale === "en" ? story.factEn : story.factVi}
                </span>
              </p>
              <span className="sr-only">{elementName(el, locale)}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
