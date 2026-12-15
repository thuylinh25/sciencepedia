import { getTranslations } from "next-intl/server";
import { Search } from "lucide-react";

import { getPathname } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { Button } from "@/components/ui/button";

/**
 * Ô tìm kiếm lớn trên hero trang chủ (audit P2-1, 2026-12-14).
 *
 * Hero từng chỉ có chữ, không hành động chính nào: người mới không có
 * cửa vào, người biết mình muốn gì phải leo lên ô tìm kiếm ở header.
 * Đây là hành động duy nhất của hero — không hàng nút, không chip lĩnh
 * vực (cả hai đã bị chủ sản phẩm gỡ ở các lượt trước và không quay lại).
 * Thanh hành trình kích thước ngay dưới hero vẫn là CTA khám phá.
 *
 * Ba ràng buộc kỹ thuật:
 *
 *  1. Chạy được khi tắt JS: `<form method="get">` thật, không phải nút
 *     mở hộp thoại. ⌘K (`SearchCommand`) vẫn còn cho người có JS.
 *  2. Nằm trong HTML đầu tiên: trang chủ static/ISR, nên không hook,
 *     không `useSearchParams` — Server Component thuần.
 *  3. `routing.localePrefix === "always"` mà `action` của form không đi
 *     qua `Link` của next-intl, nên phải tự sinh tiền tố bằng
 *     `getPathname` ("/vi/search" | "/en/search"); "/search" trần là 404.
 *
 * Màu: `bg-star` + `text-space-900` bất biến theo theme vì nền hero tối
 * ở cả hai theme; token `bg-card`/`bg-background` sẽ làm ô biến mất ở
 * dark. Không `required`: submit rỗng tới `/search?q=` và rơi vào
 * `SearchDeadEnd` — trạng thái đã thiết kế, không phải lỗi.
 *
 * Sàn chạm: ô cao 56px (64px từ sm), nút gửi 44×44px trên mobile.
 */
export async function SearchHeroForm({ locale }: { locale: Locale }) {
  const t = await getTranslations("home");
  const ts = await getTranslations("search");

  return (
    <form
      action={getPathname({ href: "/search", locale })}
      method="get"
      role="search"
      className="relative w-full max-w-2xl"
    >
      <label htmlFor="home-search" className="sr-only">
        {ts("title")}
      </label>
      <Search
        aria-hidden
        className="pointer-events-none absolute start-5 top-1/2 size-5 -translate-y-1/2 text-space-700/70"
      />
      <input
        id="home-search"
        type="search"
        name="q"
        autoComplete="off"
        enterKeyHint="search"
        placeholder={t("heroSearchPlaceholder")}
        className="h-14 w-full rounded-full border border-transparent bg-star ps-13 pe-16 text-base text-space-900 shadow-[0_10px_34px_-8px_rgb(0_0_0/0.5)] outline-none placeholder:text-space-700/85 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:h-16 sm:ps-14 sm:pe-44 sm:text-lg"
      />
      <Button
        type="submit"
        size="lg"
        aria-label={t("heroSearchCta")}
        className="absolute end-2 top-1/2 size-11 -translate-y-1/2 gap-2 rounded-full p-0 text-base font-semibold sm:h-12 sm:w-auto sm:px-6"
      >
        <Search className="size-5" aria-hidden />
        <span className="hidden sm:inline">{t("heroSearchCta")}</span>
      </Button>
    </form>
  );
}
