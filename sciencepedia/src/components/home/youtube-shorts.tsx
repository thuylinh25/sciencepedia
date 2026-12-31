import { getTranslations } from "next-intl/server";
import { ArrowRight, Play } from "lucide-react";

import { Section } from "@/components/page-shell";
import { SectionHeading } from "@/components/section-heading";
import { YOUTUBE_CHANNEL_URL } from "@/lib/seo";
import { getYoutubeShorts } from "@/lib/youtube-shorts";

/**
 * Mục reel/Shorts YouTube trên trang chủ (Linh, 22/12/2026): vào
 * website phải thấy các reel của kênh. Thẻ bìa dọc bấm mở YouTube —
 * không nhúng player, không autoplay, ảnh bìa lazy nên trang chủ
 * không nặng thêm. Dữ liệu từ feed kênh, tự cập nhật theo ISR.
 */
export async function YoutubeShorts() {
  const t = await getTranslations("home");
  const shorts = await getYoutubeShorts(5);
  if (shorts.length === 0) return null;

  return (
    <Section>
      <SectionHeading
        title={t("shortsTitle")}
        subtitle={t("shortsSubtitle")}
      />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {shorts.map((short) => (
          <a
            key={short.id}
            href={short.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group overflow-hidden rounded-2xl border border-border bg-card/60 transition hover:-translate-y-1 hover:border-accent/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <div className="relative aspect-[9/16] overflow-hidden">
              {/* Ảnh bìa YouTube (hqdefault 4:3, khung dọc nằm giữa):
                  cắt giữa theo 9/16 là đúng vùng video. img thường +
                  lazy, không qua bộ tối ưu ảnh để khỏi tốn CPU. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={short.thumbnail}
                alt=""
                width={480}
                height={360}
                loading="lazy"
                className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
              />
              <span className="absolute inset-0 flex items-center justify-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition group-hover:bg-accent group-hover:text-black">
                  <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden />
                </span>
              </span>
              <span className="absolute left-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-chrome font-semibold text-white backdrop-blur-sm">
                Shorts
              </span>
            </div>
            {/* Đệm nằm ở thẻ ngoài: `line-clamp` chỉ ẩn phần ngoài hộp, đặt
                đệm trên chính nó thì dòng thứ ba lòi ra trong vùng đệm. */}
            <div className="p-3">
              <p className="line-clamp-2 text-sm font-semibold leading-snug">
                {short.title}
              </p>
            </div>
          </a>
        ))}
      </div>
      <a
        href={`${YOUTUBE_CHANNEL_URL}/shorts`}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-5 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent hover:underline"
      >
        {t("shortsSeeAll")}
        <ArrowRight className="h-4 w-4" aria-hidden />
      </a>
    </Section>
  );
}
