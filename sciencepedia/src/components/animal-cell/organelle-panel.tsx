"use client";

import { useLocale, useTranslations } from "next-intl";
import { BookOpen, Lightbulb, Ruler, X } from "lucide-react";

import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import {
  ORGANELLES,
  type Organelle,
  type OrganelleArticle,
} from "@/lib/cell/organelles";
import { PANEL } from "@/components/human-atlas/panel";
import { Chip } from "@/components/ui/chip";
import { cn } from "@/lib/utils";

function text(field: { vi: string; en: string }, locale: string) {
  return locale === "en" ? field.en : field.vi;
}

/**
 * Panel phải (desktop) / sheet dưới (mobile): danh sách bào quan + thẻ chi
 * tiết của bào quan đang chọn. Bài viết liên quan chỉ hiện khi trang đã lọc
 * được bài ĐÃ XUẤT BẢN — không có bài thì CTA biến mất, theo cùng quy tắc
 * của Human Atlas.
 */
export function OrganellePanel({
  selected,
  articles,
  onSelect,
}: {
  selected: string | null;
  articles: Record<string, OrganelleArticle[]>;
  onSelect: (id: string | null) => void;
}) {
  const t = useTranslations("cell");
  const locale = useLocale() as Locale;
  const current: Organelle | null =
    ORGANELLES.find((o) => o.id === selected) ?? null;
  const currentArticles = current ? (articles[current.id] ?? []) : [];

  return (
    <div className={cn(PANEL, "flex max-h-full flex-col overflow-hidden")}>
      <div className="border-b px-4 py-3">
        <h2 className="text-sm font-semibold tracking-wide">
          {t("panelTitle")}
        </h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {t("selectHint")}
        </p>
      </div>

      {/* Dưới lg hàng chip cuộn ngang mà không có dấu hiệu nào: mép phải
          mờ dần (cùng mẫu với hàng mốc giờ của night-sky) để lộ là còn
          chip phía sau — quét mobile 2026-12-08, L11. Chip nay là
          component dùng chung `ui/chip` (Medium #4): sàn chạm 44px
          dưới lg thay min-h-10 chép tay trước đây. */}
      <div className="flex gap-2 overflow-x-auto px-4 py-3 max-lg:[mask-image:linear-gradient(to_right,black_calc(100%-28px),transparent)] lg:flex-wrap lg:overflow-visible">
        {ORGANELLES.map((o) => (
          <Chip
            key={o.id}
            selected={o.id === selected}
            onClick={() => onSelect(o.id === selected ? null : o.id)}
          >
            <span
              className="size-2.5 rounded-full"
              style={{ backgroundColor: o.color }}
            />
            {text(o.name, locale)}
          </Chip>
        ))}
      </div>

      {current ? (
        <div
          key={current.id}
          className="min-h-0 flex-1 overflow-y-auto border-t px-4 py-4 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 motion-safe:duration-300"
        >
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-display flex items-center gap-2 text-xl font-bold">
              <span
                aria-hidden
                className="size-3 shrink-0 rounded-full"
                style={{ backgroundColor: current.color }}
              />
              {text(current.name, locale)}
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

          <p className="mt-2 text-sm leading-relaxed">
            {text(current.function, locale)}
          </p>

          <div className="mt-4 space-y-3 text-sm">
            <p className="flex gap-2.5">
              <Ruler className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <span>
                <span className="font-medium">{t("sizeLabel")}: </span>
                {text(current.size, locale)}
              </span>
            </p>
            <p className="flex gap-2.5">
              <Lightbulb className="mt-0.5 size-4 shrink-0 text-amber-400" />
              <span>
                <span className="font-medium">{t("factLabel")}: </span>
                {text(current.fact, locale)}
              </span>
            </p>
          </div>

          {currentArticles.map((article) => (
            <Link
              key={article.slug}
              href={`/articles/${article.slug}`}
              className="mt-4 flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-semibold text-amber-950 transition-colors hover:bg-amber-300"
            >
              <BookOpen className="size-4 shrink-0" />
              {t("readArticle")}: {article.title}
            </Link>
          ))}

          <p className="mt-4 text-meta leading-relaxed text-muted-foreground">
            {t("sourceLabel")}: {current.source}
          </p>
        </div>
      ) : (
        <div className="hidden border-t px-4 py-4 text-sm text-muted-foreground lg:block">
          {t("emptyDetail")}
        </div>
      )}
    </div>
  );
}
