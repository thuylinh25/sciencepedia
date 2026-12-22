import { getTranslations } from "next-intl/server";
import {
  ArrowRight,
  BookOpen,
  Earth,
  Facebook,
  FlaskConical,
  ListOrdered,
  Mail,
  Users,
  Youtube,
} from "lucide-react";

import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getNavigationCategories } from "@/server/queries";
import { CONTACT_EMAIL, FACEBOOK_PAGE_URL, YOUTUBE_CHANNEL_URL } from "@/lib/seo";
import { SITE_TOOLS } from "@/lib/site-tools";
import { FEATURED_SERIES_SLUGS, SERIES } from "@/lib/series";
import { pick } from "@/lib/i18n-content";
import { Logo } from "@/components/layout/logo";
import { FooterNavGroup } from "@/components/layout/footer-nav-group";

/**
 * Địa chỉ liên hệ sống trong `@/lib/seo` (`CONTACT_EMAIL`) vì hai trang
 * pháp lý cũng in nó. Hộp thư CÓ THẬT, do chủ dự án cung cấp — địa chỉ tự
 * đặt ra (`contact@sciencepedia.vn`) từng đứng ở đây và không ai nhận thư;
 * một địa chỉ như thế in ra footer còn tệ hơn không in gì.
 */

/**
 * Sáu công cụ đưa lên footer, theo thứ tự chủ sản phẩm chốt 2026-12-09.
 *
 * Chỉ ghi HREF ở đây: nhãn, icon và đích thật đều tra từ `SITE_TOOLS` —
 * registry là nguồn duy nhất, nên công cụ đổi tên/đổi đường dẫn thì footer
 * tự theo, và một href gõ sai sẽ lọc ra thành "không có mục" thay vì thành
 * link chết. Danh sách đầy đủ nằm ở trang `/tools`, footer chỉ giữ sáu mục
 * chủ lực + một dòng "Xem tất cả công cụ".
 */
const FEATURED_TOOL_HREFS = [
  "/solar-system",
  "/universe",
  "/night-sky",
  "/human-atlas",
  "/micro-world",
  "/periodic-table",
] as const;

