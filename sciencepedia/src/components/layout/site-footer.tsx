import { getLocale, getTranslations } from "next-intl/server";
import {
  BookOpen,
  Facebook,
  FileText,
  FlaskConical,
  Mail,
  Send,
  Settings,
} from "lucide-react";

import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getNavigationCategories } from "@/server/queries";
import { CONTACT_EMAIL, FACEBOOK_PAGE_URL } from "@/lib/seo";
import { SITE_TOOLS } from "@/lib/site-tools";
import { Logo } from "@/components/layout/logo";
import { Separator } from "@/components/ui/separator";

/**
 * Địa chỉ liên hệ, viết một chỗ để dòng chữ và link `mailto:` không lệch nhau.
 *
 * Hộp thư CÓ THẬT, do chủ dự án cung cấp. Giá trị trước đó
 * (`contact@sciencepedia.vn`) là địa chỉ tôi tự đặt ra và không ai nhận thư —
 * một địa chỉ như thế in ra footer còn tệ hơn không in gì, vì người đọc bỏ
 * công viết rồi im lặng.
 *
 * Dùng Gmail chứ không phải địa chỉ theo tên miền riêng là lựa chọn có ý thức
 * trong giai đoạn này: một hộp thư đọc được ngay hơn hẳn một địa chỉ đẹp mà
 * chưa cấu hình xong. Đổi sang tên miền riêng thì sửa đúng dòng dưới đây.
 */
/* Địa chỉ này nay sống trong `@/lib/seo` vì hai trang pháp lý cũng in nó. */

