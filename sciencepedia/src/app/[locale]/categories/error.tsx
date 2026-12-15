"use client";

import { useTranslations } from "next-intl";

import { RouteError } from "@/components/route-error";

/** Lỗi cấp route cho họ nội dung (IA-15, audit UX 2026-12-15): giữ ngữ
 *  cảnh danh sách đang đọc, lối thoát về đúng họ thay màn hình lỗi gốc. */
export default function ContentError(props: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("common");
  return (
    <RouteError
      {...props}
      hint={t("contentErrorHint")}
      backHref="/categories"
      backLabel={t("backToCategories")}
    />
  );
}