export async function SiteFooter({ locale }: { locale: Locale }) {
  // DELTA-A6: locale tường minh từ layout — getLocale()/
  // getTranslations() không locale đọc headers() và kéo mọi trang
  // xuống dynamic (HTML private, no-store). Xem client-messages-provider.
  const t = await getTranslations({ locale, namespace: "footer" });
  const tNav = await getTranslations({ locale, namespace: "nav" });
  const year = new Date().getFullYear();

  // Cùng query với thanh điều hướng — footer nằm trong layout chung, xem
  // `getNavigationCategories` về vì sao nó không được phụ thuộc bài viết.
  let categories: { slug: string; name: string; nameEn: string }[] = [];
  try {
    categories = await getNavigationCategories();
  } catch (error) {
    console.warn("[footer] không nạp được danh mục:", (error as Error).message);
  }


  /**
   * Năm khu vực (yêu cầu chủ sản phẩm 2026-12-09): khối thương hiệu +
   * CTA, rồi bốn nhóm liên kết — Khám phá, Mô phỏng tương tác, Lĩnh vực
   * khoa học, Cộng đồng. Bản trước có bốn cột nhưng cột "Công cụ" liệt kê
   * đủ 12 công cụ thành cột cao gấp đôi các cột còn lại, và khối liên hệ
   * dạng hai viên thuốc chìm trong cột thương hiệu. Lượt này: công cụ rút
   * còn sáu mục chủ lực, CTA thành một thẻ riêng có hai nút, email xuống
   * thành link chữ thường (không viên, không nền) — một dòng liên hệ đọc
   * được và chép được, thay vì một nút bấm mở thẳng ứng dụng thư.
   */
  const explore = [
    // Trang bài viết mặc định xếp mới nhất — "Bài viết mới" là chính nó.
    { href: "/articles", label: t("newestArticles") },
    // `listArticles` có sẵn sort theo lượt xem — đây là đích thật của nó.
    { href: "/articles?sort=popular", label: t("mostRead") },
    { href: "/tags", label: t("topics") },
    // Cửa vào từ điển thuật ngữ (kiểm toán kiến trúc 2026-12-14, P1-7).
    { href: "/glossary", label: tNav("glossary") },
  ];

  // Cột Series khoa học: bốn series nổi bật kèm số bài suy từ định nghĩa
  // (không chép cứng), rồi lối tới mục lục đầy đủ ở /series.
  const featuredSeries = FEATURED_SERIES_SLUGS.map((slug) =>
    SERIES.find((series) => series.slug === slug),
  )
    .filter((series) => series !== undefined)
    .map((series) => ({
      href: `/series/${series.slug}`,
      // DELTA-C10: số đếm mang đơn vị như dropdown Lộ trình, không số trần.
      label: `${pick(locale, series.title, series.titleEn)} · ${t("seriesArticleCount", { count: series.articleSlugs.length })}`,
    }));

  const fields = categories.map((category) => ({
    href: `/categories/${category.slug}`,
    label: locale === "en" ? category.nameEn : category.name,
  }));

  const tools = FEATURED_TOOL_HREFS.map((href) =>
    SITE_TOOLS.find((tool) => tool.href === href),
  )
    .filter((tool) => tool !== undefined)
    .map((tool) => ({
      href: tool.href,
      label: tNav(tool.navKey),
      icon: tool.icon,
    }));

  const community = [
    // IA-11 (audit UX 2026-12-15): một đích /contact từng mang hai nhãn
    // "Liên hệ" + "Gửi góp ý" — gộp thành một dòng, trang Liên hệ vốn
    // mang sẵn kênh báo lỗi/góp ý nội dung.
    { href: "/contact", label: t("contactFeedback") },
    { href: "/terms", label: t("terms") },
    { href: "/privacy", label: t("privacy") },
  ];


  /* Hàng liên kết: vùng chạm 44px dưới `lg` (sàn chạm), 36px ở desktop.
     Màu chữ `foreground/75` — sáng hơn `muted-foreground` của bản trước
     theo yêu cầu dễ đọc, và vẫn trên sàn tương phản trên nền tối (xem
     `contrast-floor.test.ts`). Dấu hiệu hover là đổi màu sang vàng
     `primary-strong`, không gạch chân. */
  /* Cỡ px cố định + min-w-0/break-words (Linh 22/12/2026): trình
     duyệt trong Facebook thổi phồng cả rem lẫn px theo phóng chữ hệ
     thống, hàng link footer phình và chữ dài dính/tràn mép. */
  const linkClass =
    "flex min-h-[44px] min-w-0 items-center gap-2.5 text-[14px] leading-[20px] break-words text-foreground/75 transition-colors hover:text-primary-strong";

  const headingIconClass = "size-4 shrink-0 text-primary-strong/70";

  return (
    <footer className="mt-14 border-t bg-muted/30 sm:mt-18">
      <div className="container-page py-10">
        <div className="grid gap-x-10 gap-y-8 lg:grid-cols-12 lg:gap-y-12">
          {/* -------------------------------------------- Thương hiệu + CTA */}
          <div className="min-w-0 lg:col-span-3">
            {/* `w-fit` là bắt buộc với `scale-110`: thiếu nó, transform kéo
                mép phải của hộp vẽ tràn ngang (đã đo 15px trên khung 390px
                ở bản trước). Logo còn dùng ở header/drawer với cỡ gốc, nên
                phóng tại chỗ dùng chứ không sửa component. */}
            <div className="w-fit origin-left scale-110">
              <Logo />
            </div>

            <p className="mt-5 max-w-md text-[14px] leading-[22px] break-words text-muted-foreground">
              {t("aboutText")}
            </p>

            {/* Email là LINK CHỮ thường: icon phong bì nhỏ và địa chỉ in
                đầy đủ để đọc/chép được, không viên thuốc, không nền. */}
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="mt-4 inline-flex min-h-[44px] max-w-full items-center gap-2 text-[14px] leading-[20px] font-medium [overflow-wrap:anywhere] text-foreground/75 transition-colors hover:text-primary-strong"
            >
              <Mail
                className="size-4 shrink-0 text-primary-strong/70"
                aria-hidden
              />
              {CONTACT_EMAIL}
            </a>
          </div>

          {/* ---------------------------------------------------- Khám phá */}
          <FooterNavGroup
            title={t("explore")}
            icon={<BookOpen aria-hidden className={headingIconClass} />}
          >
            <ul className="mt-1 lg:mt-4">
              {explore.map((item) => (
                <li key={item.label}>
                  <Link href={item.href} className={linkClass}>
                    <span className="min-w-0 break-words">{item.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </FooterNavGroup>

          {/* -------------------------------------------- Series khoa học */}
          <FooterNavGroup
            title={t("series")}
            icon={<ListOrdered aria-hidden className={headingIconClass} />}
            className="lg:col-span-2"
          >
            <ul className="mt-1 lg:mt-4">
              {featuredSeries.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={linkClass}>
                    <span className="min-w-0 break-words">{item.label}</span>
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  href="/series"
                  className={`${linkClass} font-medium text-primary-strong`}
                >
                  <span>{t("viewAllSeries")}</span>
                  <ArrowRight className="size-4 shrink-0" aria-hidden />
                </Link>
              </li>
            </ul>
          </FooterNavGroup>

          {/* ------------------------------------------ Công cụ (một tên cho
              một tập công cụ ở mọi bề mặt — IA-06; trước đây cột này tên
              "Mô phỏng tương tác" trong khi nav/tab gọi là "Công cụ") */}
          <FooterNavGroup
            title={t("simulations")}
            icon={<FlaskConical aria-hidden className={headingIconClass} />}
          >
            <ul className="mt-1 lg:mt-4">
              {tools.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={linkClass}>
                    <span className="flex min-w-0 items-center gap-2.5 break-words">
                      <item.icon
                        className="size-4 shrink-0 text-primary-strong/70"
                        aria-hidden
                      />
                      {item.label}
                    </span>
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  href="/tools"
                  className={`${linkClass} font-medium text-primary-strong`}
                >
                  <span>{t("viewAllTools")}</span>
                  <ArrowRight className="size-4 shrink-0" aria-hidden />
                </Link>
              </li>
            </ul>
          </FooterNavGroup>

          {/* -------------------------------------------- Lĩnh vực khoa học */}
          {fields.length > 0 && (
            <FooterNavGroup
              title={t("fields")}
              icon={<Earth aria-hidden className={headingIconClass} />}
            >
              <ul className="mt-1 lg:mt-4">
                {fields.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className={linkClass}>
                      <span className="min-w-0 break-words">{item.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </FooterNavGroup>
          )}

          {/* ---------------------------------------------------- Cộng đồng */}
          <FooterNavGroup
            title={t("community")}
            icon={<Users aria-hidden className={headingIconClass} />}
            className="lg:col-span-1"
          >
            <ul className="mt-1 lg:mt-4">
              <li>
                <a
                  href={FACEBOOK_PAGE_URL}
                  target="_blank"
                  rel="noreferrer noopener"
                  className={linkClass}
                >
                  <span className="flex min-w-0 items-center gap-2.5 break-words">
                    <Facebook
                      className="size-4 shrink-0 text-primary-strong/70"
                      aria-hidden
                    />
                    Facebook
                  </span>
                </a>
              </li>
              <li>
                <a
                  href={YOUTUBE_CHANNEL_URL}
                  target="_blank"
                  rel="noreferrer noopener"
                  className={linkClass}
                >
                  <span className="flex min-w-0 items-center gap-2.5 break-words">
                    <Youtube
                      className="size-4 shrink-0 text-primary-strong/70"
                      aria-hidden
                    />
                    YouTube
                  </span>
                </a>
              </li>
              {community.map((item) => (
                <li key={item.label}>
                  <Link href={item.href} className={linkClass}>
                    <span className="min-w-0 break-words">{item.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </FooterNavGroup>
        </div>

        <div className="mt-8 border-t pt-5 text-[12px] leading-[18px] break-words text-muted-foreground">
          <p>{t("copyright", { year })}</p>
        </div>
      </div>
    </footer>
  );
}
