import type { Locale } from "@/i18n/routing";
import { stripDiacritics } from "@/lib/utils";

/**
 * Logic thuần cho trang mục lục `/glossary`: xếp nhóm theo chữ cái và khớp
 * ô lọc. Tách khỏi component để kiểm thử được, cùng khuôn với
 * `search-destinations.ts`.
 *
 * Phần không hiển nhiên là chữ cái nhóm của tiếng Việt. Bảng chữ cái tiếng
 * Việt có 29 chữ, trong đó Ă Â Đ Ê Ô Ơ Ư là CHỮ CÁI RIÊNG, không phải biến
 * thể của A D E O U: một từ điển xếp "Động lượng" chung nhóm với "Dao động"
 * là xếp sai, và `stripDiacritics` (vốn phục vụ tìm kiếm) sẽ làm đúng điều
 * sai đó. Nên ở đây chỉ bỏ DẤU THANH (huyền/sắc/hỏi/ngã/nặng) — phần tạo
 * nên chữ cái (mũ, trăng, móc, râu) phải giữ lại:
 *
 *   "Ấu trùng"   → Â   (A + mũ, sắc bỏ)
 *   "Ứng dụng"   → Ư   (U + râu, sắc bỏ)
 *   "Động lượng" → Đ   (Đ không phân rã theo NFD — xử lý riêng)
 */

/** Phần nhìn thấy được của một mục từ trên trang mục lục. */
export type GlossaryIndexEntry = {
  slug: string;
  /** Tên theo locale đang xem. */
  term: string;
  /** Tên ở locale còn lại — ô lọc khớp được cả hai cách gọi. */
  termAlt: string;
  shortDef: string;
  category: string | null;
};

export type GlossaryGroup = {
  letter: string;
  entries: GlossaryIndexEntry[];
};

/** Nhóm của từ không bắt đầu bằng chữ cái. Luôn xếp cuối. */
export const OTHER_GROUP = "#";

/** Dấu thanh (huyền, sắc, ngã, hỏi, nặng) — bỏ khi lấy chữ cái nhóm, vì
 *  "Á" vẫn thuộc nhóm A. Viết bằng mã thoát: ký tự tổ hợp đứng một mình
 *  trong mã nguồn là vô hình và dễ bị trình soạn thảo nuốt mất. */
const TONE_MARKS = new Set(["\u0300", "\u0301", "\u0303", "\u0309", "\u0323"]);

export function glossaryGroupLetter(term: string): string {
  const first = [...term.trimStart()][0];
  if (!first) return OTHER_GROUP;

  // Đ/đ là chữ độc lập trong bảng chữ cái và không phân rã theo NFD.
  if (first === "Đ" || first === "đ") return "Đ";

  const kept = [...first.normalize("NFD")]
    .filter((mark) => !TONE_MARKS.has(mark))
    .join("");
  // NFC để "O + mũ" hợp lại thành "Ô" thay vì đứng rời hai ký tự.
  const letter = kept.normalize("NFC").toUpperCase();

  return [...letter].length === 1 && /\p{L}/u.test(letter) ? letter : OTHER_GROUP;
}

/**
 * Sắp xếp bằng `Intl.Collator` của chính locale đang xem (tiếng Việt xếp
 * D trước Đ, dấu thanh chỉ là khác biệt thứ cấp), rồi gom theo chữ cái đầu.
 */
export function groupGlossaryTerms(
  entries: readonly GlossaryIndexEntry[],
  locale: Locale,
): GlossaryGroup[] {
  const collator = new Intl.Collator(locale);
  const sorted = [...entries].sort((a, b) => collator.compare(a.term, b.term));

  const byLetter = new Map<string, GlossaryIndexEntry[]>();
  for (const entry of sorted) {
    const letter = glossaryGroupLetter(entry.term);
    const group = byLetter.get(letter);
    if (group) group.push(entry);
    else byLetter.set(letter, [entry]);
  }

  return [...byLetter.entries()]
    .sort(([a], [b]) => {
      if (a === OTHER_GROUP) return 1;
      if (b === OTHER_GROUP) return -1;
      return collator.compare(a, b);
    })
    .map(([letter, group]) => ({ letter, entries: group }));
}

/**
 * Khớp ô lọc: không dấu như phần còn lại của tìm kiếm trên site, mọi token
 * đều phải xuất hiện, và tra cả tên ở locale còn lại lẫn định nghĩa ngắn —
 * người đọc thường nhớ một từ khóa trong định nghĩa hơn là nhớ đúng tên
 * thuật ngữ.
 */
export function matchesGlossaryQuery(
  entry: GlossaryIndexEntry,
  query: string,
): boolean {
  const tokens = stripDiacritics(query)
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 0) return true;

  const haystack = stripDiacritics(
    `${entry.term} ${entry.termAlt} ${entry.shortDef}`,
  ).toLowerCase();
  return tokens.every((token) => haystack.includes(token));
}
