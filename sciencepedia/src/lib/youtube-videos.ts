/**
 * Video dài của kênh YouTube Sciencepedia trên trang chủ (chủ sản phẩm,
 * 2026-12-31: thay các Shorts bằng video dài).
 *
 * Feed `channel_id` trộn Shorts với video dài mà không ghi loại nào là loại
 * nào. YouTube tự giữ một danh sách phát chỉ gồm video dài cho mỗi kênh, mã là
 * mã kênh đổi `UC` thành `UULF` — đọc feed của danh sách ấy.
 *
 * Fetch có cache ISR 1 giờ khớp `revalidate` của trang chủ. Feed của YouTube
 * hay trả 503 từng đợt; khi đó dùng danh sách dự phòng gồm các video dài có
 * thật trên kênh ngày 2026-12-31.
 */

const YOUTUBE_CHANNEL_ID = "UCfWMKxYrxJwJypa6kWmGVDw";
export const LONG_VIDEOS_PLAYLIST_ID = YOUTUBE_CHANNEL_ID.replace(/^UC/, "UULF");

export type YoutubeVideo = {
  id: string;
  title: string;
  url: string;
  thumbnail: string;
};

const toVideo = (id: string, title: string): YoutubeVideo => ({
  id,
  title,
  url: `https://www.youtube.com/watch?v=${id}`,
  thumbnail: `https://i.ytimg.com/vi/${id}/sddefault.jpg`,
});

const FALLBACK_VIDEOS: readonly YoutubeVideo[] = [
  toVideo("5U1adqFcH2k", "CAR-T, VACCINE UNG THƯ VÀ Y HỌC CÁ THỂ HÓA: TƯƠNG LAI ĐIỀU TRỊ UNG THƯ"),
  toVideo("ex8BDlVR5WI", "Hóa Trị Xạ Trị Điều Trị Đích Hoạt Động Thế Nào?"),
  toVideo("RjcWAq8XtDs", "Ung Thư Ruột Già Vì Sao Lại Di Căn Tới Gan?"),
  toVideo("9fsqBMK8h8o", "UNG THƯ TRỐN THOÁT HỆ MIỄN DỊCH NHƯ THẾ NÀO?"),
  toVideo("hxBTgJxE9O4", "GHÉP TỦY XƯƠNG DIỄN RA NHƯ THẾ NÀO? | Hành Trình Tái Thiết Hệ Tạo Máu"),
  toVideo("Qeb6V0Ul3Jw", "120 Ngày Của Một Hồng Cầu: Không Nhân, Không Ti Thể, Vẫn Chạy Khắp Cơ Thể"),
];

function decodeXml(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

/** Tách các video từ feed RSS của YouTube, mới nhất trước. */
export function parseYoutubeFeed(xml: string, limit = 6): YoutubeVideo[] {
  const videos: YoutubeVideo[] = [];
  for (const entry of xml.split("<entry>").slice(1)) {
    const id = entry.match(/<yt:videoId>([\w-]+)<\/yt:videoId>/)?.[1];
    const title = decodeXml(entry.match(/<title>([^<]+)<\/title>/)?.[1] ?? "").trim();
    if (!id || !title) continue;
    videos.push(toVideo(id, title));
    if (videos.length >= limit) break;
  }
  return videos;
}

export async function getYoutubeVideos(limit = 6): Promise<YoutubeVideo[]> {
  const fallback = FALLBACK_VIDEOS.slice(0, limit);
  try {
    const response = await fetch(
      `https://www.youtube.com/feeds/videos.xml?playlist_id=${LONG_VIDEOS_PLAYLIST_ID}`,
      { next: { revalidate: 3600 } },
    );
    if (!response.ok) return fallback;
    const videos = parseYoutubeFeed(await response.text(), limit);
    return videos.length > 0 ? videos : fallback;
  } catch {
    return fallback;
  }
}
