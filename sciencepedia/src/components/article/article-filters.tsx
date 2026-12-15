import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import {
  ARTICLE_TYPES,
  READING_BUCKETS,
  type ArticleTypeSlug,
  type ReadingBucket,
} from "@/lib/article-type";
import { cn } from "@/lib/utils";

/**
 * Lọc loại bài + thời gian đọc cho `/articles` (P2-2). Liên kết máy chủ
 * thuần (không JS phía client): mỗi chip là một URL chia sẻ được, và
 * trang vẫn lọc đúng khi tắt JavaScript. Nhãn dùng chung namespace
 * `search` với bộ lọc trang tìm kiếm để hai nơi không lệch chữ.
 */

const TYPE_LABEL_KEY: Record<ArticleTypeSlug, string> = {
  concept: "typeConcept",
  profile: "typeProfile",
  phenomenon: "typePhenomenon",
  method: "typeMethod",
  news: "typeNews",
};

const READING_LABEL_KEY: Record<ReadingBucket, string> = {
  short: "readingShort",
  medium: "readingMedium",
  long: "readingLong",
};

function chipClass(active: boolean) {
  return cn(
    "inline-flex min-h-9 max-lg:min-h-11 items-center rounded-full border px-3.5 text-sm transition-colors",
    active
      ? "border-primary bg-primary font-medium text-primary-foreground"
      : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
  );
}

export async function ArticleFilters({
  type,
  reading,
  sort,
}: {
  type?: ArticleTypeSlug;
  reading?: ReadingBucket;
  sort?: string;
}) {
  const t = await getTranslations("search");

  const href = (next: {
    type?: ArticleTypeSlug;
    reading?: ReadingBucket;
  }) => {
    const query = new URLSearchParams();
    if (sort) query.set("sort", sort);
    if (next.type) query.set("type", next.type);
    if (next.reading) query.set("reading", next.reading);
    const qs = query.toString();
    return qs ? `/articles?${qs}` : "/articles";
  };

  return (
    <div className="mb-8 space-y-3">
      <div
        className="flex flex-wrap items-center gap-2"
        role="group"
        aria-label={t("articleType")}
      >
        <Link
          href={href({ reading })}
          className={chipClass(!type)}
          aria-current={!type ? "true" : undefined}
        >
          {t("allTypes")}
        </Link>
        {ARTICLE_TYPES.map((value) => (
          <Link
            key={value}
            href={href({ type: value, reading })}
            className={chipClass(type === value)}
            aria-current={type === value ? "true" : undefined}
          >
            {t(TYPE_LABEL_KEY[value])}
          </Link>
        ))}
      </div>
      <div
        className="flex flex-wrap items-center gap-2"
        role="group"
        aria-label={t("readingLength")}
      >
        <Link
          href={href({ type })}
          className={chipClass(!reading)}
          aria-current={!reading ? "true" : undefined}
        >
          {t("allReading")}
        </Link>
        {READING_BUCKETS.map((value) => (
          <Link
            key={value}
            href={href({ type, reading: value })}
            className={chipClass(reading === value)}
            aria-current={reading === value ? "true" : undefined}
          >
            {t(READING_LABEL_KEY[value])}
          </Link>
        ))}
      </div>
    </div>
  );
}
