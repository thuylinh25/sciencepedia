"use client";

import { useTranslations } from "next-intl";

import { RouteError } from "@/components/route-error";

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
