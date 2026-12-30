import { stripDiacritics } from "@/lib/utils";
import { hasDiacritics, toRawTokens } from "@/lib/search-query";
import { MICRO_GROUPS, MICRO_MODELS } from "@/lib/micro-world";

/**
 * "Đích tĩnh" cho trang kết quả tìm kiếm: công cụ tương tác, mô hình
 * Thế giới vi mô và khái niệm thuật ngữ — những thứ công cụ tìm kiếm
 * bài viết không bao giờ trả về (kiểm toán 2026-12-08, C3; mô hình vi
 * mô bổ sung theo kiểm toán kiến trúc 2026-12-14, P1-1).
 *
 * Đây là lớp phủ tĩnh, KHÔNG phải một index thứ hai: trang /search lấy danh
 * sách ứng viên có sẵn (registry `SITE_TOOLS` + `MICRO_MODELS` + tiêu đề
 * thuật ngữ từ CSDL) và khớp ngay lúc render bằng hàm thuần này. Khớp
 * không dấu như phần còn lại của tìm kiếm: người gõ "bang tuan hoan" vẫn
 * thấy Bảng tuần hoàn, gõ "te bao" vẫn thấy mô hình tế bào.
 */

export type DestinationCandidate = {
  href: string;
  titleVi: string;
  titleEn?: string | null;
  /**
   * Chữ phụ để khớp ngoài nhan đề (nhóm, kích thước, mô tả ngắn của mô
   * hình). Khớp qua keywords xếp SAU khớp nhan đề: gõ "tế bào" thì mô
   * hình tên có "tế bào" đứng trước mô hình chỉ nhắc tế bào trong mô tả.
   */
  keywordsVi?: string;
  keywordsEn?: string;
};

type Word = { key: string; folded: string };

/**
 * Chữ + dấu không kể vị trí dấu: "Hoả" và "Hỏa" là một từ viết theo hai kiểu
 * chính tả, còn "hố" và "hồ" là hai từ.
 */
const accentKey = (word: string) => [...word.normalize("NFD")].sort().join("");

function toWords(text: string): Word[] {
  return text
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean)
    .map((word) => ({ key: accentKey(word), folded: stripDiacritics(word) }));
}

/**
 * Khớp theo TỪ, không theo chuỗi con: trước 2026-12-30 "hố đen" bỏ dấu thành
 * "ho" + "den", hai mẩu nằm lẫn trong "cho", "đến"… nên gợi ý ra "Tế bào
 * trứng". Cùng tinh thần các tầng ở `search-query.ts`: token có dấu phải đúng
 * dấu; token không dấu khớp bản bỏ dấu, và chỉ được nới tiền tố khi đủ dài.
 */
function tokenMatches(token: string, words: readonly Word[]): boolean {
  if (hasDiacritics(token)) {
    const key = accentKey(token);
    return words.some((word) => word.key === key);
  }
  return words.some(
    (word) =>
      word.folded === token ||
      (token.length >= 3 && word.folded.startsWith(token)),
  );
}

/**
 * Một ứng viên khớp khi MỌI token của truy vấn (đã bỏ từ đệm qua cùng đường
 * ống với tìm kiếm bài viết) xuất hiện trong nhan đề hoặc keywords của nó —
 * bản tiếng Việt hoặc tiếng Anh, theo luật ở `tokenMatches`. Yêu cầu mọi token để "bảng
 * tuần hoàn" không kéo theo mọi thứ chứa chữ "bảng". Thứ tự: khớp nhan đề
 * trước, khớp keywords sau; trong mỗi nhóm giữ thứ tự đầu vào
 * (registry/ngữ bảng đã có thứ tự có nghĩa).
 */
export function matchDestinations(
  query: string,
  candidates: readonly DestinationCandidate[],
  limit = 8,
): DestinationCandidate[] {
  const tokens = toRawTokens(query);
  if (tokens.length === 0) return [];

  const titleMatched: DestinationCandidate[] = [];
  const keywordMatched: DestinationCandidate[] = [];
  for (const candidate of candidates) {
    const titleWords = toWords(`${candidate.titleVi} ${candidate.titleEn ?? ""}`);
    if (tokens.every((token) => tokenMatches(token, titleWords))) {
      titleMatched.push(candidate);
      continue;
    }
    const allWords = [
      ...titleWords,
      ...toWords(`${candidate.keywordsVi ?? ""} ${candidate.keywordsEn ?? ""}`),
    ];
    if (tokens.every((token) => tokenMatches(token, allWords))) {
      keywordMatched.push(candidate);
    }
  }
  return [...titleMatched, ...keywordMatched].slice(0, limit);
}

/**
 * Ứng viên đích tĩnh cho 32 mô hình Thế giới vi mô, suy ra từ
 * `MICRO_MODELS` — mô hình mới tự có mặt trong tìm kiếm, không danh sách
 * chép tay thứ hai. Keywords gồm tên nhóm, kích thước đặc trưng và mô tả
 * ngắn cả hai ngôn ngữ, để "tế bào", "DNA", "ribosome", "quang hợp" đều
 * dẫn tới đúng mô hình dù tên mô hình không chứa chữ đó.
 */
export function microModelDestinations(): DestinationCandidate[] {
  const groupById = new Map(MICRO_GROUPS.map((group) => [group.id, group]));
  return MICRO_MODELS.filter(
    (model) => model.status === "live" && model.href,
  ).map((model) => {
    const group = model.group ? groupById.get(model.group) : undefined;
    return {
      href: model.href as string,
      titleVi: model.name,
      titleEn: model.nameEn,
      keywordsVi: [group?.name, model.scale, model.blurb]
        .filter(Boolean)
        .join(" "),
      keywordsEn: [group?.nameEn, model.scaleEn, model.blurbEn]
        .filter(Boolean)
        .join(" "),
    };
  });
}
