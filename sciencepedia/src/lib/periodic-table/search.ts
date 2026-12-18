import { ELEMENTS, foldText, type ChemElement } from "./elements";

/**
 * Tìm nguyên tố theo thứ hạng khớp, không dấu (VI/EN):
 * 0 ký hiệu/số hiệu khớp đúng · 1 ký hiệu bắt đầu bằng truy vấn ·
 * 2 tên (EN/VI) bắt đầu bằng truy vấn · 3 một từ trong tên bắt đầu
 * bằng truy vấn. Khớp chuỗi con giữa từ bị loại — "he" không còn
 * kéo theo Rutheni/Rheni/Rutherfordi.
 */
export function searchElements(query: string): ChemElement[] {
  const q = foldText(query.trim());
  if (!q) return [];
  const ranked: { e: ChemElement; rank: number }[] = [];
  for (const e of ELEMENTS) {
    const symbol = e.symbol.toLowerCase();
    const names = [foldText(e.name), foldText(e.nameVi)];
    let rank = -1;
    if (symbol === q || String(e.number) === q) rank = 0;
    else if (symbol.startsWith(q)) rank = 1;
    else if (names.some((n) => n.startsWith(q))) rank = 2;
    else if (names.some((n) => n.split(/[\s-]+/).some((w) => w.startsWith(q))))
      rank = 3;
    if (rank >= 0) ranked.push({ e, rank });
  }
  return ranked
    .sort((a, b) => a.rank - b.rank || a.e.number - b.e.number)
    .map((r) => r.e);
}
