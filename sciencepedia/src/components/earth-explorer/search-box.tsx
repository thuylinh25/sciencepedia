"use client";

import { useId, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Search, X } from "lucide-react";

import type { CountryShape } from "@/lib/earth-explorer/datasets";
import { JOURNEYS, type JourneyId } from "@/lib/earth-explorer/journeys";
import { CATEGORY_NAMES, foldText, PLACES, type Place } from "@/lib/earth-explorer/places";
import { cn } from "@/lib/utils";
import { useEarthFormat } from "./format";

export type SearchHit =
  | { kind: "place"; place: Place }
  | { kind: "country"; country: CountryShape }
  | { kind: "journey"; id: JourneyId };

const LIMIT = 8;

/** Tìm địa điểm biên tập, hành trình và quốc gia; không dấu cũng ra. */
export function SearchBox({
  countries,
  onWake,
  onPick,
  className,
}: {
  countries: CountryShape[] | null;
  /** Người xem chạm vào ô tìm: lúc này mới tải danh sách quốc gia. */
  onWake: () => void;
  onPick: (hit: SearchHit) => void;
  className?: string;
}) {
  const t = useTranslations("earthExplorer.search");
  const { locale } = useEarthFormat();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);

  const hits = useMemo(() => {
    const needle = foldText(query);
    if (!needle) return [];
    const score = (names: string[]) => {
      const folded = names.map(foldText);
      if (folded.some((n) => n.startsWith(needle))) return 0;
      if (folded.some((n) => n.split(/[\s–-]+/).some((word) => word.startsWith(needle)))) return 1;
      return folded.some((n) => n.includes(needle)) ? 2 : -1;
    };
    const found: { hit: SearchHit; key: string; name: string; kind: string; rank: number }[] = [];
    for (const place of PLACES) {
      const rank = score([place.name.vi, place.name.en]);
      if (rank >= 0) {
        found.push({
          hit: { kind: "place", place },
          key: place.id,
          name: place.name[locale],
          kind: CATEGORY_NAMES[place.category][locale],
          rank,
        });
      }
    }
    for (const journey of JOURNEYS) {
      const rank = score([journey.name.vi, journey.name.en]);
      if (rank >= 0) {
        found.push({
          hit: { kind: "journey", id: journey.id },
          key: `journey-${journey.id}`,
          name: journey.name[locale],
          kind: t("journey"),
          rank,
        });
      }
    }
    for (const country of countries ?? []) {
      const rank = score([country.vi, country.en]);
      if (rank >= 0) {
        found.push({ hit: { kind: "country", country }, key: country.id, name: country[locale], kind: t("country"), rank });
      }
    }
    return found.sort((a, b) => a.rank - b.rank).slice(0, LIMIT);
  }, [query, countries, locale, t]);

  const pick = (index: number) => {
    const chosen = hits[index];
    if (!chosen) return;
    onPick(chosen.hit);
    setQuery("");
    setOpen(false);
    input.current?.blur();
  };
  const showList = open && query.trim().length > 0;

  return (
    <div className={cn("relative", className)}>
      <input
        ref={input}
        type="text"
        inputMode="search"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && hits[active] ? `${listId}-${active}` : undefined}
        aria-label={t("label")}
        placeholder={t("placeholder")}
        value={query}
        onFocus={() => {
          onWake();
          setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            const step = event.key === "ArrowDown" ? 1 : -1;
            setActive((i) => (hits.length ? (i + step + hits.length) % hits.length : 0));
          } else if (event.key === "Enter") {
            event.preventDefault();
            pick(active);
          } else if (event.key === "Escape") {
            setOpen(false);
            setQuery("");
          }
        }}
        className="h-11 w-full rounded-full border border-white/15 bg-stage-panel/80 pr-11 pl-10 text-base text-white backdrop-blur-glass-xl placeholder:text-white/70 focus-visible:outline-2 focus-visible:outline-white/70 lg:h-10 lg:text-sm"
      />
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-white/70" aria-hidden />
      {query && (
        <button
          type="button"
          aria-label={t("clear")}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setQuery("")}
          className="absolute top-0 right-0 grid size-11 place-items-center rounded-full text-white/70 hover:text-white lg:size-10"
        >
          <X className="size-4" aria-hidden />
        </button>
      )}
      {showList && (
        <ul
          id={listId}
          role="listbox"
          aria-label={t("label")}
          className="absolute inset-x-0 top-full z-stage-sheet mt-2 max-h-80 overflow-y-auto rounded-2xl border border-white/15 bg-stage-popover p-1.5 shadow-overlay"
        >
          {hits.length === 0 && <li className="px-3 py-3 text-xs text-white/75">{t("empty")}</li>}
          {hits.map((item, index) => (
            <li
              key={item.key}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              // Giữ focus ở ô nhập để onBlur không đóng danh sách trước cú bấm.
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActive(index)}
              onClick={() => pick(index)}
              className={cn(
                "flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl px-3 text-sm lg:min-h-9",
                index === active && "bg-white/10",
              )}
            >
              <span className="truncate">{item.name}</span>
              <span className="shrink-0 text-meta text-white/70">{item.kind}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
