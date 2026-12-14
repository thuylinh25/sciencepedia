"use client";

import { useTranslations } from "next-intl";

import { RouteError } from "@/components/route-error";

/** Lỗi cấp route cho khu quản trị (audit P2-6): lỗi một trang admin
 *  không còn nổi thành màn hình lỗi toàn site; thanh bên vẫn ở lại. */
export default function AdminError(props: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("common");
  return (
    <RouteError
      {...props}
      hint={t("adminErrorHint")}
      backHref="/admin"
      backLabel={t("back")}
    />
  );
}
