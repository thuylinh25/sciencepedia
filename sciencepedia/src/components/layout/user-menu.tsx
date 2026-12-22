"use client";

import { useSession, signOut } from "next-auth/react";
import { useTranslations } from "next-intl";
import {
  Bookmark,
  LayoutDashboard,
  LogOut,
  User as UserIcon,
  LogIn,
} from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { atLeast } from "@/lib/roles";

function initials(name?: string | null, email?: string | null) {
  const source = name?.trim() || email?.split("@")[0] || "?";
  return source
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function UserMenu() {
  const t = useTranslations("auth");
  const tAdmin = useTranslations("nav");
  const { data: session, status } = useSession();

  if (status === "loading") {
    return <Skeleton className="size-9 rounded-full" />;
  }

  if (!session?.user) {
    return (
      /* "Đăng nhập" là VIÊN THUỐC VÀNG — quyết định của chủ sở hữu
         2026-12-08, đảo ngược brief Bento 2026-12-07: màu nhấn rời khỏi
         "Khám phá" (nay là mục nav chữ thường như "Công cụ") và chuyển
         sang đây, vì đăng nhập mới là hành động header muốn kéo người
         dùng tới. Bộ class dưới đây là ĐÚNG bộ viên thuốc "Khám phá"
         từng mang — cùng màu, bo góc, bóng và hover — để ngôn ngữ thị
         giác của header không đổi, chỉ đổi vật mang màu nhấn.

         Vì có nền riêng tự mang màu chữ (`text-primary-foreground`),
         viên thuốc tự đúng ở mọi trạng thái nền — trên hero tối lẫn
         ngoài hero — nên `UserMenu` không cần biết header đang ở trạng
         thái nào nữa: prop `onDark` đã gỡ cùng đợt này. Đừng quét thêm
         màu mực lên nó từ container: xem bài học ở cụm nút bên phải
         trong `site-header` về nút có nền riêng bị ép chữ trắng. */
      <Link
        href="/login"
        aria-label={t("login")}
        className="ml-1 inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full bg-primary px-[10px] text-chrome-value font-semibold text-primary-foreground shadow-[0_10px_28px_-12px_var(--color-primary)] transition-[background-color,box-shadow] duration-200 outline-none hover:bg-primary/90 focus-visible:ring-[3px] focus-visible:ring-ring/40 sm:px-4 lg:min-h-10"
      >
        {/* MOB-08/IA-08: dưới sm đăng nhập thu thành icon vàng (vẫn viên
            vàng nhận diện được) để trả wordmark + toggle VI/EN vào
            thanh; từ sm trở lại chữ như cũ. */}
        <LogIn aria-hidden className="size-[20px] sm:hidden" />
        <span className="hidden sm:inline">{t("login")}</span>
      </Link>
    );
  }

  const { user } = session;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {/* Vòng sáng quanh avatar, đậm lên khi rê.

            Avatar chữ cái là một đĩa đặc cùng tông với header, nên nó đọc ra
            như một chấm màu chứ không như nút. Vòng sáng tách nó khỏi nền và
            cho nó phản hồi khi rê — thứ mọi nút khác trong header đều có còn
            nó thì không. Dùng `ring` chứ không `border`: viền sẽ ăn vào đường
            kính đĩa và làm hai chữ cái chật lại. */}
        <button
          className="ml-1 rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
          aria-label={t("profile")}
        >
          <Avatar className="ring-2 ring-border transition-[--tw-ring-color] hover:ring-primary/50">
            {user.image && <AvatarImage src={user.image} alt="" />}
            <AvatarFallback>{initials(user.name, user.email)}</AvatarFallback>
          </Avatar>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="normal-case">
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold text-foreground">
              {user.name ?? user.email}
            </span>
            <span className="text-xs font-normal text-muted-foreground">
              {user.email}
            </span>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        <DropdownMenuItem asChild>
          <Link href="/bookmarks">
            <Bookmark /> {t("myBookmarks")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/profile">
            <UserIcon /> {t("profile")}
          </Link>
        </DropdownMenuItem>

        {atLeast(user.role, "EDITOR") && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/admin">
                <LayoutDashboard /> {tAdmin("admin")}
              </Link>
            </DropdownMenuItem>
          </>
        )}

        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={() => signOut({ callbackUrl: "/" })}
        >
          <LogOut /> {t("logout")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
