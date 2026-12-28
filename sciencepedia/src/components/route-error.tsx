"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { isChunkError, reloadFresh, reloadOnceForChunkError } from "@/lib/chunk-reload";
import { Button } from "@/components/ui/button";

/**
 * Màn hình lỗi route dùng chung (audit P2-6).
 *
 * Trước đây chỉ có một error boundary ở `[locale]/error.tsx`: lỗi ở
 * admin hay một công cụ nặng nổi lên thành màn hình lỗi toàn trang,
 * mất ngữ cảnh (đang ở đâu, quay lại đâu). Nay mỗi khu vực nặng có
 * `error.tsx` riêng nhưng cùng một thân này — logic tự chữa lỗi chunk
 * chỉ được phép có MỘT bản, vì hai bản sao sẽ lệch nhau đúng ở chỗ
 * khó kiểm chứng nhất (sau deploy).
 *
 * `backHref`/`backLabel`: lối thoát theo ngữ cảnh (công cụ → mục lục
 * công cụ, admin → trang quản trị). Không truyền thì chỉ có nút thử
 * lại như boundary gốc.
 */

export function RouteError({
  error,
  reset,
  hint,
  backHref,
  backLabel,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  /** Câu giải thích theo ngữ cảnh, dưới tiêu đề lỗi. */
  hint?: string;
  backHref?: string;
  backLabel?: string;
}) {
  const t = useTranslations("common");
  const [reloading, setReloading] = useState(false);

  useEffect(() => {
    // Trong production hãy đẩy sang Sentry/Axiom thay vì chỉ log ra console
    console.error("[boundary]", error);

    if (reloadOnceForChunkError(error)) setReloading(true);
  }, [error]);

  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <AlertTriangle className="size-12 text-destructive" />
      <h1 className="font-display text-2xl font-bold">
        {reloading ? t("errorReloading") : t("error")}
      </h1>

      {!reloading && hint && (
        <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
          {hint}
        </p>
      )}

      {!reloading && (
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button
            onClick={() =>
              isChunkError(error) ? reloadFresh() : reset()
            }
          >
            {t("retry")}
          </Button>
          {backHref && backLabel && (
            <Button asChild variant="outline">
              <Link href={backHref}>{backLabel}</Link>
            </Button>
          )}
        </div>
      )}

      {/* Chi tiết kỹ thuật, gập lại.

          Trên điện thoại không có devtools, nên khi lỗi chỉ xảy ra ở đó thì
          màn hình này là kênh DUY NHẤT đưa được thông tin về. Bản trước chỉ in
          `digest` — mà digest chỉ tồn tại với lỗi phía server, đúng nửa không
          xảy ra trên máy người dùng. Một ảnh chụp màn hình báo "Đã có lỗi xảy
          ra" không kèm gì khác thì không chẩn đoán được gì, và đã mất một lượt
          hỏi đi hỏi lại vì thế.

          Gập lại vì người đọc bình thường không cần nó; ai đang báo lỗi thì mở
          ra chụp một tấm là đủ. */}
      <details className="group mt-2 max-w-full">
        <summary className="flex min-h-11 cursor-pointer list-none items-center text-xs text-muted-foreground underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">
          {t("errorDetails")}
        </summary>
        <p className="mt-2 max-w-xl font-mono text-xs leading-relaxed break-words text-muted-foreground">
          {error.name}: {error.message}
          {error.digest && (
            <>
              <br />
              digest {error.digest}
            </>
          )}
        </p>
      </details>
    </div>
  );
}
