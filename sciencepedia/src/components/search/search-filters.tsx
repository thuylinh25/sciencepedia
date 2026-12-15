"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { X } from "lucide-react";

import { useRouter } from "@/i18n/navigation";
import { ARTICLE_TYPES, READING_BUCKETS } from "@/lib/article-type";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type CategoryOption = { slug: string; name: string; count: number };

export function SearchFilters({
  categories,
  className,
}: {
  categories: CategoryOption[];
  className?: string;
}) {
  const t = useTranslations("search");
  const router = useRouter();
  const searchParams = useSearchParams();

  const currentCategory = searchParams.get("category") ?? "all";
  const currentSort = searchParams.get("sort") ?? "relevance";
  const currentType = searchParams.get("type") ?? "all";
  const currentReading = searchParams.get("reading") ?? "all";
  const hasFilters =
    currentCategory !== "all" ||
    currentSort !== "relevance" ||
    currentType !== "all" ||
    currentReading !== "all";

  function update(key: string, value: string) {
    const query = new URLSearchParams(searchParams.toString());
    if (value === "all" || value === "relevance") query.delete(key);
    else query.set(key, value);
    query.delete("page");
    router.push(`/search?${query.toString()}`);
  }

  function clear() {
    const query = new URLSearchParams();
    const q = searchParams.get("q");
    if (q) query.set("q", q);
    router.push(`/search?${query.toString()}`);
  }

  return (
    <div className={cn("flex flex-wrap items-end gap-3", className)}>
      <div className="flex flex-col gap-1">
        <span className="text-xs font-medium text-muted-foreground">{t("categoryLabel")}</span>
      <Select
        value={currentCategory}
        onValueChange={(value) => update("category", value)}
      >
        <SelectTrigger size="sm" className="w-56" aria-label={t("categoryLabel")}>
          <SelectValue placeholder={t("allCategories")} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{t("allCategories")}</SelectItem>
          {categories.map((category) => (
            <SelectItem key={category.slug} value={category.slug}>
              {category.name} ({category.count})
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      </div>

      <div className="flex flex-col gap-1">
        <span className="text-xs font-medium text-muted-foreground">{t("sortBy")}</span>
      <Select
        value={currentSort}
        onValueChange={(value) => update("sort", value)}
      >
        <SelectTrigger size="sm" className="w-48" aria-label={t("sortBy")}>
          <SelectValue placeholder={t("sortBy")} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="relevance">{t("sortRelevance")}</SelectItem>
          <SelectItem value="newest">{t("sortNewest")}</SelectItem>
          <SelectItem value="popular">{t("sortPopular")}</SelectItem>
        </SelectContent>
      </Select>
      </div>

      <div className="flex flex-col gap-1">
        <span className="text-xs font-medium text-muted-foreground">{t("articleType")}</span>
      <Select
        value={currentType}
        onValueChange={(value) => update("type", value)}
      >
        <SelectTrigger size="sm" className="w-48" aria-label={t("articleType")}>
          <SelectValue placeholder={t("allTypes")} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{t("allTypes")}</SelectItem>
          {ARTICLE_TYPES.map((value) => (
            <SelectItem key={value} value={value}>
              {t(
                value === "concept"
                  ? "typeConcept"
                  : value === "profile"
                    ? "typeProfile"
                    : value === "phenomenon"
                      ? "typePhenomenon"
                      : value === "method"
                        ? "typeMethod"
                        : "typeNews",
              )}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      </div>

      <div className="flex flex-col gap-1">
        <span className="text-xs font-medium text-muted-foreground">{t("readingLength")}</span>
      <Select
        value={currentReading}
        onValueChange={(value) => update("reading", value)}
      >
        <SelectTrigger
          size="sm"
          className="w-48"
          aria-label={t("readingLength")}
        >
          <SelectValue placeholder={t("allReading")} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{t("allReading")}</SelectItem>
          {READING_BUCKETS.map((value) => (
            <SelectItem key={value} value={value}>
              {t(
                value === "short"
                  ? "readingShort"
                  : value === "medium"
                    ? "readingMedium"
                    : "readingLong",
              )}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      </div>

      {hasFilters && (
        <Button variant="ghost" size="sm" onClick={clear}>
          <X className="size-4" />
          {t("clearFilters")}
        </Button>
      )}
    </div>
  );
}
