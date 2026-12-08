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
 * mà người dùng không có ý dùng. Ở đây tự tách token rồi dựng tsquery theo
 * tầng ở `buildTierQueries` (AND nguyên từ là chính; tiền tố chỉ là tầng
 * nới cuối cho token dài).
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

/** Token có mang dấu tiếng Việt không (so với bản đã bỏ dấu của chính nó). */
export function hasDiacritics(token: string): boolean {
  return stripDiacritics(token) !== token;
}

type TokenPair = { raw: string; folded: string };

/**
 * Cặp token (giữ dấu / bỏ dấu) thẳng hàng theo vị trí — nền cho các truy vấn
 * theo tầng bên dưới. Lọc theo độ dài bản bỏ dấu như `toTokens` vẫn làm.
 */
function tokenPairs(input: string): TokenPair[] {
  return toRawTokens(input)
    .map((raw) => ({ raw, folded: stripDiacritics(raw) }))
    .filter((pair) => pair.folded.length >= 2);
}

/**
 * Các tsquery theo TẦNG cho full-text Postgres (thay cho cặp AND/OR cũ).
 *
 * Vì sao bỏ thiết kế cũ (mọi token đều gắn `:*`, AND rồi OR):
 *   - Tiền tố trên token đã bỏ dấu biến mỗi âm tiết thành một gốc từ lỏng:
 *     "hồ" -> `ho:*` khớp cả hoạt/hoàn/học, "đen" -> `den:*` khớp cả "đến".
 *     Truy vấn "Hồ Ly" vì thế ra 96 kết quả, đầu bảng là bài hố đen — "ly:*"
 *     khớp "lý" trong "vật lý", "ho:*" khớp "hố". Đo trên kho thật
 *     2026-12-08: "Hồ Ly" 96, "hố đen" 106, "Sao Hỏa" 102.
 *   - Tầng OR làm một từ vô nghĩa cũng không cứu được độ nhiễu: bất kỳ bài
 *     nào chứa MỘT từ phổ biến là lọt.
 *
 * Thiết kế mới — mọi tầng đều là AND theo từng token:
 *   A. Tôn trọng dấu: token CÓ dấu phải khớp lexeme ĐÚNG dấu trong văn bản
 *      gốc ("hồ" không khớp "hố"); token không dấu khớp bản bỏ dấu. Thêm
 *      lối thoát theo CỤM: cụm bỏ dấu xuất hiện liền nhau trong tiêu đề
 *      cũng tính là khớp tầng A — cứu chính tả cũ "Sao Hoả" khi người dùng
 *      gõ "Sao Hỏa" (bài Sao Hoả không chứa lexeme "hỏa" đúng dấu).
 *   B. Bỏ dấu, khớp nguyên từ: "ho den" vẫn tìm ra "hố đen" nhờ tầng này.
 *   C. Nới tiền tố: chỉ token bỏ dấu dài >= 3 ký tự mới được `:*` (âm tiết
 *      tiếng Việt 2 ký tự gần như luôn là từ trọn vẹn; cho nó tiền tố là
 *      gốc của vụ tràn kết quả). Vẫn AND — một token vô nghĩa làm rỗng
 *      kết quả thay vì xả lũ như OR cũ.
 */
export type SearchTierQueries = {
  /** Tầng B: AND các token bỏ dấu, khớp lexeme nguyên vẹn */
  foldedExact: string;
  /** Tầng C: như foldedExact nhưng token dài >= 3 ký tự được gắn `:*` */
  foldedRelaxed: string;
  /**
   * Tầng A: AND chỉ các token CÓ dấu, giữ nguyên dấu — khớp trên tsvector
   * dựng từ văn bản gốc. null khi truy vấn không có token nào mang dấu.
   */
  accentedAnd: string | null;
  /**
   * Cụm bỏ dấu cho lối thoát theo cụm ở tầng A: "ho <-> ly".
   * null khi truy vấn còn dưới 2 token.
   */
  foldedTitlePhrase: string | null;
  /** AND mọi token giữ nguyên dấu như người dùng gõ — dùng cho boost xếp hạng */
  rawAnd: string;
};

export function buildTierQueries(input: string): SearchTierQueries | null {
  const pairs = tokenPairs(input);
  if (pairs.length === 0) return null;

  const accented = pairs
    .filter((pair) => hasDiacritics(pair.raw))
    .map((pair) => pair.raw);

  return {
    foldedExact: pairs.map((pair) => pair.folded).join(" & "),
    foldedRelaxed: pairs
      .map((pair) =>
        pair.folded.length >= 3 ? `${pair.folded}:*` : pair.folded,
      )
      .join(" & "),
    accentedAnd: accented.length > 0 ? accented.join(" & ") : null,
    foldedTitlePhrase:
      pairs.length >= 2
        ? pairs.map((pair) => pair.folded).join(" <-> ")
        : null,
    rawAnd: pairs.map((pair) => pair.raw).join(" & "),
  };
}

/**
 * Tsquery riêng cho `ts_headline` — CHỈ mang dạng giữ dấu của mỗi token.
 *
 * Vì sao bỏ dạng không dấu (đổi so với bản kiểm toán 2026-12-08, C2):
 * headline chạy trên văn bản gốc CÓ DẤU và khớp theo lexeme giữ dấu, nên
 * một term bỏ dấu gắn tiền tố ("ho:*") khớp theo TIỀN TỐ KÝ TỰ với mọi
 * lexeme mở đầu bằng "ho" — "hoạt", "hoàn" — và `ts_headline` bọc <mark>
 * quanh đúng mẩu ký tự đó: trang kết quả từng hiện "hoạ" được tô đậm nằm
 * giữa từ "hoạt động" cho truy vấn "Hồ Ly". Term bỏ dấu trong headline
 * không giúp khớp thêm được từ nào trọn vẹn (lexeme có dấu không bao giờ
 * bằng term bỏ dấu), chỉ gây tô đậm mảnh từ sai.
 *
 * Vì sao token ngắn không còn `:*`: tiền tố ký tự trên token giữ dấu vẫn
 * có thể bắt nhầm từ kề (vd "sao:*" bắt cả "sào", "sáo" khi chọn đoạn).
 * Chỉ giữ `:*` cho token dài >= 4 ký tự (thường là từ dài hoặc từ ngoại
 * lai gõ dở, vd "astronom"), nơi tiền tố hiếm khi bắt nhầm từ khác.
 *
 * Hệ quả giữ nguyên từ C2: người gõ có dấu → highlight đúng từ gốc; người
 * gõ không dấu → term không khớp lexeme có dấu, headline rơi về đầu đoạn
 * (vẫn nguyên dấu, nguyên từ) thay vì hiện chữ mất dấu.
 *
 * OR chứ không AND: headline chỉ cần tập từ ứng viên để chọn đoạn và bọc
 * <mark>; thứ hạng do các tầng khớp chính (`buildTierQueries`) quyết định.
 */
export function buildHeadlineQuery(input: string): string | null {
  const raw = toRawTokens(input);
  if (raw.length === 0) return null;

  const terms = new Set<string>();
  for (const token of raw) {
    terms.add(token.length >= 4 ? `${token}:*` : token);
  }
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
