import { getTranslations } from "next-intl/server";
import { ArrowRight, Play } from "lucide-react";

import { Section } from "@/components/page-shell";
import { SectionHeading } from "@/components/section-heading";
import { YOUTUBE_CHANNEL_URL } from "@/lib/seo";
import { getYoutubeVideos } from "@/lib/youtube-videos";

/**
 * Mục video dài của kênh YouTube trên trang chủ (chủ sản phẩm,
 * 2026-12-31: thay cho hàng Shorts). Thẻ bìa ngang bấm mở YouTube —
 * không nhúng player, không autoplay, ảnh bìa lazy nên trang chủ
 * không nặng thêm. Dữ liệu từ feed kênh, tự cập nhật theo ISR.
 */
export async function YoutubeVideos() {
  const t = await getTranslations("home");
  const videos = await getYoutubeVideos(6);

  return (
    <Section>
      <SectionHeading
        title={t("videosTitle")}
        subtitle={t("videosSubtitle")}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {videos.map((video) => (
          <a
            key={video.id}
            href={video.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group overflow-hidden rounded-2xl border border-border bg-card/60 transition hover:-translate-y-1 hover:border-accent/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <div className="relative aspect-video overflow-hidden">
              {/* Ảnh bìa YouTube là khung 4:3 có dải đen trên dưới: cắt
                  giữa theo 16/9 là đúng vùng video. img thường + lazy,
                  không qua bộ tối ưu ảnh để khỏi tốn CPU. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={video.thumbnail}
                alt=""
                width={640}
                height={480}
                loading="lazy"
                className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
              />
              <span className="absolute inset-0 flex items-center justify-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition group-hover:bg-accent group-hover:text-black">
                  <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden />
                </span>
              </span>
            </div>
            {/* Đệm nằm ở thẻ ngoài: `line-clamp` chỉ ẩn phần ngoài hộp, đặt
                đệm trên chính nó thì dòng thứ ba lòi ra trong vùng đệm. */}
            <div className="p-3">
              <p className="line-clamp-2 text-sm font-semibold leading-snug">
                {video.title}
              </p>
            </div>
          </a>
        ))}
      </div>
      <a
        href={`${YOUTUBE_CHANNEL_URL}/videos`}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-5 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent hover:underline"
      >
        {t("videosSeeAll")}
        <ArrowRight className="h-4 w-4" aria-hidden />
      </a>
    </Section>
  );
}
