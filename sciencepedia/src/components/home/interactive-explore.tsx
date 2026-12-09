import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { StaggerGroup, StaggerItem } from "@/components/motion/reveal";
import {
  CARDS,
  WORLD_ORDER,
  type ExploreCard,
  type WorldId,
} from "@/lib/explore-cards";

/**
 * Khối "Trải nghiệm nổi bật" trên trang chủ.
 *
 * ## Lịch sử và vì sao nó GỌN lại (2026-12-09, Medium #5)
 *
 * Khối này từng là lưới bento ĐẦY ĐỦ mọi công cụ, chia ba thế giới —
 * và nó đứng ngay dưới thanh hành trình kích thước (`ScaleRail`), mà
 * 7 trong 8 trạm của thanh đó trỏ tới đúng những công cụ ấy: trang chủ
 * nói cùng một danh mục hai lần, ở cỡ áp phích 288–360px mỗi thẻ, cộng
 * một thẻ "sắp có" không bấm được (kiểm toán UX di động 2026-12-09,
 * §1, §6.3, H-6). Từ lượt này:
 *
 * - Thanh hành trình là CHỈ MỤC DUY NHẤT của trang chủ (nó kể câu
 *   chuyện thang kích thước), trang `/tools` (tab Công cụ) là mục lục
 *   đầy đủ sinh từ registry `SITE_TOOLS`;
 * - khối này chỉ còn các thẻ mang cờ `feature` trong `CARDS` — mỗi thế
 *   giới đúng một thẻ chủ lực — ở dạng thẻ compact (lưới 2 cột trên
 *   điện thoại, 3 cột từ `lg`): icon/emoji + tiêu đề + một mô tả ngắn,
 *   không ảnh áp phích, không chip số liệu;
 * - thẻ khái niệm động đất đã gỡ khỏi `CARDS` hẳn (xem ghi chú ở
 *   `WORLD_ORDER` trong `lib/explore-cards.ts`).
 *
 * Dữ liệu vẫn lấy từ `CARDS` (nguồn mà test registry khoá vào
 * `SITE_TOOLS` và trang `/tools` dùng chung qua `tools-index.ts`) —
 * khối này không giữ danh sách riêng nào.
 *
 * ## Vì sao là Server Component
 *
 * Cả khối là chữ và liên kết. Không một byte JavaScript nào cho phần
 * này; hiệu ứng xuất hiện khi cuộn do `StaggerGroup` lo, và nó vốn đã
 * nằm trong bundle của trang chủ.
 */

/** Thứ tự thế giới khi đọc các thẻ chủ lực: theo hành trình kích thước. */
const WORLD_SEQUENCE: WorldId[] = ["micro", "earth", "cosmos"];

/** Các thẻ chủ lực, mỗi thế giới một thẻ, theo thứ tự hành trình. */
const FEATURED: ExploreCard[] = WORLD_SEQUENCE.flatMap((world) =>
  WORLD_ORDER[world]
    .map((id) => CARDS.find((card) => card.id === id))
    .filter(
      (card): card is ExploreCard => card !== undefined && card.feature === true,
    ),
);

/**
 * Một chỗ duy nhất quyết định dùng `Link` hay `<a>` (đích tĩnh ngoài
 * route của ứng dụng phải đi thẻ `<a>` thường — `Link` của next-intl
 * gắn tiền tố ngôn ngữ vào mọi đường dẫn). Mọi thẻ chủ lực hiện tại
 * đều là route nội bộ, nhưng quy tắc giữ nguyên như lưới cũ để thẻ
 * chủ lực tương lai là tệp tĩnh không lặng lẽ thành link 404.
 */
function CardLink({
  card,
  className,
  children,
}: {
  card: ExploreCard;
  className?: string;
  children: ReactNode;
}) {
  if (!card.href) return <div className={className}>{children}</div>;
  if (card.external) {
    return (
      <a href={card.href} className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link href={card.href} className={className}>
      {children}
    </Link>
  );
}

export async function InteractiveExplore() {
  const t = await getTranslations("explore");

  return (
    /* Tên mục giữ cho trình đọc màn hình qua `aria-label` và cho neo
       `#kham-pha-tuong-tac` cũ; tiêu đề nhìn thấy là "Trải nghiệm nổi
       bật" — khối này không còn là danh mục đầy đủ nữa nên không mượn
       tên "Khám phá tương tác" cho tiêu đề. */
    <section
      id="kham-pha-tuong-tac"
      aria-label={t("title")}
      className="container-page mt-12 scroll-mt-24"
    >
      <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
        {t("featuredTitle")}
      </h2>

      <StaggerGroup className="mt-5 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-3">
        {FEATURED.map((card) => (
          <StaggerItem key={card.id} className="h-full">
            <CardLink
              card={card}
              className="group flex h-full flex-col rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 outline-none transition-colors duration-300 hover:border-white/25 focus-visible:ring-[3px] focus-visible:ring-ring/40 sm:p-4"
            >
              <span
                aria-hidden
                className="inline-flex size-10 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-lg"
              >
                {card.icon ? (
                  <card.icon className="size-5 text-white/90" />
                ) : (
                  card.emoji
                )}
              </span>
              <span className="mt-2.5 font-display text-[15px] leading-snug font-bold text-white sm:text-base">
                {t(`cards.${card.id}.title`)}
              </span>
              <span className="mt-1 line-clamp-3 text-xs leading-relaxed text-white/70">
                {t(`cards.${card.id}.body`)}
              </span>
              <span
                className="mt-auto inline-flex items-center gap-1 pt-2.5 text-xs font-semibold"
                style={{ color: card.accent }}
              >
                {t(`cards.${card.id}.cta`)}
                <ArrowRight
                  aria-hidden
                  className="size-3.5 transition-transform duration-300 group-hover:translate-x-0.5"
                />
              </span>
            </CardLink>
          </StaggerItem>
        ))}
      </StaggerGroup>
    </section>
  );
}
