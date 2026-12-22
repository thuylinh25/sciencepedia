"use client";

import type { ReactNode } from "react";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  Menu,
  Newspaper,
} from "lucide-react";

import { Link, usePathname } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import {
  MODELS_VIEW_HREF,
  SITE_TOOLS,
  SITE_TOOLS_BY_FIELD,
} from "@/lib/site-tools";
import { cn } from "@/lib/utils";
/* DELTA-C9: header ở mọi trang chỉ nhập bản nav nhẹ, không cả registry
   SERIES (20 KB mô tả/ghi công/slug). Khớp registry được khoá bằng test. */
import { SERIES_NAV } from "@/lib/series-nav";
import { isFocusedRoute } from "@/lib/auth-routes";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { CategoryIcon } from "@/components/category-icon";
import {
  LocaleCompact,
  LocaleSwitcher,
  LocaleToggle,
} from "@/components/layout/locale-switcher";
import { UserMenu } from "@/components/layout/user-menu";
import { Logo } from "@/components/layout/logo";

/** Lĩnh vực gốc — do layout truyền vào từ CSDL, xem `NavCategory`. */
export type NavCategory = {
  slug: string;
  name: string;
  nameEn: string;
  icon: string | null;
};

/**
 * Menu "Công cụ" dựng từ registry `SITE_TOOLS` — cùng nguồn với footer và
 * sitemap. Bản viết tay ở đây (`MODELS`, 9 mục) đã để sót hai công cụ mới
 * nhất là Khí hậu Trái Đất và Bảng tuần hoàn (kiểm toán 2026-12-08, H2):
 * mỗi danh sách chép tay là một chỗ công cụ mới rơi mất lặng lẽ.
 *
 * Từ 2026-12-14 menu nhóm theo bốn lĩnh vực khoa học
 * (`SITE_TOOLS_BY_FIELD`) — cùng phép nhóm và cùng thứ tự với trang
 * `/tools`, ở cả dropdown desktop lẫn drawer mobile. Nhãn lĩnh vực là
 * `nav.fields.*`; footer giữ sáu mục tuyển chọn riêng, không theo nhóm.
 */

/**
 * Thanh nav nay còn hai menu xổ: Khám phá · Công cụ.
 *
 * Mục phẳng duy nhất từng đứng sau hai menu là "Trợ lý AI" — đã gỡ cùng
 * toàn bộ chức năng trợ lý (2026-12-04).
 *
 * "Bài viết" nằm trong menu "Khám phá", không đứng lẫn với các lĩnh vực:
 * nó đứng dưới đường kẻ ngăn, cùng khối với "Danh mục", tức khối "xem
 * toàn bộ" chứ không phải khối lĩnh vực.
 */

/**
 * Route có hero nền tối tràn xuống dưới header. Thêm route mới vào đây khi
 * dựng thêm một hero tối nữa.
 *
 * Đây mới là trục quyết định thật của header: *nền phía sau tối hay sáng*,
 * KHÔNG phải theme. Hero vũ trụ tối ở cả light lẫn dark theme, nên hai tổ hợp
 * (light + hero) và (dark + hero) cho ra đúng MỘT bộ style.
 */
const DARK_HERO_ROUTES = ["/"];

/* Danh sách route rút gọn header nằm ở `@/lib/auth-routes`: chỗ đặt footer
   của site cũng đọc chính danh sách đó. */

