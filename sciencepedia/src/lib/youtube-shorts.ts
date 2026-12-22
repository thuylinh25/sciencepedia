/**
 * Shorts của kênh YouTube Sciencepedia hiển thị trên trang chủ
 * (Linh, 22/12/2026: vào website phải thấy các reel này).
 *
 * Nguồn thật: feed RSS công khai của kênh — video hẹn giờ tự xuất
 * hiện khi lên sóng, không cần sửa code. Fetch có cache ISR 1 giờ
 * khớp `revalidate` của trang chủ, không tốn CPU Worker mỗi lượt xem.
 * Feed lỗi/rỗng thì dùng danh sách dự phòng là các video đã đăng thật
 * tại thời điểm viết (kiểm chứng qua feed 22/12/2026).
 */

export const YOUTUBE_CHANNEL_ID = "UCfWMKxYrxJwJypa6kWmGVDw";

export type YoutubeShort = {
  id: string;
  title: string;
  url: string;
  thumbnail: string;
};

const FALLBACK_SHORTS: readonly YoutubeShort[] = [
  { id: "KTb0-k3xFvk", title: "Thuốc đích tiêu diệt ung thư thế nào" },
  { id: "9UrOI4Hx2kk", title: "Xạ trị là gì?" },
  { id: "OZl5oKr6A0E", title: "Ung thư hình thành thế nào?" },
  { id: "OTa2k5JdRlI", title: "Ghép tủy xương diễn ra thế nào?" },
  { id: "ZLeZCqa5uto", title: "Tủy xương tạo máu thế nào?" },
].map((video) => ({
  ...video,
  url: `https://www.youtube.com/shorts/${video.id}`,
  thumbnail: `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`,
}));

function decodeXml(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

/** Tách entry từ feed RSS của kênh; tiêu đề bỏ hậu tố "#Shorts". */
export function parseYoutubeFeed(xml: string, limit = 5): YoutubeShort[] {
  const shorts: YoutubeShort[] = [];
  for (const entry of xml.split("<entry>").slice(1)) {
    const id = entry.match(/<yt:videoId>([\w-]+)<\/yt:videoId>/)?.[1];
    const rawTitle = entry.match(/<title>([^<]+)<\/title>/)?.[1];
    if (!id || !rawTitle) continue;
    const title = decodeXml(rawTitle).replace(/\s*#Shorts\s*$/i, "").trim();
    if (!title) continue;
    shorts.push({
      id,
      title,
      url: `https://www.youtube.com/shorts/${id}`,
      thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    });
    if (shorts.length >= limit) break;
  }
  return shorts;
}

export async function getYoutubeShorts(limit = 5): Promise<YoutubeShort[]> {
  try {
    const response = await fetch(
      `https://www.youtube.com/feeds/videos.xml?channel_id=${YOUTUBE_CHANNEL_ID}`,
      { next: { revalidate: 3600 } },
    );
    if (!response.ok) return [...FALLBACK_SHORTS].slice(0, limit);
    const shorts = parseYoutubeFeed(await response.text(), limit);
    return shorts.length > 0 ? shorts : [...FALLBACK_SHORTS].slice(0, limit);
  } catch {
    return [...FALLBACK_SHORTS].slice(0, limit);
  }
}
