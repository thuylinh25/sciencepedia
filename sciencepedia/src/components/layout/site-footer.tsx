import { getLocale, getTranslations } from "next-intl/server";
import {
  ArrowRight,
  Bell,
  BookOpen,
  Earth,
  Facebook,
  FlaskConical,
  ListOrdered,
  Mail,
  Users,
} from "lucide-react";

import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getNavigationCategories, getSiteStats } from "@/server/queries";
import { CONTACT_EMAIL, FACEBOOK_PAGE_URL } from "@/lib/seo";
import { INTERACTIVE_TOOL_COUNT, SITE_TOOLS } from "@/lib/site-tools";
import { MICRO_MODELS } from "@/lib/micro-world";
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

export async function SiteFooter() {
  const t = await getTranslations("footer");
  const tNav = await getTranslations("nav");
  const locale = (await getLocale()) as Locale;
  const year = new Date().getFullYear();
  const numberFormat = new Intl.NumberFormat(locale === "en" ? "en-US" : "vi-VN");

  // Cùng query với thanh điều hướng — footer nằm trong layout chung, xem
  // `getNavigationCategories` về vì sao nó không được phụ thuộc bài viết.
  let categories: { slug: string; name: string; nameEn: string }[] = [];
  try {
    categories = await getNavigationCategories();
  } catch (error) {
    console.warn("[footer] không nạp được danh mục:", (error as Error).message);
  }

  // Số bài lấy từ `getSiteStats` — CÙNG nguồn với dải số liệu của site,
  // đếm đúng bài PUBLISHED, không làm tròn lên. Truy vấn có cache riêng
  // (900 s) nên footer không kéo theo nhịp tái dựng của trang. Nạp hỏng thì
  // bỏ con số đó khỏi dải, không để footer làm sập trang.
  let articleCount: number | null = null;
  try {
    articleCount = (await getSiteStats()).articles;
  } catch (error) {
    console.warn("[footer] không nạp được số liệu:", (error as Error).message);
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
    // Neo tới đúng mục Nổi bật của trang chủ (mục đó mang `id="featured"`).
    { href: "/#featured", label: t("featuredArticles") },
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
      label: `${pick(locale, series.title, series.titleEn)} · ${series.articleSlugs.length}`,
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
    { href: "/contact", label: t("contact") },
    // Không có trang/form góp ý riêng: trang Liên hệ mang sẵn kênh báo lỗi
    // nội dung, nên "Gửi góp ý" trỏ về đó thay vì dựng một đích không có thật.
    { href: "/contact", label: t("feedback") },
    { href: "/terms", label: t("terms") },
    { href: "/privacy", label: t("privacy") },
  ];

  const stats = [
    ...(articleCount !== null
      ? [{ value: articleCount, label: t("statArticles") }]
      : []),
    { value: INTERACTIVE_TOOL_COUNT, label: t("statTools") },
    {
      value: MICRO_MODELS.filter((model) => model.href).length,
      label: t("statModels"),
    },
  ];

  /* Hàng liên kết: vùng chạm 44px dưới `lg` (sàn chạm), 36px ở desktop.
     Màu chữ `foreground/75` — sáng hơn `muted-foreground` của bản trước
     theo yêu cầu dễ đọc, và vẫn trên sàn tương phản trên nền tối (xem
     `contrast-floor.test.ts`). Dấu hiệu hover là đổi màu sang vàng
     `primary-strong`, không gạch chân. */
  const linkClass =
    "flex min-h-11 items-center gap-2.5 text-sm text-foreground/75 transition-colors hover:text-primary-strong lg:min-h-9";

  const headingIconClass = "size-4 shrink-0 text-primary-strong/70";

  return (
    <footer className="mt-14 border-t bg-muted/30 sm:mt-18">
      <div className="container-page py-10">
        <div className="grid gap-x-10 gap-y-8 lg:grid-cols-12 lg:gap-y-12">
          {/* -------------------------------------------- Thương hiệu + CTA */}
          <div className="lg:col-span-3">
            {/* `w-fit` là bắt buộc với `scale-110`: thiếu nó, transform kéo
                mép phải của hộp vẽ tràn ngang (đã đo 15px trên khung 390px
                ở bản trước). Logo còn dùng ở header/drawer với cỡ gốc, nên
                phóng tại chỗ dùng chứ không sửa component. */}
            <div className="w-fit origin-left scale-110">
              <Logo />
            </div>

            <p className="mt-5 max-w-md text-sm leading-relaxed text-muted-foreground">
              {t("aboutText")}
            </p>

            {/* Thẻ CTA: thứ duy nhất trong footer mời người đọc LÀM một
                việc — quay lại mỗi tuần. Hai nút cùng trỏ về fanpage vì đó
                là kênh cập nhật thật duy nhất hiện có: site không có
                newsletter/mailing list, và dựng một nút "nhận cập nhật"
                dẫn tới form không tồn tại là hứa hão. Có kênh đăng ký thật
                thì đổi đích của nút thứ hai. */}
            <div className="mt-6 rounded-2xl border bg-card/50 p-5">
              <h2 className="text-base font-semibold text-foreground">
                {t("ctaTitle")}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {t("ctaText")}
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <a
                  href={FACEBOOK_PAGE_URL}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 lg:h-10"
                >
                  <Facebook className="size-4" aria-hidden />
                  {t("followFacebook")}
                </a>
                <a
                  href={FACEBOOK_PAGE_URL}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-[border-color,color,box-shadow] hover:border-accent hover:text-accent hover:shadow-md lg:h-10"
                >
                  <Bell className="size-4" aria-hidden />
                  {t("ctaUpdates")}
                </a>
              </div>
            </div>

            {/* Email là LINK CHỮ thường: icon phong bì nhỏ và địa chỉ in
                đầy đủ để đọc/chép được, không viên thuốc, không nền. */}
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-foreground/75 transition-colors hover:text-primary-strong lg:min-h-8"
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
                    <span>{item.label}</span>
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
                    <span>{item.label}</span>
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
                    <span className="flex min-w-0 items-center gap-2.5">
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
                      <span>{item.label}</span>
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
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Facebook
                      className="size-4 shrink-0 text-primary-strong/70"
                      aria-hidden
                    />
                    Facebook
                  </span>
                </a>
              </li>
              {community.map((item) => (
                <li key={item.label}>
                  <Link href={item.href} className={linkClass}>
                    <span>{item.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </FooterNavGroup>
        </div>

        {/* Dải số liệu + nguồn: MỘT hàng ngang dưới lưới, không nằm trong
            cột thương hiệu. Đặt trong cột thì cột đó cao gần gấp đôi bốn
            cột liên kết — đúng thứ bố cục mới phải tránh. Số liệu ở đây là
            thông tin tin cậy của cả site, không phải của riêng khối
            thương hiệu, nên nó đứng ngang hàng dưới mọi cột.

            Về dòng nguồn: chân trang KHÔNG tuyên bố giấy phép (điều kiện
            dùng lại nằm ở trang Điều khoản và dòng ghi công cạnh từng ảnh
            — cả "CC BY-SA cho toàn site" lẫn "All rights reserved" đều
            từng đứng ở đây và đều sai ngược chiều nhau). Dòng này chỉ KÊ
            nguồn thật mà site dùng; dấu chấm tròn dựng ở đây thay vì nhét
            "•" vào tệp ngôn ngữ, và danh sách là `<ul>` thật để trình đọc
            màn hình không đọc ra "bullet" sáu lần. */}
        <div className="mt-9 flex flex-wrap items-end justify-between gap-x-12 gap-y-5">
          <dl className="flex flex-wrap gap-x-10 gap-y-4">
            {stats.map((stat) => (
              <div key={stat.label}>
                <dd className="text-xl font-bold leading-none text-foreground">
                  {numberFormat.format(stat.value)}
                </dd>
                <dt className="mt-1.5 text-xs text-muted-foreground">
                  {stat.label}
                </dt>
              </div>
            ))}
          </dl>

          <div className="max-w-xl text-xs leading-relaxed text-muted-foreground">
            <p>{t("sourcesLabel")}:</p>
            <ul>
              {t("sources")
                .split(",")
                .map((name) => name.trim())
                .filter(Boolean)
                .map((name, index) => (
                  <li key={name} className="inline">
                    {index > 0 && (
                      <span
                        aria-hidden
                        className="px-1.5 text-muted-foreground/50"
                      >
                        •
                      </span>
                    )}
                    {name}
                  </li>
                ))}
            </ul>
          </div>
        </div>

        <div className="mt-8 border-t pt-5 text-xs leading-relaxed text-muted-foreground">
          <p>{t("copyright", { year })}</p>
        </div>
      </div>
    </footer>
  );
}