export function SiteHeader({
  categories,
  search,
}: {
  categories: NavCategory[];
  /**
   * Ô tìm kiếm, dựng sẵn ở layout rồi truyền xuống.
   *
   * Header buộc phải là Client Component (state cuộn, drawer, framer-motion),
   * mà `SearchHeaderForm` phải là Server Component để chạy khi tắt JS và để
   * `getPathname` sinh đúng tiền tố ngôn ngữ. Server Component không import
   * được vào client, nên nó đi qua prop — cùng lối hero từng dùng.
   */
  search?: ReactNode;
}) {
  const t = useTranslations("nav");
  const locale = useLocale() as Locale;
  const pathname = usePathname();

  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const categoryName = (category: NavCategory) =>
    locale === "en" ? category.nameEn : category.name;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);
  /* DELTA-C8: aria-current chỉ cho đích ĐÚNG trang đang đứng (khớp
     tuyệt đối), không phải mọi tiền tố. */
  const ariaCurrent = (href: string) =>
    pathname === href ? ("page" as const) : undefined;

  /* DELTA-C8: drawer gập nhóm — mặc định chỉ mở nhóm chứa trang hiện
     tại, còn lại thu gọn để Công cụ tới được trong một màn hình cuộn
     (trước đây ~38 link luôn xổ). */
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(
    () => ({
      categories: pathname.startsWith("/categories"),
      series: pathname.startsWith("/series"),
      tools:
        pathname.startsWith("/tools") ||
        SITE_TOOLS.some((item) => pathname.startsWith(item.href)),
    }),
  );
  const toggleGroup = (group: string) =>
    setOpenGroups((prev) => ({ ...prev, [group]: !prev[group] }));

  const overHero = DARK_HERO_ROUTES.includes(pathname);
  const focused = isFocusedRoute(pathname);
  const onDark = overHero && !scrolled;

  /* Lỗi ở trạng thái chưa cuộn không nằm ở cái nền trong suốt mà ở MÀU MỰC:
     nav dùng text-muted-foreground / text-foreground của light theme, tức chữ
     gần đen trên nền vũ trụ gần đen (nền vs chữ trắng là 17,8–20,0:1, hoàn
     toàn ổn). Đổ một nền đục lên là chữa nhầm bệnh và giết luôn hiệu ứng hero
     tràn dưới header. */
  const navIdle = onDark
    ? "text-white/75 hover:text-white"
    : "text-muted-foreground hover:text-foreground";
  const navActive = onDark ? "text-white" : "text-foreground";

  return (
    <>
      {/* Liệt kê thuộc tính tường minh chứ không transition-all:
          transition-all cũng animate backdrop-filter, gây giật trên Safari. */}
      <header
        /* Mốc cho luật `scroll-margin-top` trong globals.css: phần tử có `id`
           trong header dính không được mang offset anchor, nếu không focus vào
           ô tìm kiếm là trang bị kéo lên. Xem chú thích ở `html` bên đó. */
        data-site-header
        /* Đệm vùng an toàn trên: với viewport-fit=cover (MOB-02), ở PWA
           standalone header dính sẽ trượt dưới notch/Dynamic Island nếu
           không đệm; nền header vẫn tràn lên lấp vùng đó. Trình duyệt
           thường và desktop inset = 0, không đổi hình. */
        style={{ paddingTop: "env(safe-area-inset-top)" }}
        className={cn(
          "sticky top-0 z-header w-full transition-[background-color,border-color,box-shadow,color] duration-300",
          /* Nền `space-900` ở giao diện SÁNG, trong suốt ở giao diện tối.

             Header là `sticky` nên nó chiếm chỗ trong luồng: hero bắt đầu
             DƯỚI header, không tràn lên sau nó. Trong suốt thì thứ lộ ra là nền
             body — tối ở dark theme nên liền mạch, nhưng TRẮNG ở light theme,
             và chữ trắng của `onDark` trên nền trắng làm logo, menu và nút
             ngôn ngữ biến mất hẳn. `space-900` là màu gốc gradient của
             `.bg-cosmos`, nên header nối vào hero.

             Không sửa bằng cách kéo hero lên dưới header: dải thiên hà neo
             `top-[49%]` theo chiều cao hero, thêm đệm là lệch hàng chip. */
          onDark
            ? "nav-on-dark border-b border-transparent bg-space-900 text-white dark:bg-transparent"
            : "glass-bar shadow-raised",
        )}
      >
        <div className="container-page flex h-16 min-w-0 items-center gap-2 sm:gap-4 max-lg:short-screen:h-12 lg:h-20">
          {/* MOB-08/IA-08: wordmark hiện ở MỌI bề ngang. Ngân sách lấy
              lại từ đăng nhập dạng icon dưới sm + bỏ nút tìm kiếm icon
              dưới sm (tab dưới đã có tab Tìm kiếm) — xem UserMenu. */}
          <Link
            href="/"
            className="-m-1 inline-flex min-h-11 shrink-0 items-center p-1"
            aria-label="Sciencepedia"
          >
            <Logo tone={onDark ? "onDark" : "auto"} />
          </Link>

          {/* Lối quay lại, CHỈ ở chế độ rút gọn (đăng nhập / đăng ký).

              Ở chế độ ấy toàn bộ nav, ô tìm kiếm và menu người dùng đều bị ẩn,
              nên logo là thứ duy nhất còn dẫn đi đâu được — mà một logo bấm
              được thì không tự nói ra rằng nó bấm được. Người đang phân vân có
              nên đăng nhập không cần một lối ra nhìn thấy bằng mắt, không phải
              một lối ra phải đoán.

              Ẩn dưới sm: ở bề ngang đó ngân sách chữ đã dành cho logo, và nút
              lùi của trình duyệt vẫn làm đúng việc này.

              Cỡ chữ nhỏ, màu mực nhạt, không viền: nó là lối thoát phụ, không
              được tranh chỗ với nút đăng nhập trong form. */}
          {focused && (
            <Link
              href="/"
              className={cn(
                "hidden shrink-0 items-center gap-1.5 text-sm transition-colors sm:inline-flex",
                onDark
                  ? "text-white/70 hover:text-white"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <ArrowLeft className="size-4" aria-hidden />
              {t("backHome")}
            </Link>
          )}

          <nav
            className={cn(
              "ml-8 items-center gap-8",
              focused ? "hidden" : "hidden lg:flex",
            )}
          >
            {/* Xếp ngang cả 5 lĩnh vực sẽ đẩy thanh nav quá bề ngang khả dụng
                (riêng "Trái Đất và Khí hậu" đã ~150px), nên gom vào menu xổ. */}
            {categories.length > 0 ? (
              <DropdownMenu>
                {/* "Khám phá" TỪNG là viên thuốc vàng (brief Bento
                    2026-12-07), nhưng chủ sở hữu đã chuyển màu nhấn sang
                    "Đăng nhập" (2026-12-08): "không đổ màu Khám phá, đổ
                    màu vàng Đăng nhập". Nay nó là mục nav chữ thường,
                    mang ĐÚNG bộ style của "Công cụ" bên cạnh — kể cả luật
                    trạng thái đang đứng: bất kỳ đích nào của menu đang
                    mở (Danh mục, Bài viết) thì mực chuyển sang
                    `navActive`, như "Công cụ" sáng lên khi một công cụ
                    đang mở. Viên thuốc vàng nay ở `UserMenu`. */}
                <DropdownMenuTrigger
                  className={cn(
                    "link-underline flex min-h-11 items-center gap-1 rounded-sm text-[0.9375rem] font-semibold transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
                    navIdle,
                    (isActive("/categories") ||
                        isActive("/articles") ||
                        isActive("/glossary")) &&
                      navActive,
                  )}
                >
                  {t("explore")}
                  <ChevronDown className="size-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-60">
                  {categories.map((category) => (
                    <DropdownMenuItem key={category.slug} asChild className="min-h-11">
                      <Link href={`/categories/${category.slug}`} aria-current={ariaCurrent(`/categories/${category.slug}`)}>
                        <CategoryIcon name={category.icon} className="size-4" />
                        {categoryName(category)}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                  {/* Dưới đường kẻ ngăn là khối "xem toàn bộ", không phải
                      một lĩnh vực nữa. */}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild className="min-h-11">
                    <Link href="/articles" aria-current={ariaCurrent("/articles")}>
                      <Newspaper className="size-4" />
                      {t("articles")}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className="min-h-11">
                    <Link href="/categories" aria-current={ariaCurrent("/categories")}>{t("categories")}</Link>
                  </DropdownMenuItem>
                  {/* Cửa vào từ điển thuật ngữ (kiểm toán kiến trúc
                      2026-12-14, P1-7): 75 mục từ trước đây không có lối
                      vào từ điều hướng chính. */}
                  <DropdownMenuItem asChild className="min-h-11">
                    <Link href="/glossary" aria-current={ariaCurrent("/glossary")}>
                      <BookOpen className="size-4" />
                      {t("glossary")}
                    </Link>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Link
                href="/categories"
                className={cn(
                  "link-underline flex min-h-11 items-center gap-1 rounded-sm text-[0.9375rem] font-semibold transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
                  navIdle,
                  isActive("/categories") && navActive,
                )}
              >
                {t("explore")}
              </Link>
            )}

            {/* Lộ trình có menu xổ như Khám phá/Công cụ (Linh
                2026-12-15: "Lộ trình không có nút xổ ra à"): 11 series
                từ registry `SERIES` kèm số bài tính từ dữ liệu, chân
                menu là cửa vào /series. Không thêm tab thứ sáu vào
                thanh tab dưới mobile. */}
            <DropdownMenu>
              <DropdownMenuTrigger
                className={cn(
                  "link-underline flex min-h-11 items-center gap-1 rounded-sm text-[0.9375rem] font-semibold transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
                  navIdle,
                  isActive("/series") && navActive,
                )}
              >
                {t("series")}
                <ChevronDown className="size-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                className="max-h-[calc(100dvh-6rem)] w-72 overflow-y-auto"
              >
                {SERIES_NAV.map((series) => (
                  <DropdownMenuItem key={series.slug} asChild className="min-h-11">
                    <Link href={`/series/${series.slug}`} aria-current={ariaCurrent(`/series/${series.slug}`)}>
                      {/* DELTA-C10: tiêu đề dài xuống dòng thay vì
                          truncate lặng, số đếm mang đơn vị "bài". */}
                      <span className="min-w-0 flex-1 leading-snug break-words">
                        {locale === "en" ? series.titleEn : series.title}
                      </span>
                      <span className="shrink-0 text-xs whitespace-nowrap text-muted-foreground">
                        {t("articleCount", { count: series.articleCount })}
                      </span>
                    </Link>
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild className="min-h-11">
                  <Link href="/series" aria-current={ariaCurrent("/series")}>{t("allSeries")}</Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger
                className={cn(
                  "link-underline flex min-h-11 items-center gap-1 rounded-sm text-[0.9375rem] font-semibold transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
                  navIdle,
                  SITE_TOOLS.some((item) => isActive(item.href)) && navActive,
                )}
              >
                {t("models")}
                <ChevronDown className="size-4" />
              </DropdownMenuTrigger>
              {/* Bốn nhóm lĩnh vực, cùng thứ tự trang /tools. Nhãn nhóm là
                  DropdownMenuLabel (không nhận focus, không bấm được) nên
                  điều hướng bàn phím vẫn đi thẳng qua các mục như trước. */}
              <DropdownMenuContent
                align="start"
                className="max-h-[calc(100dvh-6rem)] w-64 overflow-y-auto"
              >
                {SITE_TOOLS_BY_FIELD.map((group) => (
                  <DropdownMenuGroup key={group.field}>
                    <DropdownMenuLabel className="text-label font-bold tracking-[0.1em] text-primary-strong uppercase">
                      {t(group.labelKey)}
                    </DropdownMenuLabel>
                    {group.tools.map((item) => (
                      <DropdownMenuItem key={item.href} asChild className="min-h-11">
                        <Link href={item.href} aria-current={ariaCurrent(item.href)}>
                          <item.icon className="size-4" />
                          {t(item.navKey)}
                        </Link>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuGroup>
                ))}
                {/* Dưới đường kẻ ngăn là hai chế độ xem của mục lục
                    `/tools`: "Tất cả công cụ" là chế độ mặc định theo
                    lĩnh vực (đích chính thức của tab Công cụ mobile —
                    trước đây header desktop không có cửa nào tới nó,
                    IA-01), còn "Thư viện mô hình 3D" là chế độ xem
                    `?view=models` (nơi trang `/models` cũ đã gộp vào ở
                    P1-2) — thẻ ảnh mọi công cụ + mục lục mô hình vi mô.
                    Hai nhãn riêng để không tưởng là hai tập khác nhau. */}
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild className="min-h-11">
                  <Link href="/tools" aria-current={ariaCurrent("/tools")}>{t("allTools")}</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="min-h-11">
                  <Link href={MODELS_VIEW_HREF}>{t("modelsLibrary")}</Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

          </nav>

          {/* variant="ghost" mang theo hover:bg-muted hover:text-foreground —
              hỏng hoàn toàn trên nền tối. Vá một chỗ ở container thay vì sửa
              từng nút, để nút thêm sau này tự đúng.

              Chỉ quét nút GHOST (`data-variant`). Bản cũ quét mọi nút và đã
              cắn hai lần: nút "Đăng nhập" nền vàng bị ép chữ trắng (~1.6:1),
              rồi nút "Tìm" nền `secondary` của ô tìm kiếm cũng thế (1.09:1).
              Nút có nền riêng thì đã tự mang màu chữ đúng — đừng đè. */}
          {/* `flex-1` chứ không `ml-auto`: ô tìm kiếm bên trong cần bề ngang
              thật để trông ra một ô nhập, mà `ml-auto` thì cụm này chỉ rộng
              bằng nội dung và ô sẽ co lại bằng chữ bên trong. `min-w-0` cho
              phép nó co dưới bề rộng nội dung trên màn hình hẹp. */}
          <div
            className={cn(
              "flex min-w-0 flex-1 items-center justify-end gap-1.5",
              onDark &&
                "[&_[data-variant=ghost]]:text-white/80 [&_[data-variant=ghost]:hover]:bg-white/12 [&_[data-variant=ghost]:hover]:text-white",
            )}
          >
            {/* Nút tìm kiếm hiện ở MỌI trạng thái, kể cả khi ô tìm kiếm lớn
                trên hero còn trong tầm mắt.

                Bản trước ẩn nó khi đang ở đầu trang chủ, để tránh hai ô tìm
                kiếm cùng lúc. Lý do nghe hợp lý nhưng sai trong thực tế: header
                lúc mới vào trang bị khuyết một mục so với lúc đã cuộn, và người
                dùng nhận ra ngay — câu hỏi nguyên văn là "tại sao ô tìm kiếm
                khi cuộn xuống mới hiển thị".

                Hai thứ này khác vai trò: ô trên hero là lời mời bắt đầu một
                hành trình đọc, còn nút ở header là lối tắt luôn ở đúng chỗ trên
                mọi trang. Thanh điều hướng mà đổi thành phần theo vị trí cuộn
                thì người dùng phải học hai phiên bản của cùng một thanh. */}
            {/* Ô tìm kiếm là FORM THẬT, không phải nút mở hộp thoại.

                Bản trước bấm vào thì bật bảng lệnh ⌘K. Người dùng thấy một ô
                nhập nhưng gõ vào không được — phải bấm, đợi hộp thoại hiện,
                rồi mới gõ. Một thứ trông như ô nhập mà không nhận chữ là lời
                hứa bị phá ngay ở cú chạm đầu tiên. Nó cũng không chạy khi tắt
                JavaScript.

                Xem `SearchHeaderForm`. */}
            {!focused && search}

            {/* Dưới `sm` không đủ chỗ cho ô nhập, nên vẫn là một nút — nhưng
                nay nó ĐIỀU HƯỚNG tới /search thay vì mở hộp thoại. Trang đó có
                sẵn ô nhập lớn và bộ lọc, tức là nơi đáng tới hơn một hộp thoại
                nổi trên màn hình 360px. */}
            {/* Dưới sm không còn nút tìm kiếm icon ở header: thanh tab
                dưới đã có tab Tìm kiếm thường trực, và ngân sách bề
                ngang dành cho wordmark + toggle VI/EN (MOB-08). Từ sm
                ô tìm kiếm thật hiện như cũ. */}

            {/* Ngôn ngữ + theme chỉ là cài đặt: trên mobile chúng chiếm ~112px
                khiến hàng header không co nổi dưới 482px và đẩy nút đăng nhập
                ra ngoài viewport. Dưới lg, hai nút này nằm trong drawer. */}
            {/* Ở chế độ rút gọn, hai nút này phải hiện ở MỌI bề ngang: drawer
                — chỗ chứa chúng dưới `lg` — đã bị gỡ cùng với nav. */}
            {/* Chỉ còn nút đổi ngôn ngữ.

                Nút sáng/tối đã gỡ: giao diện đã theo cài đặt hệ điều hành, và
                phần lớn người dùng không đổi nó bao giờ — nhưng nó thì chiếm
                chỗ trên mọi trang, cạnh đúng hai thứ người ta thật sự bấm.
                Ngôn ngữ thì khác: nó đổi được NỘI DUNG người đọc nhận, và
                trình duyệt không đoán hộ được. */}
            {!focused && (
              <div className="lg:hidden">
                <LocaleCompact />
              </div>
            )}
            <div
              className={cn(
                "items-center gap-1.5",
                focused ? "flex" : "hidden lg:flex",
                /* Nút ngôn ngữ mang `bg-card/50` + viền token: ở light theme
                   đó là nửa lớp TRẮNG đè lên nền tối, và chữ trắng của `onDark`
                   trên đó gần như mất. Trên nền tối nó phải là kính tối. */
                onDark &&
                  "[&_[data-variant=ghost]]:border-white/20 [&_[data-variant=ghost]]:bg-white/8",
              )}
            >
              <LocaleSwitcher />
            </div>
            {/* Không có UserMenu ở trang đăng nhập: nút "Đăng nhập" trong đó
                trỏ về chính trang đang đứng. Không còn truyền `onDark`:
                "Đăng nhập" nay là viên thuốc vàng tự mang màu của nó ở
                mọi trạng thái nền — xem chú thích trong `user-menu`. */}
            {!focused && <UserMenu />}

            {!focused && (
              <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="lg:hidden"
                    aria-label={t("menu")}
                  >
                    <Menu className="size-5" />
                  </Button>
                </SheetTrigger>
                {/* Nút đóng SheetContent nay tự đạt sàn 44px trong
                    ui/sheet (MOB-03) — không còn vá tại điểm dùng. */}
                <SheetContent
                  side="right"
                  className="w-[85vw] max-w-[320px]"
                >
                  <SheetHeader>
                    <SheetTitle>
                      <Logo />
                    </SheetTitle>
                  </SheetHeader>
                  {/* Ngôn ngữ ở ĐẦU drawer, không ở đáy: dưới lg header ẩn nút
                      ngôn ngữ, và đặt sau danh sách lĩnh vực dài thì nó rơi khỏi
                      màn hình điện thoại — người dùng không tìm thấy. */}
                  <div className="px-4 pb-3">
                    <LocaleToggle />
                  </div>
                  <Separator />
                  {/* Drawer phải cuộn được: danh sách lĩnh vực dài ra theo dữ
                    liệu, màn hình thấp sẽ không đủ chỗ cho cả khối cài đặt.

                    `min-h-0 flex-1` là phần bắt buộc, không phải trang trí.
                    SheetContent là flex column; trong flex column, một con
                    mặc định KHÔNG co được xuống dưới chiều cao nội dung của
                    nó (min-height: auto). Nên chỉ có overflow-y-auto thôi thì
                    nav cao bằng đúng danh sách, tràn khỏi drawer thay vì cuộn
                    — và mọi mục nằm dưới mép màn hình trở thành không với tới
                    được. Trên điện thoại, đó là "Mô hình 3D" và tất cả những
                    gì đứng sau danh sách lĩnh vực. */}
                  <nav className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-4 pb-4">
                    {/* DELTA-C8: ba nhóm gập được (Danh mục / Lộ trình /
                        Công cụ), mặc định chỉ mở nhóm chứa trang hiện
                        tại; mọi hàng chạm đều min-h-11 (44px) và link
                        đúng trang mang aria-current="page". Nhãn nhóm là
                        đích thật ("Danh mục", không phải "Khám phá" —
                        IA-06); nút chevron riêng để gập/mở. */}
                    <div className="flex items-center gap-1">
                      <Link
                        href="/categories"
                        aria-current={ariaCurrent("/categories")}
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                          "flex min-h-11 flex-1 items-center gap-3 rounded-xl px-3 py-2.5 text-base font-medium transition-colors hover:bg-muted",
                          isActive("/categories") &&
                            "bg-muted text-primary-strong",
                        )}
                      >
                        {t("categories")}
                      </Link>
                      <button
                        type="button"
                        aria-expanded={!!openGroups.categories}
                        aria-controls="drawer-categories"
                        aria-label={t("toggleGroup", {
                          name: t("categories"),
                        })}
                        onClick={() => toggleGroup("categories")}
                        className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl hover:bg-muted"
                      >
                        <ChevronDown
                          className={cn(
                            "size-5 transition-transform",
                            openGroups.categories && "rotate-180",
                          )}
                          aria-hidden
                        />
                      </button>
                    </div>
                    {openGroups.categories && (
                      <div
                        id="drawer-categories"
                        className="flex flex-col gap-1"
                      >
                        {categories.map((category) => (
                          <Link
                            key={category.slug}
                            href={`/categories/${category.slug}`}
                            aria-current={ariaCurrent(
                              `/categories/${category.slug}`,
                            )}
                            onClick={() => setMobileOpen(false)}
                            className={cn(
                              "ml-3 flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                              isActive(`/categories/${category.slug}`) &&
                                "bg-muted text-primary-strong",
                            )}
                          >
                            <CategoryIcon
                              name={category.icon}
                              className="size-4"
                            />
                            {categoryName(category)}
                          </Link>
                        ))}
                      </div>
                    )}

                    <Link
                      href="/articles"
                      aria-current={ariaCurrent("/articles")}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-base font-medium transition-colors hover:bg-muted",
                        isActive("/articles") && "bg-muted text-primary-strong",
                      )}
                    >
                      <Newspaper className="size-4" />
                      {t("articles")}
                    </Link>

                    <div className="flex items-center gap-1">
                      <Link
                        href="/series"
                        aria-current={ariaCurrent("/series")}
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                          "flex min-h-11 flex-1 items-center gap-3 rounded-xl px-3 py-2.5 text-base font-medium transition-colors hover:bg-muted",
                          isActive("/series") &&
                            "bg-muted text-primary-strong",
                        )}
                      >
                        <BookOpen className="size-4" />
                        {t("series")}
                      </Link>
                      <button
                        type="button"
                        aria-expanded={!!openGroups.series}
                        aria-controls="drawer-series"
                        aria-label={t("toggleGroup", { name: t("series") })}
                        onClick={() => toggleGroup("series")}
                        className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl hover:bg-muted"
                      >
                        <ChevronDown
                          className={cn(
                            "size-5 transition-transform",
                            openGroups.series && "rotate-180",
                          )}
                          aria-hidden
                        />
                      </button>
                    </div>
                    {openGroups.series && (
                      <div id="drawer-series" className="flex flex-col gap-1">
                        {SERIES_NAV.map((series) => (
                          <Link
                            key={series.slug}
                            href={`/series/${series.slug}`}
                            aria-current={ariaCurrent(
                              `/series/${series.slug}`,
                            )}
                            onClick={() => setMobileOpen(false)}
                            className={cn(
                              "ml-3 flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                              isActive(`/series/${series.slug}`) &&
                                "bg-muted text-primary-strong",
                            )}
                          >
                            <span className="min-w-0 flex-1 leading-snug break-words">
                              {locale === "en" ? series.titleEn : series.title}
                            </span>
                            <span className="shrink-0 text-xs whitespace-nowrap">
                              {t("articleCount", {
                                count: series.articleCount,
                              })}
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}

                    <Link
                      href="/glossary"
                      aria-current={ariaCurrent("/glossary")}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-base font-medium transition-colors hover:bg-muted",
                        isActive("/glossary") && "bg-muted text-primary-strong",
                      )}
                    >
                      <BookOpen className="size-4" />
                      {t("glossary")}
                    </Link>

                    <div className="flex items-center gap-1">
                      <Link
                        href="/tools"
                        aria-current={ariaCurrent("/tools")}
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                          "flex min-h-11 flex-1 items-center gap-3 rounded-xl px-3 py-2.5 text-base font-medium transition-colors hover:bg-muted",
                          isActive("/tools") &&
                            "bg-muted text-primary-strong",
                        )}
                      >
                        {t("allTools")}
                      </Link>
                      <button
                        type="button"
                        aria-expanded={!!openGroups.tools}
                        aria-controls="drawer-tools"
                        aria-label={t("toggleGroup", { name: t("models") })}
                        onClick={() => toggleGroup("tools")}
                        className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl hover:bg-muted"
                      >
                        <ChevronDown
                          className={cn(
                            "size-5 transition-transform",
                            openGroups.tools && "rotate-180",
                          )}
                          aria-hidden
                        />
                      </button>
                    </div>
                    {openGroups.tools && (
                      <div id="drawer-tools" className="flex flex-col gap-1">
                        <Link
                          href={MODELS_VIEW_HREF}
                          onClick={() => setMobileOpen(false)}
                          className="ml-3 flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        >
                          {t("modelsLibrary")}
                        </Link>
                        {/* Cùng bốn nhóm lĩnh vực như dropdown desktop
                            và trang /tools. */}
                        {SITE_TOOLS_BY_FIELD.map((group) => (
                          <div
                            key={group.field}
                            className="flex flex-col gap-1"
                          >
                            <p className="mt-3 ml-3 px-3 text-label font-bold tracking-[0.1em] text-primary-strong uppercase">
                              {t(group.labelKey)}
                            </p>
                            {group.tools.map((item) => (
                              <Link
                                key={item.href}
                                href={item.href}
                                aria-current={ariaCurrent(item.href)}
                                onClick={() => setMobileOpen(false)}
                                className={cn(
                                  "ml-3 flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                                  isActive(item.href) &&
                                    "bg-muted text-primary-strong",
                                )}
                              >
                                <item.icon className="size-4" />
                                {t(item.navKey)}
                              </Link>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}
                  </nav>

                </SheetContent>
              </Sheet>
            )}
          </div>
        </div>
      </header>
    </>
  );
}
