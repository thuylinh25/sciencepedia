"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Search } from "lucide-react";

import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import {
  groupGlossaryTerms,
  matchesGlossaryQuery,
  OTHER_GROUP,
  type GlossaryIndexEntry,
} from "@/lib/glossary-index";

/**
 * Thân trang mục lục `/glossary`: ô lọc + dải chữ cái + các nhóm thuật ngữ.
 *
 * Toàn bộ danh sách được server render sẵn (định nghĩa là nội dung, nội
 * dung không chờ JS — cùng luật với tooltip thuật ngữ); ô lọc chỉ ẩn/hiện
 * trên đúng dữ liệu đó, không fetch, không backend. Khi đang lọc, dải chữ
 * cái ẩn đi vì neo chữ cái không còn nghĩa khi danh sách đã bị rút gọn, và
 * con số đếm chuyển thành số kết quả khớp.
 */
export function GlossaryIndex({
  entries,
  locale,
}: {
  entries: GlossaryIndexEntry[];
  locale: Locale;
}) {
  const t = useTranslations("glossary");
  const [query, setQuery] = useState("");
  const filtering = query.trim().length > 0;

  const groups = useMemo(() => {
    const visible = entries.filter((entry) => matchesGlossaryQuery(entry, query));
    return {
      count: visible.length,
      groups: groupGlossaryTerms(visible, locale),
    };
  }, [entries, locale, query]);

  const anchorId = (letter: string) =>
    letter === OTHER_GROUP ? "letter-other" : `letter-${letter.toLowerCase()}`;

  return (
    <div>
      <div className="relative max-w-xl">
        <Search
          className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("searchPlaceholder")}
          aria-label={t("searchLabel")}
          className="w-full rounded-full border bg-background py-3 pr-4 pl-12 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
      </div>

      <p className="mt-4 text-sm text-muted-foreground" role="status">
        {t("termCount", { count: groups.count })}
      </p>

      {!filtering && groups.groups.length > 1 && (
        <nav
          aria-label={t("letterNavLabel")}
          className="mt-6 flex flex-wrap gap-1.5"
        >
          {groups.groups.map((group) => (
            <a
              key={group.letter}
              href={`#${anchorId(group.letter)}`}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border px-2.5 py-1.5 text-sm font-medium outline-none transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              {group.letter}
            </a>
          ))}
        </nav>
      )}

      {filtering && groups.count === 0 ? (
        <p className="mt-10 rounded-2xl border px-5 py-6 text-muted-foreground">
          {t("noResults", { query: query.trim() })}
        </p>
      ) : (
        groups.groups.map((group) => (
          <section
            key={group.letter}
            id={anchorId(group.letter)}
            className="mt-12 scroll-mt-28"
          >
            <h2 className="border-b pb-3 font-display text-3xl font-bold tracking-tight">
              {group.letter}
            </h2>
            <ul className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {group.entries.map((entry) => (
                <li key={entry.slug}>
                  <Link
                    href={`/glossary/${entry.slug}`}
                    className="flex h-full flex-col rounded-2xl border p-5 outline-none transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    <span className="font-display text-lg leading-snug font-semibold">
                      {entry.term}
                    </span>
                    {entry.category && (
                      <span className="mt-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                        {entry.category}
                      </span>
                    )}
                    <span className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                      {entry.shortDef}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
