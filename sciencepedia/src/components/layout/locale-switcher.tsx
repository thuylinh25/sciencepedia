"use client";

import { useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, Globe } from "lucide-react";

import { usePathname, useRouter } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const LABEL: Record<Locale, string> = { vi: "Tiếng Việt", en: "English" };
const SHORT: Record<Locale, string> = { vi: "VI", en: "EN" };

function useSwitchLocale() {
  const locale = useLocale() as Locale;
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();

  function switchTo(next: Locale) {
    if (next === locale) return;
    startTransition(() => {
      // usePathname() của next-intl trả về đường dẫn ĐÃ bỏ tiền tố ngôn ngữ và
      // đã thay các segment động bằng giá trị thật, nên chỉ cần đổi locale.
      router.replace(pathname, { locale: next });
    });
  }

  return { locale, pending, switchTo };
}

/**
 * Công tắc hai nút cho menu điện thoại.
 *
 * Bản xổ menu ("🌐 VI") từng nằm ở ĐÁY drawer, sau danh sách lĩnh vực dài:
 * trên điện thoại nó rơi dưới mép màn hình hoặc dưới thanh trình duyệt, và
 * người dùng báo "không thấy chỗ đổi ngôn ngữ". Trong drawer có đủ chỗ cho
 * cả hai lựa chọn hiện tên đầy đủ — một lần chạm, không phải mở menu lồng
 * trong menu.
 */
export function LocaleToggle() {
  const t = useTranslations("common");
  const { locale, pending, switchTo } = useSwitchLocale();

  return (
    <div role="group" aria-label={t("language")} className="flex items-center gap-2">
      <Globe className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <div className="grid flex-1 grid-cols-2 gap-1 rounded-full border bg-muted/40 p-1">
        {routing.locales.map((code) => (
          <button
            key={code}
            type="button"
            disabled={pending}
            aria-pressed={code === locale}
            onClick={() => switchTo(code)}
            className={
              code === locale
                ? "max-lg:min-h-11 min-h-10 rounded-full bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground"
                : "max-lg:min-h-11 min-h-10 rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            }
          >
            {LABEL[code]}
          </button>
        ))}
      </div>
    </div>
  );
}

export function LocaleSwitcher() {
  const t = useTranslations("common");
  const { locale, pending, switchTo } = useSwitchLocale();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {/* Viên thuốc có viền, không còn là nút ghost trơn.

            Ghost nghĩa là không viền không nền, nên nút này trôi tự do cạnh
            avatar — vốn là một hình tròn đặc. Hai thứ cạnh nhau, một cái có
            hình dạng rõ một cái không, đọc ra như avatar là nút còn chữ "VI"
            là nhãn trang trí. Viền mảnh cộng `rounded-full` cho nó đúng một
            hình dạng bấm được, và hình dạng ấy đi cùng bộ với hình tròn của
            avatar thay vì chọi lại.

            `bg-card/50` chứ không nền đặc: header vốn trong suốt có làm mờ
            nền, một khối đặc sẽ thành mảng vá trên đó. */}
        <Button
          variant="ghost"
          size="sm"
          disabled={pending}
          className="gap-1.5 rounded-full border bg-card/50 px-3 transition-colors hover:border-primary/40 hover:bg-card"
          aria-label={t("language")}
        >
          {/* Globe chứ không Languages: icon Languages của lucide vẽ chữ 文
              ghép với A, và trên một site chỉ có tiếng Việt với tiếng Anh thì
              một ký tự Hán ở nút đổi ngôn ngữ khiến người dùng tưởng site có
              thêm ngôn ngữ khác. */}
          <Globe className="size-4" />
          <span className="text-xs font-semibold">{SHORT[locale]}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {routing.locales.map((code) => (
          <DropdownMenuItem key={code} onClick={() => switchTo(code)}>
            <span className="w-6 font-mono text-xs">{SHORT[code]}</span>
            {LABEL[code]}
            {code === locale && <Check className="ml-auto size-4" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Toggle VI/EN gọn trong thanh header dưới `lg` (MOB-08/IA-08): trước
 * đây ngôn ngữ chỉ nằm trong drawer nên bản EN không có tín hiệu nhìn
 * thấy được. Một nút duy nhất hiện cả hai mã, mã đang dùng đậm; chạm
 * là chuyển sang ngôn ngữ còn lại. Drawer vẫn giữ LocaleToggle đầy đủ.
 */
export function LocaleCompact() {
  const t = useTranslations("common");
  const { locale, pending, switchTo } = useSwitchLocale();
  const other: Locale = locale === "vi" ? "en" : "vi";
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => switchTo(other)}
      aria-label={`${t("language")}: ${LABEL[other]}`}
      className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-full border border-white/20 bg-card/50 px-[10px] text-chrome-label outline-none transition-colors hover:border-primary/40 focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:opacity-50"
    >
      <span className={locale === "vi" ? "font-bold" : "text-muted-foreground"}>VI</span>
      <span aria-hidden className="text-muted-foreground">|</span>
      <span className={locale === "en" ? "font-bold" : "text-muted-foreground"}>EN</span>
    </button>
  );
}
