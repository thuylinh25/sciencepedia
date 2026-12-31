import { getTranslations } from "next-intl/server";
import { Search } from "lucide-react";

import { getPathname } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { Button } from "@/components/ui/button";

/**
 * Ô tìm kiếm trên thanh điều hướng — form thật, KHÔNG mở hộp thoại.
 *
 * ## Vì sao bỏ hộp thoại
 *
 * Bản trước là một nút trông như ô nhập; bấm vào thì bật `SearchCommand` (bảng
 * lệnh ⌘K). Hai vấn đề:
 *
 *  - Người dùng thấy một ô nhập nhưng gõ vào không được — phải bấm, đợi hộp
 *    thoại hiện, rồi mới gõ. Một thứ trông như ô nhập mà không nhận chữ là
 *    lời hứa bị phá ngay ở cú chạm đầu tiên.
 *  - Không chạy khi tắt JavaScript.
 *
 * Nay là `<form method="get">` thật: gõ và Enter đi thẳng tới `/search`.
 *
 * ## Ba ràng buộc kỹ thuật, giữ nguyên từ `SearchHeroForm`
 *
 *  1. Server Component, không hook nào — nên nó nằm trong HTML đầu tiên và
 *     chạy được khi tắt JS. Header là Client Component (framer-motion, state),
 *     nên form này được layout render rồi truyền xuống qua prop.
 *
 *  2. `routing.localePrefix === "always"`, mà thuộc tính `action` của <form>
 *     KHÔNG đi qua `Link` của next-intl nên không được thêm tiền tố ngôn ngữ.
 *     `action="/search"` sẽ dẫn tới 404. `getPathname` sinh đúng đường dẫn.
 *
 *  3. Không đặt `required`: submit rỗng đi tới `/search?q=` và rơi vào
 *     `SearchDeadEnd` — một trạng thái đã thiết kế, không phải lỗi.
 *
 * ## Vì sao nút chữ thay cho nhãn phím tắt
 *
 * Nhãn "Ctrl K" chỉ có nghĩa với người đã biết bảng lệnh tồn tại, và nó chiếm
 * đúng chỗ dễ thấy nhất của ô. Một nút chữ nói được việc phải làm, và trên di
 * động — nơi không có phím tắt nào — nó là thứ duy nhất bấm được. Bảng lệnh
 * ⌘K/Ctrl+K đã khôi phục ở P1-8 như lối tắt bàn phím thuần
 * (`search-command-mount.tsx`), không quay lại dạng nút giả này.
 *
 * Nhãn nút là `search.submit` ("Tìm"), KHÔNG mượn `home.heroSearchCta`
 * ("Khám phá") như bản trước: "Khám phá" đã là tên của menu điều hướng đứng
 * ngay cạnh trong cùng header, và hai hành động khác nhau mang cùng một nhãn
 * là va chạm nhãn (kiểm toán 2026-12-08, M9). "Khám phá" dành cho nút mở đầu
 * hành trình đọc trên hero (`SearchHeroForm`) — cùng lý do ở đó: nút lọc/tìm
 * lại danh sách thì mang nhãn của thao tác tìm.
 *
 * Dùng `primary` (vàng) chứ không `accent` (xanh) trên nền hero tối: vàng là
 * màu duy nhất trong hệ token bật hẳn lên khỏi nền vũ trụ. Không ghi đè màu
 * chữ — `--primary-foreground` đã là màu tối, biến thể mặc định của Button xử
 * lý đúng.
 *
 * ## Vì sao KHÔNG có prop `onDark`
 *
 * Header đổi màu theo vị trí cuộn và theo route, nhưng cả hai thứ đó chỉ biết
 * được ở phía client — còn component này phải là Server Component. Truyền một
 * cờ tĩnh xuống thì nó sai ngay khi người dùng cuộn.
 *
 * Nên ô dùng token trung tính `bg-background` (giao diện tối duy nhất,
 * P1-8): viên thuốc tối nổi trên hero vũ trụ như mọi bề mặt khác.
 */
