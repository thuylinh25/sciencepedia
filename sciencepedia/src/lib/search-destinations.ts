import { stripDiacritics } from "@/lib/utils";
import { toRawTokens } from "@/lib/search-query";

/**
 * "Đích tĩnh" cho trang kết quả tìm kiếm: công cụ tương tác và khái niệm
 * thuật ngữ — những thứ công cụ tìm kiếm bài viết không bao giờ trả về
 * (kiểm toán 2026-12-08, C3).
 *
 * Đây là lớp phủ tĩnh, KHÔNG phải một index thứ hai: trang /search lấy danh
 * sách ứng viên có sẵn (registry `SITE_TOOLS` + tiêu đề thuật ngữ từ CSDL)
 * và khớp ngay lúc render bằng hàm thuần này. Khớp không dấu như phần còn
 * lại của tìm kiếm: người gõ "bang tuan hoan" vẫn thấy Bảng tuần hoàn.
 */

export type DestinationCandidate = {
  href: string;
  titleVi: string;
  titleEn?: string | null;
};

function normalize(text: string): string {
  return stripDiacritics(text).toLowerCase();
}

/**
 * Một ứng viên khớp khi MỌI token của truy vấn (đã bỏ từ đệm qua cùng đường
 * ống với tìm kiếm bài viết) xuất hiện trong ít nhất một nhan đề của nó —
 * bản tiếng Việt hoặc tiếng Anh, so không dấu. Yêu cầu mọi token để "bảng
 * tuần hoàn" không kéo theo mọi thứ chứa chữ "bảng"; thứ tự ứng viên giữ
 * nguyên thứ tự đầu vào (registry/ngữ bảng đã có thứ tự có nghĩa).
 */
export function matchDestinations(
  query: string,
  candidates: readonly DestinationCandidate[],
  limit = 8,
): DestinationCandidate[] {
  const tokens = toRawTokens(query).map(normalize);
  if (tokens.length === 0) return [];

  const matched: DestinationCandidate[] = [];
  for (const candidate of candidates) {
    const titles = [candidate.titleVi, candidate.titleEn ?? ""].map(normalize);
    if (tokens.every((token) => titles.some((title) => title.includes(token)))) {
      matched.push(candidate);
      if (matched.length >= limit) break;
    }
  }
  return matched;
}
