"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowRight, Clock, FileText, Loader2, Search } from "lucide-react";

import { useRouter } from "@/i18n/navigation";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useDebounce } from "@/hooks/use-debounce";
import type { SearchHit } from "@/types/search";
import { cn } from "@/lib/utils";
import { SITE_TOOLS } from "@/lib/site-tools";
import {
  matchDestinations,
  microModelDestinations,
  type DestinationCandidate,
} from "@/lib/search-destinations";

/**
 * Hộp tìm nhanh ⌘K / Ctrl+K — khôi phục ở kiểm toán kiến trúc
 * 2026-12-14 (P1-8) sau thời gian chết: component còn nguyên nhưng
 * không nơi nào gắn, trong khi comment/API vẫn khẳng định nó sống.
 *
 * Nay nó là lối tắt bàn phím thuần (xem `search-command-mount.tsx`):
 * ô tìm kiếm header vẫn là form thật đi thẳng `/search`, hộp này chỉ
 * hiện khi bấm tổ hợp phím. Kết quả gồm đích tĩnh (công cụ + mô hình
 * vi mô, khớp ngay trên máy qua `search-destinations` như trang
 * /search), thuật ngữ từ `/api/search` (IA-09 — trước đây palette thiếu
 * hẳn lớp này so với trang /search), rồi bài viết; Enter khi không chọn
 * kết quả nào thì đi trang /search đầy đủ.
 *
 * Ngữ nghĩa theo pattern combobox của ARIA APG (A11Y-03, audit UX
 * 2026-12-15): input là `role=combobox` với `aria-expanded/controls/
 * activedescendant`, kết quả là `listbox`/`option` không có điểm dừng
 * Tab riêng — focus ở yên trong input, mũi tên đổi mục active và trình
 * đọc màn hình nghe mục đó qua activedescendant. Trạng thái đang tải /
 * số kết quả / không có kết quả đi qua vùng `role=status`.
 */

type PaletteItem =
  | { kind: "destination"; href: string; title: string; badge: string }
  | { kind: "article"; hit: SearchHit };