export async function SearchHeaderForm({ locale }: { locale: Locale }) {
  const ts = await getTranslations({ locale, namespace: "search" });

  return (
    <form
      action={getPathname({ href: "/search", locale })}
      method="get"
      role="search"
      /* Trang /search có hai vùng tìm kiếm (ô này + ô lớn của trang); không
         tên riêng thì trình đọc màn hình liệt kê hai mốc "tìm kiếm" giống hệt. */
      aria-label={ts("quickSearch")}
      /* max-w-[32rem] → max-w-xl (36rem) từ 2026-12-07 (brief Bento đã
         duyệt): ô tìm kiếm quay lại bề ngang lớn để thành phần tử chính
         thứ hai của header, sau viên thuốc "Khám phá". Lượt thu hẹp trước
         (36rem → 32rem) sợ nó đẩy cụm nút bên phải sát mép; nay cụm đó
         nằm trong container `flex-1 min-w-0` và ô là `w-full` theo
         container, nên trần lớn hơn chỉ có tác dụng khi màn hình thật sự
         còn chỗ — ở bề ngang chật ô tự co theo container như cũ. */
      className="hidden w-full max-w-xl sm:block"
    >
      <div className="relative">
        <label htmlFor="header-search" className="sr-only">
          {ts("title")}
        </label>
        {/* `z-10`: `backdrop-blur` của ô nhập tạo ngữ cảnh xếp lớp riêng và
            ô đứng sau icon trong DOM, nên thiếu nó thì ô vẽ đè mất icon. */}
        <Search
          aria-hidden
          className="pointer-events-none absolute start-4 z-10 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <input
          id="header-search"
          type="search"
          name="q"
          autoComplete="off"
          enterKeyHint="search"
          placeholder={ts("placeholder")}
          /* `text-foreground` tường minh: header trên hero đặt `text-white` và
             input kế thừa màu (preflight `color: inherit`) — chữ gõ vào thành
             trắng trên nền trắng. */
          /* Nền KÍNH từ 2026-12-07 (brief Bento): `bg-background/80` +
             `backdrop-blur-glass-md` — trong mờ và mờ nền phía sau, nhưng vẫn là
             token `background` chứ KHÔNG phải `bg-white/x` viết cứng:
             token giữ đúng cặp nền/chữ tương phản của giao diện tối. */
          className="h-11 max-lg:h-12 w-full rounded-full border border-input bg-background/80 text-foreground ps-11 pe-16 xl:pe-24 text-sm shadow-[0_6px_20px_-8px_rgb(0_0_0/0.45)] backdrop-blur-glass-md outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-muted-foreground focus-visible:border-accent focus-visible:shadow-[0_0_0_4px_var(--color-ring)]"
        />
        {/* MOB-06 (audit UX 2026-12-15): dưới `lg` là khổ chạm thật
            (tablet dọc, điện thoại ngang) nên nút phải đạt sàn 44px;
            ô nhập cao theo (h-12) để nút vẫn nằm trong viên thuốc. */}
        {/* `variant="secondary"` chứ không phải nút vàng mặc định.

            Vàng là màu hành động CHÍNH của trang, và ở header nó xuất hiện
            trên mọi màn hình cùng lúc với nút "Đăng nhập" — hai nút vàng cạnh
            nhau thì không nút nào còn là nút chính. Ô tìm kiếm đã có viền, có
            icon và có hiệu ứng focus để nói nó bấm được. */}
        <Button
          type="submit"
          size="sm"
          variant="secondary"
          className="absolute end-1.5 top-1/2 h-9 -translate-y-1/2 rounded-full px-3 text-sm font-semibold max-lg:h-11 max-lg:min-w-11 xl:px-4"
        >
          {/* DESK-02: ở lg ô tìm kiếm bị bóp còn ~260px — nút chữ "Tìm"
              ăn 128px đệm phải nên placeholder bị cắt. Dưới xl nút thu
              thành icon, từ xl trở lại chữ. */}
          <Search aria-hidden className="size-4 xl:hidden" />
          <span className="sr-only xl:not-sr-only">{ts("submit")}</span>
        </Button>
      </div>
    </form>
  );
}
