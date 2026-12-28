import { getTranslations } from "next-intl/server";

import type { Locale } from "@/i18n/routing";

/**
 * Video 33 giây của cú thu phóng hai chiều, dựng bằng `video/dual-zoom/`.
 *
 * - `preload="none"` + ảnh chờ: trang này đã nạp cảnh 3D nặng, 12 MB video chỉ
 *   tải khi người xem bấm phát.
 * - Không tự phát: video có tiếng, và tiếng khoá ở giây 20 là một phần nội dung.
 * - Tệp nằm ở `public/video/`, KHÔNG trên R2: ngoại lệ chủ sản phẩm chốt 2026-12-28.
 *   Vì thế không dùng `assetUrl()` — nó trỏ sang R2, nơi không có tệp này.
 * - Mỗi ngôn ngữ một tệp vì chữ nằm trong hình.
 */
export async function DualZoomVideo({ locale }: { locale: Locale }) {
  const t = await getTranslations("zoom.video");
  const name = `/video/dual-zoom-${locale === "en" ? "en" : "vi"}`;

  return (
    <section
      aria-labelledby="dual-zoom-video-heading"
      className="mt-12 grid items-center gap-6 border-t pt-8 md:grid-cols-[minmax(0,1fr)_auto] md:gap-10"
    >
      <div className="max-w-xl">
        <h2
          id="dual-zoom-video-heading"
          className="font-display text-2xl font-bold tracking-tight"
        >
          {t("heading")}
        </h2>
        <p
          id="dual-zoom-video-desc"
          className="mt-2.5 leading-relaxed text-muted-foreground"
        >
          {t("body")}
        </p>
        <p className="mt-3 text-xs text-muted-foreground">{t("credit")}</p>
      </div>
      <video
        controls
        playsInline
        preload="none"
        width={720}
        height={1280}
        poster={`${name}-poster.webp`}
        src={`${name}.mp4`}
        aria-label={t("heading")}
        aria-describedby="dual-zoom-video-desc"
        className="mx-auto aspect-[9/16] h-auto w-full max-w-[320px] rounded-2xl border bg-black"
      />
    </section>
  );
}
