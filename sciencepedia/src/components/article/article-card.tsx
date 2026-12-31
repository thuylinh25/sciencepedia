import { Clock, Eye } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import type { ArticleCard as ArticleCardData } from "@/server/queries";
import { isFallback, pick, pickName } from "@/lib/i18n-content";
import { cn, formatNumber, plainSummary } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { CoverImage } from "@/components/article/cover-image";

type Props = {
  article: ArticleCardData;
  locale: Locale;
  /** `hero` dùng cho bài đầu tiên trong khối nổi bật. */
  variant?: "default" | "hero" | "compact";
  priority?: boolean;
  className?: string;
  /** Cấp tiêu đề thẻ. 3 khi thẻ nằm dưới một h2 (trang chủ); 2 khi nằm ngay
   *  dưới h1 của trang danh sách — nhảy h1 → h3 làm lệch dàn ý cho trình đọc màn hình. */
  headingLevel?: 2 | 3;
  /** `false` trên trang bài viết: số lượt đọc in vào HTML ISR của trang bài
   *  làm mỗi lần tái dựng ra byte khác — xem `ViewCounter`. */
  showViews?: boolean;
};

export async function ArticleCard({
  article,
  locale,
  variant = "default",
  priority = false,
  className,
  headingLevel = 3,
  showViews = true,
}: Props) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const t = await getTranslations("article");

  const title = pick(locale, article.title, article.titleEn);
  // Tóm tắt in dạng chữ thuần — gỡ Markdown nội dòng kẻo `**`/`[` lọt ra thẻ.
  const summary = plainSummary(pick(locale, article.summary, article.summaryEn));
  const category = pickName(locale, article.category);

  const viOnly = isFallback(locale, article.titleEn);
  if (variant === "compact") {
    return (
      <div
        className={cn(
          "group relative flex items-start gap-4 rounded-xl p-2 transition-colors hover:bg-muted/60",
          className,
        )}
      >
        <div
          className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-muted"
          style={
            article.coverImage
              ? undefined
              : {
                  background: `linear-gradient(135deg, ${article.category.color}33, ${article.category.color}0d)`,
                }
          }
        >
          {article.coverImage && (
            <CoverImage
              src={article.coverImage}
              sizes="64px"
              fallbackColor={article.category.color}
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-muted-foreground">
            {category}
          </p>
          <Heading className="mt-0.5 line-clamp-2 text-sm leading-snug font-semibold group-hover:text-primary-strong">
            <Link
              href={`/articles/${article.slug}`}
              prefetch={false}
              className="after:absolute after:inset-0"
            >
              {title}
            </Link>
          </Heading>
          {viOnly && (
            <Badge variant="outline" className="mt-1">
              {t("viOnlyBadge")}
            </Badge>
          )}
          <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="size-3" />
            {t("readingTime", { minutes: article.readingTime })}
          </p>
        </div>
      </div>
    );
  }

  const isHero = variant === "hero";

  return (
    <Card
      variant="media"
      className={cn(isHero && "md:flex-row", className)}
    >
      {/* Ảnh cover LẤP ĐẦY khung (`object-cover`), nền gần đen phía sau.

          Đây là lượt đảo lại một quyết định trước đó, nên ghi rõ cả hai vế.

          Bản trước dùng `object-contain` để không xén mất chỏm của các thiên
          thể hình cầu — ảnh Mặt Trời trong khung 16/10 bị `cover` cắt cụt trên
          dưới. Đúng về nội dung, nhưng cái giá là hai vành letterbox ở mọi thẻ
          có ảnh không đúng tỉ lệ, và trong một lưới bốn thẻ thì các vành ấy
          rộng hẹp khác nhau tuỳ ảnh: lưới đọc ra như bố cục vỡ chứ không như
          một lựa chọn. Chủ sản phẩm đã xem cả hai bản và chọn lấp đầy.

          Nền `#04060e` giữ lại: nó vẫn là nền đúng cho quãng ảnh đang tải, và
          cho ảnh PNG có nền trong suốt.

          Nếu sau này một bài cụ thể cần thấy trọn hình cầu, chỗ sửa là ảnh
          cover của chính bài đó — cắt sẵn về 16/10 — chứ không phải đổi lại
          `object-fit` cho toàn bộ lưới. */}
      <div
        className={cn(
          "relative overflow-hidden bg-stage-void",
          isHero ? "aspect-[16/10] md:aspect-auto md:w-1/2" : "aspect-[16/10]",
        )}
      >
        {article.coverImage ? (
          <CoverImage
            src={article.coverImage}
            priority={priority}
            sizes={
              isHero
                ? "(max-width: 768px) 100vw, 50vw"
                : "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            }
            fallbackColor={article.category.color}
            className="object-cover transition-transform duration-500 group-hover:scale-[1.05]"
          />
        ) : (
          <div
            className="size-full"
            style={{
              background: `linear-gradient(135deg, ${article.category.color}33, ${article.category.color}0d)`,
            }}
          />
        )}

        {/* Dải vàng NatGeo chạy khi hover */}
        <span className="absolute inset-x-0 bottom-0 h-1 origin-left scale-x-0 bg-accent transition-transform duration-500 group-hover:scale-x-100" />

        {/* `category.color` do biên tập viên nhập vào CSDL, không ai bảo đảm
            được cặp (màu nền, chữ trắng) đạt 4.5:1 — vàng nhạt trên trắng là
            hợp lệ với ô chọn màu và không đọc được trên thẻ. Nền tối cố định
            giữ tương phản ở mọi màu; màu lĩnh vực chuyển thành chấm nhận diện. */}
        <Badge className="absolute top-3 left-3 gap-1.5 border-none bg-space-900/75 text-star shadow-raised backdrop-blur-glass-sm">
          <span
            aria-hidden
            className="size-2 shrink-0 rounded-full"
            style={{ backgroundColor: article.category.color }}
          />
          {category}
        </Badge>
      </div>

      <div
        className={cn(
          "flex flex-1 flex-col p-5",
          isHero && "justify-center md:p-8",
        )}
      >
        <Heading
          className={cn(
            "font-display leading-tight font-bold tracking-tight transition-colors group-hover:text-primary-strong",
            // `text-balance` chia đều các dòng, nên tiêu đề 2 dòng bị ngắt
            // giữa cụm từ và chừa một khoảng trống lớn bên phải. Thẻ thường
            // đã `line-clamp-2` nên để dòng chạy hết bề ngang; chỉ thẻ hero
            // (tiêu đề to, không cắt) mới cần cân dòng.
            isHero
              ? "text-2xl text-balance md:text-3xl"
              : "line-clamp-2 text-lg text-pretty",
          )}
        >
          {/* CONT-01: link chính ở tiêu đề, stretched-link phủ thẻ —
              một điểm dừng Tab, tên link = tiêu đề. */}
          <Link
            href={`/articles/${article.slug}`}
            prefetch={false}
            className="after:absolute after:inset-0"
          >
            {title}
          </Link>
        </Heading>
        {viOnly && (
          <Badge variant="outline" className="mt-2 w-fit">
            {t("viOnlyBadge")}
          </Badge>
        )}

        <p
          className={cn(
            "mt-2.5 text-sm leading-relaxed text-muted-foreground",
            // 3 dòng chứ không 2: ở 2 dòng phần lớn tóm tắt bị cắt giữa mệnh
            // đề, người đọc nhận được một câu cụt thay vì một lý do để bấm vào.
            isHero ? "line-clamp-4 md:text-base" : "line-clamp-3",
          )}
        >
          {summary}
        </p>

        <div className="mt-4 flex items-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Clock className="size-3.5" />
            {t("readingTime", { minutes: article.readingTime })}
          </span>
          {showViews && (
            <span className="flex items-center gap-1.5">
              <Eye className="size-3.5" />
              {formatNumber(article.views, locale)}
            </span>
          )}
        </div>
      </div>
    </Card>
  );
}
