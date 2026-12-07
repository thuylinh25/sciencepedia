"use client";

import { useSession, signOut } from "next-auth/react";
import { useTranslations } from "next-intl";
import {
  Bookmark,
  LayoutDashboard,
  LogOut,
  User as UserIcon,
} from "lucide-react";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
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

export function UserMenu({ onDark = false }: { onDark?: boolean }) {
  const t = useTranslations("auth");
  const tAdmin = useTranslations("nav");
  const { data: session, status } = useSession();

  if (status === "loading") {
    return <Skeleton className="size-9 rounded-full" />;
  }

  if (!session?.user) {
    return (
      /* "Đăng nhập" là LINK CHỮ, không còn viên thuốc vàng (brief Bento
         2026-12-07): vàng là màu của hành động chính — viên thuốc "Khám
         phá" ở nav — và hai viên thuốc vàng trên cùng một thanh là hai
         hành động chính tranh nhau. Đăng nhập là lối vào phụ nên nó ngồi
         yên như một mục chữ thường.

         Vì không còn nền riêng để tự mang màu chữ, nó phải mượn đúng luật
         hai trạng thái của header như các mục nav chữ: trên hero tối là
         chữ trắng mờ, ngoài ra là mực mờ của theme. `UserMenu` không tự
         biết header đang ở trạng thái nào nên `site-header` truyền
         `onDark` xuống — khác hẳn nút vàng cũ, vốn tự đúng ở mọi trạng
         thái nên không cần biết. */
      <Link
        href="/login"
        className={cn(
          "ml-1 shrink-0 rounded-sm px-1 py-1 text-sm font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
          onDark
            ? "text-white/80 hover:text-white"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        {t("login")}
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