export function SearchCommand({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("search");
  const tNav = useTranslations("nav");
  const locale = useLocale();
  const router = useRouter();

  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [glossary, setGlossary] = useState<
    { slug: string; titleVi: string; titleEn: string | null }[]
  >([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listboxId = useId();
  const optionId = (index: number) => `${listboxId}-option-${index}`;

  const debounced = useDebounce(query, 220);

  // Đích tĩnh khớp ngay trên máy, không chờ mạng: công cụ lấy nhãn
  // ngôn ngữ đang xem từ namespace `nav` (cùng nhãn menu), mô hình
  // suy từ registry như trang /search.
  const destinations = useMemo<PaletteItem[]>(() => {
    const term = query.trim();
    if (term.length < 2) return [];
    const toolCandidates: DestinationCandidate[] = SITE_TOOLS.map((tool) => ({
      href: tool.href,
      titleVi: tNav(tool.navKey),
    }));
    const toolMatches = matchDestinations(term, toolCandidates, 4);
    const modelMatches = matchDestinations(
      term,
      microModelDestinations(),
      Math.max(0, 6 - toolMatches.length),
    );
    return [
      ...toolMatches.map((match) => ({
        kind: "destination" as const,
        href: match.href,
        title: match.titleVi,
        badge: t("destinationTool"),
      })),
      ...modelMatches.map((match) => ({
        kind: "destination" as const,
        href: match.href,
        title:
          locale === "en" ? (match.titleEn ?? match.titleVi) : match.titleVi,
        badge: t("destinationModel"),
      })),
    ];
  }, [query, t, tNav, locale]);

  const items = useMemo<PaletteItem[]>(
    () => [
      ...destinations,
      ...glossary.map((term) => ({
        kind: "destination" as const,
        href: `/glossary/${term.slug}`,
        title:
          locale === "en" ? (term.titleEn ?? term.titleVi) : term.titleVi,
        badge: t("destinationGlossary"),
      })),
      ...hits.map((hit) => ({ kind: "article" as const, hit })),
    ],
    [destinations, glossary, hits, locale, t],
  );

  useEffect(() => {
    if (!open) {
      setQuery("");
      setHits([]);
      setGlossary([]);
      setActive(0);
    }
  }, [open]);

  useEffect(() => {
    setActive(0);
  }, [items.length, query]);

  // Mục active luôn nằm trong vùng nhìn khi đi bằng phím mũi tên.
  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-active="true"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active, items.length]);

  useEffect(() => {
    const term = debounced.trim();
    if (term.length < 2) {
      setHits([]);
      setGlossary([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);

    fetch(`/api/search?q=${encodeURIComponent(term)}&limit=6&locale=${locale}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(res.statusText)))
      .then(
        (data: {
          hits: SearchHit[];
          glossary?: { slug: string; titleVi: string; titleEn: string | null }[];
        }) => {
          setHits(data.hits ?? []);
          setGlossary(data.glossary ?? []);
        },
      )
      .catch((error) => {
        if ((error as Error)?.name !== "AbortError") {
          setHits([]);
          setGlossary([]);
        }
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [debounced, locale]);

  function go(item: PaletteItem) {
    onOpenChange(false);
    router.push(
      item.kind === "destination" ? item.href : `/articles/${item.hit.slug}`,
    );
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((i) => Math.min(i + 1, items.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (event.key === "Escape") {
      event.preventDefault();
      onOpenChange(false);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const current = items[Math.min(active, items.length - 1)];
      if (current) go(current);
      else if (query.trim()) {
        onOpenChange(false);
        router.push(`/search?q=${encodeURIComponent(query.trim())}`);
      }
    }
  }

  const showEmpty =
    query.trim().length >= 2 && items.length === 0 && !loading;
  const expanded = items.length > 0;
  // Danh sách co lại (kết quả mới ít hơn) trước khi effect kịp đặt lại
  // active: kẹp chỉ số để activedescendant không trỏ vào hư không.
  const activeIndex = expanded ? Math.min(active, items.length - 1) : -1;
  const statusText = loading
    ? t("loading")
    : showEmpty
      ? t("noResults")
      : expanded
        ? t("resultCount", { count: items.length })
        : "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="top-[12%] max-w-2xl translate-y-0 gap-0 overflow-hidden p-0"
      >
        <DialogTitle className="sr-only">{t("quickSearch")}</DialogTitle>

        <div className="flex items-center gap-3 border-b px-5">
          <Search
            className="size-5 shrink-0 text-muted-foreground"
            aria-hidden
          />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={t("placeholder")}
            autoFocus
            role="combobox"
            aria-label={t("quickSearch")}
            aria-expanded={expanded}
            aria-controls={expanded ? listboxId : undefined}
            aria-activedescendant={expanded ? optionId(activeIndex) : undefined}
            aria-autocomplete="list"
            className="h-14 w-full bg-transparent text-base outline-none placeholder:text-muted-foreground"
          />
          {loading && (
            <Loader2
              className="size-4 shrink-0 animate-spin text-muted-foreground"
              aria-hidden
            />
          )}
          <span role="status" className="sr-only">
            {statusText}
          </span>
        </div>

        <div className="max-h-[min(60vh,26rem)] overflow-y-auto p-2">
          {query.trim().length < 2 ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
              {t("startTyping")}
            </p>
          ) : showEmpty ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-medium">{t("noResults")}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("noResultsHint")}
              </p>
            </div>
          ) : (
            <ul
              ref={listRef}
              id={listboxId}
              role="listbox"
              aria-label={t("quickSearch")}
              className="search-highlight space-y-1"
            >
              {items.map((item, index) =>
                item.kind === "destination" ? (
                  <li
                    key={`dest-${item.href}`}
                    id={optionId(index)}
                    role="option"
                    aria-selected={index === activeIndex}
                    data-active={index === activeIndex}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => go(item)}
                    className={cn(
                      "flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors",
                      index === activeIndex ? "bg-muted" : "hover:bg-muted/60",
                    )}
                  >
                    <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">
                      {item.title}
                    </span>
                    <Badge variant="soft" className="shrink-0">
                      {item.badge}
                    </Badge>
                  </li>
                ) : (
                  <li
                    key={item.hit.id}
                    id={optionId(index)}
                    role="option"
                    aria-selected={index === activeIndex}
                    data-active={index === activeIndex}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => go(item)}
                    className={cn(
                      "flex min-h-11 w-full cursor-pointer items-start gap-3 rounded-xl px-3 py-3 text-left transition-colors",
                      index === activeIndex ? "bg-muted" : "hover:bg-muted/60",
                    )}
                  >
                    <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium">
                          {locale === "en"
                            ? (item.hit.titleEn ?? item.hit.title)
                            : item.hit.title}
                        </span>
                        <Badge variant="soft" className="shrink-0">
                          {locale === "en"
                            ? item.hit.categoryNameEn
                            : item.hit.categoryName}
                        </Badge>
                        {item.hit.otherLanguageOnly && (
                          <Badge
                            variant="outline"
                            className="shrink-0"
                            title={t(
                              item.hit.matchedLocales.includes("en")
                                ? "onlyInEn"
                                : "onlyInVi",
                            )}
                          >
                            {item.hit.matchedLocales.includes("en")
                              ? "EN"
                              : "VI"}
                          </Badge>
                        )}
                      </span>
                      <span className="mt-0.5 line-clamp-1 block text-xs text-muted-foreground">
                        {locale === "en"
                          ? (item.hit.summaryEn ?? item.hit.summary)
                          : item.hit.summary}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="size-3" />
                      {item.hit.readingTime}
                    </span>
                  </li>
                ),
              )}
            </ul>
          )}
        </div>

        {query.trim().length >= 2 && (
          <button
            type="button"
            onClick={() => {
              onOpenChange(false);
              router.push(`/search?q=${encodeURIComponent(query.trim())}`);
            }}
            className="flex min-h-11 items-center justify-between border-t px-5 py-3 text-sm text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
          >
            <span>{t("resultsFor", { query: query.trim() })}</span>
            <ArrowRight className="size-4" />
          </button>
        )}
      </DialogContent>
    </Dialog>
  );
}