export async function SiteFooter() {
  const t = await getTranslations("footer");
  const tNav = await getTranslations("nav");
  const locale = (await getLocale()) as Locale;
  const year = new Date().getFullYear();

  // Cùng lý do như thanh điều hướng: danh sách ghim cứng bỏ sót lĩnh vực mới.
  // Cùng query với thanh điều hướng — footer nằm trong layout chung, xem
  // `getNavigationCategories` về vì sao nó không được phụ thuộc bài viết.
  let categories: { slug: string; name: string; nameEn: string }[] = [];
  try {
    categories = await getNavigationCategories();
  } catch (error) {
    console.warn("[footer] không nạp được danh mục:", (error as Error).message);
  }

  /**
   * Ba cột liên kết, mỗi cột trả lời một câu hỏi khác nhau.
   *
   * Bản trước dồn cả lĩnh vực, bốn mô hình 3D và trợ lý AI vào một cột dài
   * mười mục — mắt đọc thành một danh sách phẳng không có thứ bậc.
   *
   * Lượt này tách tiếp một bậc nữa: "Khám phá" giữ ba lối vào toàn kho, còn
   * các lĩnh vực xuống thành một nhóm RIÊNG có tiêu đề. Mười mục liền nhau
   * dưới một tiêu đề đọc ra như bức tường chữ; ba mục rồi năm mục dưới hai
   * tiêu đề thì mắt lướt được.
   *
   * Cột "Tài nguyên" (RSS · API · Nguồn dữ liệu · Roadmap · GitHub) đã được
   * cân nhắc và **bỏ hẳn**: cả năm đều chưa tồn tại, dựng cột đó là dựng năm
   * link chết. Thêm lại từng mục khi có thật.
   */
  const explore = [
    { href: "/articles", label: tNav("articles") },
    { href: "/categories", label: tNav("categories") },
    { href: "/tags", label: t("topics") },
  ];

  const fields = categories.map((category) => ({
    href: `/categories/${category.slug}`,
    label: locale === "en" ? category.nameEn : category.name,
  }));

  /*
   * Công cụ mang icon, ba cột kia thì không.
   *
   * Đây là chỗ Sciencepedia khác một trang blog khoa học, nên nó được ưu tiên
   * thị giác — nhưng ưu tiên bằng ICON chứ không bằng cỡ chữ hay màu: cỡ chữ
   * khác nhau giữa các cột làm hàng chữ so le, còn màu thì phá bảng màu hiện
   * tại. Icon thêm một tầng nhận diện mà không đụng tới hai thứ đó.
   */
  /* Danh sách nằm ở `@/lib/site-tools` vì trang Hồ sơ cũng đếm nó — xem chú
     thích `INTERACTIVE_TOOL_COUNT` ở đó. */
  const tools = SITE_TOOLS.map((tool) => ({
    href: tool.href,
    label: tNav(tool.navKey),
    icon: tool.icon,
  }));

  const legal = [
    // Không còn "Về Sciencepedia": trang /about đã xoá theo yêu cầu chủ sản
    // phẩm (2026-10-03).
    { href: "/privacy", label: t("privacy") },
    { href: "/terms", label: t("terms") },
    { href: "/contact", label: t("contact") },
  ] as const;

  /* Không có mũi tên cuối hàng (đã bỏ theo yêu cầu, 2026-09-28): bốn cột
     nằm trong footer, vốn đã được đọc là danh sách liên kết; mũi tên lặp lại
     ở mọi hàng thành nhiễu thị giác. Dấu hiệu hover là đổi màu chữ. Không
     thêm gạch chân — nó kéo chiều cao dòng lệch khỏi lưới. */
  const linkClass =
    "flex min-h-10 items-center gap-4 py-1.5 text-sm leading-6 text-muted-foreground transition-colors hover:text-primary-strong";

  /* Icon đứng trước tiêu đề cột.

     Bốn tiêu đề trông rất giống nhau, nên mắt phải đọc HẾT chữ mới phân biệt
     được cột. Một hình ở đầu mỗi tiêu đề cho người quay lại nhận ra cột mình
     cần trước khi đọc. Cùng lý do đã cho cột "Công cụ" icon riêng từng mục.

     Tiêu đề viết thường như câu, cỡ 14px (Hallmark gate 67, polish
     2026-10-28): bản cũ là chữ hoa 12px giãn ký tự — mẫu nhãn “generated”.
     Chuỗi trong messages vốn đã viết thường đúng dạng này, CSS cũ tự biến
     chúng thành chữ hoa. */
  const headingClass =
    "flex items-center gap-2 text-sm font-semibold text-foreground/80";

  const headingIconClass = "size-4 shrink-0 text-primary-strong/70";

  return (
    /* Lề trên 96px → 56px (72px từ sm).

       96px là khoảng thở hợp lý sau một bài dài, nhưng nó là một con số CỐ
       ĐỊNH áp cho mọi trang, kể cả những trang có nội dung ngắn. Trên trang
       quản trị Người dùng — một bảng vài dòng — 96px lề cộng 40px padding của
       khung thành gần 140px đen trước dải số liệu, và người xem đọc nó là
       "trang bị thiếu nội dung" chứ không phải "bố cục thoáng".

       56px vẫn tách được footer khỏi nội dung (nó còn có thêm đường viền trên
       và nền khác màu để làm việc đó), mà không tạo ra lỗ hổng trên trang
       ngắn. Nới lại ở sm trở lên vì màn hình rộng chịu được khoảng trống
       lớn hơn trước khi nó đọc ra là thiếu sót. */
    <footer className="mt-14 border-t bg-muted/30 sm:mt-18">
      {/* Dải số liệu kho KHÔNG còn ở đây.

          Nó từng hiện cho mọi người, rồi bị thu về chỉ quản trị, và giờ rời
          footer hẳn sang trang Hồ sơ (`LibraryStats`). Lý do là cùng một lý do
          đã thu hẹp nó hai lần trước: con số kho là thông tin vận hành của
          người quản trị, mà footer thì đứng dưới mọi trang — kể cả những trang
          mà một dải số liệu không liên quan gì tới thứ người đọc vừa đọc.
          Trang Hồ sơ là chỗ duy nhất người xem đang chủ động nhìn vào tài
          khoản của chính mình, nên số liệu vận hành đứng ở đó mới đúng ngữ
          cảnh. */}

      {/* gap-10 → gap-x-12 gap-y-12: cột thưa hơn chừng 20% theo yêu cầu, và
          khoảng cách dọc bằng khoảng cách ngang để lưới không lệch nhịp khi
          xuống hai hàng trên tablet. */}
      <div className="container-page py-14">
        <div className="grid gap-x-12 gap-y-12 sm:grid-cols-2 lg:grid-cols-6">
          <div className="md:col-span-2">
            {/* Logo lớn hơn chừng 12% bằng `scale-110` gắn gốc trái.

                `w-fit` là bắt buộc, không phải để cho gọn: khối này mặc định
                rộng bằng cả cột, nên `scale-110` kéo mép phải của HỘP VẼ ra
                thêm 10% bề rộng cột — đo được 15px tràn ngang trên khung
                390px, tức trang cuộn ngang được. Thu về đúng bề rộng logo thì
                phần phóng thêm chỉ là 10% của logo.

                Dùng transform chứ không sửa component Logo: nó còn dùng ở
                header và trong drawer, nơi kích thước hiện tại đã đúng. Phóng
                tại chỗ dùng thì chỉ chỗ này đổi. */}
            <div className="w-fit origin-left scale-110">
              <Logo />
            </div>

            {/* 15px và giới hạn 34rem. Cỡ cũ 14px với `max-w-sm` (24rem) cho
                dòng quá ngắn, nên đoạn mô tả vỡ thành nhiều dòng cụt. */}
            <p className="mt-6 max-w-[34rem] text-[15px] leading-relaxed text-muted-foreground">
              {t("aboutText")}
            </p>

            {/* Địa chỉ email hiện THÀNH CHỮ, không phải một icon phong bì.

                Bản trước chỉ có icon: người xem phải đoán nó là email, rồi bấm
                vào mới biết địa chỉ — mà trên di động cú bấm ấy mở thẳng ứng
                dụng thư, nên họ không bao giờ đọc được địa chỉ để chép đi nơi
                khác. Một dòng liên hệ có thật là thứ phân biệt một tổ chức với
                một trang cá nhân. */}
            {/* Đường kẻ trên khối liên hệ.

                Khối này là thứ DUY NHẤT trong cột trái mời người ta làm một
                việc, nhưng nó đứng ngay sau đoạn mô tả nên đọc liền thành một
                mạch. Một đường kẻ mảnh tách nó ra mà không cần thêm khoảng
                trống — cột trái đã cao bằng bốn cột liên kết bên phải, nới
                thêm nữa là footer dài hơn nội dung nó đỡ. */}
            <div className="mt-8 border-t pt-6">
              <div className="flex items-center gap-3">
                {/* Huy hiệu tròn: cột trái không có icon nào khác, nên tiêu đề
                    "LIÊN HỆ" trơ ra so với bốn tiêu đề cột bên phải vốn đã có
                    hình. Đây là thứ kéo nó về cùng một ngôn ngữ thị giác. */}
                <span
                  aria-hidden
                  className="flex size-10 shrink-0 items-center justify-center rounded-full border bg-card/50 text-primary-strong"
                >
                  <Send className="size-4" />
                </span>
                <p className={headingClass}>{t("contactTitle")}</p>
              </div>

              {/* Hai viên liên hệ: chuyển động liệt kê tường minh, không
                  `transition-all` (gate 10a), và hover dùng bóng có lệch
                  `shadow-md` thay cho quầng phát sáng `0_0_18px` không lệch
                  (gate 29) — cả hai sửa ở lượt Hallmark polish 2026-10-28. */}
              <div className="mt-3 flex flex-wrap gap-2">
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="inline-flex min-h-10 items-center gap-2.5 rounded-full border px-4 py-2 text-sm font-medium transition-[border-color,color,box-shadow] hover:border-accent hover:text-accent hover:shadow-md"
                >
                  <Mail className="size-4" aria-hidden />
                  {CONTACT_EMAIL}
                </a>

                {/* Nút theo dõi fanpage đứng CÙNG khối liên hệ, cùng dạng viên
                    với nút email: khối này là chỗ duy nhất ở footer mời người
                    đọc làm một việc, và theo dõi trang là việc thứ hai thuộc
                    cùng loại đó — kênh để quay lại hằng ngày, cạnh kênh để
                    viết thư khi cần. Không dựng mục "Mạng xã hội" riêng cho
                    một liên kết duy nhất; có kênh thứ hai thật thì mới tách. */}
                <a
                  href={FACEBOOK_PAGE_URL}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex min-h-10 items-center gap-2.5 rounded-full border px-4 py-2 text-sm font-medium transition-[border-color,color,box-shadow] hover:border-accent hover:text-accent hover:shadow-md"
                >
                  <Facebook className="size-4" aria-hidden />
                  {t("followFacebook")}
                </a>
              </div>
            </div>
          </div>

          <nav aria-label={t("explore")}>
            <h2 className={headingClass}>
              <BookOpen aria-hidden className={headingIconClass} />
              {t("explore")}
            </h2>
            <ul className="mt-4 space-y-1">
              {explore.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={linkClass}>
                    <span>{item.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* "Các lĩnh vực" là cột RIÊNG, ngang hàng với "Khám phá".

              Bản trước đặt nó làm tiêu đề thứ hai BÊN TRONG cột Khám phá, và
              ở đó nó đọc ra như một mục con — trong khi lĩnh vực là trục phân
              loại chính của cả kho, ngang vai với "Bài viết" và "Danh mục"
              chứ không nằm dưới chúng. */}
          {fields.length > 0 && (
            <nav aria-label={t("fields")}>
              <h2 className={headingClass}>
                <FlaskConical aria-hidden className={headingIconClass} />
                {t("fields")}
              </h2>
              <ul className="mt-4 space-y-1">
                {fields.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className={linkClass}>
                      <span>{item.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          )}

          <nav aria-label={t("tools")}>
            <h2 className={headingClass}>
              <Settings aria-hidden className={headingIconClass} />
              {t("tools")}
            </h2>
            <ul className="mt-4 space-y-1">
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
            </ul>
          </nav>

          <nav aria-label={t("legal")}>
            <h2 className={headingClass}>
              <FileText aria-hidden className={headingIconClass} />
              {t("legal")}
            </h2>
            <ul className="mt-4 space-y-1">
              {legal.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={linkClass}>
                    <span>{item.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <Separator className="my-10" />

        {/* Bản quyền tách LÀM HAI khối, và đó là một đính chính chứ không phải
            chuyện bố cục.

            Dòng cũ — "© 2026 Sciencepedia. Nội dung phát hành theo giấy phép
            CC BY-SA 4.0." — đọc ra là TOÀN BỘ trang thuộc CC BY-SA. Không
            đúng: ảnh NASA/ESA thuộc phạm vi công cộng, vài ảnh khác là CC BY
            với điều kiện ghi công riêng, và mã nguồn giao diện không nằm dưới
            giấy phép nội dung nào cả. Một lời tuyên bố giấy phép quá rộng vừa
            sai vừa nguy hiểm: người đọc tin nó rồi dùng lại một bức ảnh theo
            điều kiện không áp dụng cho bức ảnh đó.

            Khối thứ hai vì thế KHÔNG tuyên bố giấy phép. Nó chỉ kê nguồn, và
            giấy phép thật được ghi cạnh từng ảnh trên trang nội dung.

            "All rights reserved." đã được thêm rồi GỠ, cùng ngày. Nó hỏng theo
            đúng cách dòng CC BY-SA cũ hỏng, chỉ ngược chiều: thay vì cho đi
            quyền không có, nó giành quyền không có. Ngay bên dưới nó là danh
            sách nguồn gồm ảnh NASA/ESA thuộc phạm vi công cộng và ảnh Wikimedia
            theo CC BY-SA — không thứ nào Sciencepedia giữ bản quyền được.

            Rút ra: chân trang KHÔNG phải chỗ tuyên bố quyền, theo cả hai
            chiều. Dấu © cho biết ai vận hành trang; điều kiện dùng lại nằm ở
            trang Điều khoản và ở dòng ghi công cạnh từng ảnh, nơi chúng đúng
            cho từng thứ một. Lần sau muốn thêm một câu quyền vào đây, sửa hai
            chỗ kia trước.

            Danh sách nguồn lưu thành MỘT chuỗi ngăn bằng dấu phẩy rồi dựng dấu
            chấm tròn ở đây, không nhét "•" thẳng vào tệp ngôn ngữ. Hai lý do:
            dấu phân cách là việc của giao diện chứ không phải của bản dịch, và
            trình đọc màn hình gặp một chuỗi đầy "•" sẽ đọc ra sáu lần "bullet"
            — nên dấu chấm mang `aria-hidden` và danh sách là `<ul>` thật. */}
        {/* Không hạ opacity: `muted-foreground` ở 12px vừa đủ 4.5:1, bớt 15% là rơi xuống 3.9:1. */}
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>{t("copyright", { year })}</p>

          <div className="max-w-3xl">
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
      </div>
    </footer>
  );
}
