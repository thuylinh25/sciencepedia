import { stripDiacritics } from "@/lib/utils";
import { cleanQuery } from "@/lib/query-text";

/**
 * Dựng truy vấn cho full-text search Postgres — tách khỏi
 * `search-postgres.ts` (module đó mang `server-only` + Prisma nên không nạp
 * được trong test) để phần dựng chuỗi truy vấn kiểm thử được như logic thuần.
 */

/**
 * Chuyển câu người dùng gõ thành token KHÔNG DẤU — dạng dùng để khớp với cột
 * `searchVector` (vốn cũng dựng từ văn bản đã bỏ dấu).
 *
 * Không dùng `websearch_to_tsquery` với chuỗi thô: nó hiểu cả toán tử OR/-/""
 * mà người dùng không có ý dùng, và một từ sai chính tả sẽ làm rỗng kết quả vì
 * mọi từ được AND với nhau. Ở đây tự dựng truy vấn OR có tiền tố (`:*`) để
 * "vu tru" khớp cả "vũ trụ" lẫn "vũ trụ học".
 *
 * Bỏ dấu bằng chính hàm dùng cho cột searchVector, nếu không hai bên lệch nhau.
 */
export function toTokens(input: string): string[] {
  // cleanQuery bỏ từ đệm/ra lệnh. Bắt buộc ở đây vì Postgres AND toàn bộ các
  // từ — chỉ một từ đệm như "tra loi ngan" là đủ làm rỗng kết quả.
  return stripDiacritics(cleanQuery(input))
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((token) => token.length >= 2)
    // Giới hạn 12 từ: dài hơn chỉ làm chậm mà không tăng chất lượng
    .slice(0, 12);
}

/**
 * Token GIỮ NGUYÊN DẤU — cùng đường ống với `toTokens`, chỉ khác là không bỏ
 * dấu. Dùng cho truy vấn headline (xem `buildHeadlineQuery`).
 */
export function toRawTokens(input: string): string[] {
  return cleanQuery(input)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((token) => token.length >= 2)
    .slice(0, 12);
}

/**
 * Dựng hai biến thể tsquery, dùng theo thứ tự:
 *
 *   AND (`&`) — chính xác: mọi từ phải xuất hiện. "gut & microbiome"
 *   OR  (`|`) — phủ rộng : chỉ cần một từ. Dùng khi AND không ra gì.
 *
 * Vì sao cần cả hai: chỉ dùng OR thì "vu tru" khớp 17/17 bài (bất kỳ bài nào
 * có "vu" hoặc "tru"), làm số kết quả vô nghĩa. Chỉ dùng AND thì một từ gõ sai
 * hoặc một từ đệm còn sót lại sẽ làm rỗng toàn bộ.
 *
 * `:*` cho khớp tiền tố, nhờ đó "vu tru" khớp cả "vu tru hoc".
 */
export function toTsQueries(input: string): { and: string; or: string } | null {
  const tokens = toTokens(input);
  if (tokens.length === 0) return null;

  const prefixed = tokens.map((token) => `${token}:*`);
  return { and: prefixed.join(" & "), or: prefixed.join(" | ") };
}

/**
 * Tsquery riêng cho `ts_headline` — mang CẢ hai dạng của mỗi token: có dấu
 * (như người dùng gõ) và không dấu.
 *
 * Vì sao cần: headline nay chạy trên văn bản gốc CÓ DẤU (sửa kiểm toán
 * 2026-12-08, C2 — bản cũ chạy trên văn bản đã bỏ dấu nên trích đoạn mất hết
 * dấu tiếng Việt). Nhưng `ts_headline` khớp theo lexeme của cấu hình
 * 'simple' — lexeme giữ dấu — nên tsquery không dấu ("te:*") không bao giờ
 * khớp từ có dấu ("tế") trong văn bản: mất toàn bộ <mark>. Đưa cả hai dạng
 * vào một tsquery OR thì:
 *   - người gõ có dấu → dạng có dấu khớp, highlight đúng từ gốc;
 *   - người gõ không dấu → không dạng nào khớp lexeme có dấu, headline rơi
 *     về đầu đoạn (vẫn nguyên dấu, nguyên từ) thay vì hiện chữ mất dấu.
 *
 * OR chứ không AND: headline chỉ cần tập từ ứng viên để chọn đoạn và bọc
 * <mark>; thứ hạng kết quả do tsquery khớp chính (AND/OR ở `toTsQueries`)
 * quyết định, không phải headline.
 */
export function buildHeadlineQuery(input: string): string | null {
  const raw = toRawTokens(input);
  const unaccented = toTokens(input);
  if (raw.length === 0 && unaccented.length === 0) return null;

  const terms = new Set<string>();
  for (const token of raw) terms.add(`${token}:*`);
  for (const token of unaccented) terms.add(`${token}:*`);
  return [...terms].join(" | ");
}

/** Hit tối thiểu cho bước ưu tiên ngôn ngữ (M3) — chỉ cần hai trường này. */
export type LocaleMatchHit = {
  matchedLocales: ("vi" | "en")[];
  otherLanguageOnly: boolean;
};

/**
 * Gắn cờ + ưu tiên ngôn ngữ đang xem (kiểm toán 2026-12-08, M3).
 *
 * Hit "chỉ khớp ngôn ngữ khác" = có khớp ở title/summary của ngôn ngữ
 * còn lại nhưng không khớp ở ngôn ngữ đang xem (matchedLocales rỗng =
 * chỉ khớp ở thân bài, không suy được ngôn ngữ → trung lập, không gắn
 * cờ, không đẩy xuống). Partition ổn định, giữ thứ tự tương đối trong
 * từng nhóm, và chỉ áp cho sort relevance — newest/popular là thứ tự
 * người dùng chọn tường minh nên chỉ gắn cờ. Phạm vi partition là
 * trang kết quả đã lấy về (limit/offset áp ở backend trước bước này).
 */
export function applyLocalePreference<T extends LocaleMatchHit>(
  hits: T[],
  locale: "vi" | "en" | undefined,
  sort: "relevance" | "newest" | "popular",
): T[] {
  if (!locale) return hits;
  for (const hit of hits) {
    hit.otherLanguageOnly =
      hit.matchedLocales.length > 0 && !hit.matchedLocales.includes(locale);
  }
  if (sort !== "relevance") return hits;
  return [
    ...hits.filter((h) => !h.otherLanguageOnly),
    ...hits.filter((h) => h.otherLanguageOnly),
  ];
}
