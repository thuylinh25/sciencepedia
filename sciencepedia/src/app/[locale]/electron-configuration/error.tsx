"use client";

import { useTranslations } from "next-intl";

import { RouteError } from "@/components/route-error";

/** Lỗi cấp route cho công cụ nặng (audit P2-6): giữ ngữ cảnh công cụ,
 *  lối thoát về mục lục thay màn hình lỗi toàn trang. */
export default function ToolError(props: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("common");
  return (
    <RouteError
      {...props}
      hint={t("toolErrorHint")}
      backHref="/tools"
      backLabel={t("backToTools")}
    />
  );
}
