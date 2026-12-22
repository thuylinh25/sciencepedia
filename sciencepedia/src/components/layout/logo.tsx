import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

/**
 * Dấu hiệu nhận diện: biểu tượng nguyên tử vàng trên nền navy do Linh
 * gửi 22/12/2026 (`public/logo-v2.png`, tên mới phá cache). Cùng hệ
 * với favicon và icon PWA.
 */
export function Logo({
  className,
  tone = "auto",
}: {
  className?: string;
  /**
   * `onDark` dùng khi logo nằm trên nền vũ trụ — hero tràn dưới header. Nền đó
   * tối ở CẢ HAI theme, nên đây không phải là trục light/dark mà là trục "nền
   * phía sau tối hay sáng". Ô vuông thương hiệu không đổi ở cả hai tone.
   */
  tone?: "auto" | "onDark";
}) {
  // useTranslations chạy được ở cả Server lẫn Client Component (next-intl v4);
  // Logo được dùng ở cả hai phía — chân trang (server) và header (client).
  const t = useTranslations("site");

  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- logo tĩnh
          nhỏ, tránh vòng tối ưu ảnh cho asset thương hiệu cố định. */}
      <img
        src="/logo-v2.png"
        alt=""
        width={40}
        height={40}
        className="size-[36px] shrink-0 rounded-[30%] object-cover sm:size-10"
      />
      {/* data-wordmark: header ẩn khối chữ này ở máy hẹp để còn chỗ cho nút
          "Đăng nhập" dạng chữ. Drawer và trang đăng nhập có đủ chỗ nên vẫn hiện
          đầy đủ — vì vậy việc ẩn nằm ở nơi dùng, không nằm ở đây. */}
      <span data-wordmark className="flex min-w-0 flex-col leading-none">
        <span
          className={cn(
            "truncate font-display text-chrome-title font-bold tracking-tight sm:text-xl",
            tone === "onDark" && "text-white",
          )}
        >
          Sciencepedia
        </span>
        {/* Tagline dưới wordmark viết thường, không giãn chữ (Hallmark gate
            67, polish 2026-10-28): ngoại lệ chữ hoa giãn chữ của gate chỉ
            dành cho chính wordmark, không cho dòng mô tả dưới nó. Cỡ 10px
            giữ nguyên vì đây là dòng phụ thuộc wordmark, không phải nhãn
            chức năng. */}
        <span
          className={cn(
            "hidden text-chrome font-medium sm:block",
            tone === "onDark" ? "text-white/70" : "text-muted-foreground",
          )}
        >
          {t("wordmark")}
        </span>
      </span>
    </span>
  );
}
