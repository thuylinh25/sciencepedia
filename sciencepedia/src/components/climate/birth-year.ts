/**
 * Năm sinh của người xem cho Chương 2 (CO₂ năm bạn chào đời) — chỉ nằm ở
 * localStorage của người xem, không tài khoản, không máy chủ. Dùng chung
 * khoá `earth-climate-progress` với tiến trình khám phá cũ (đã gỡ cùng
 * mục huy hiệu) để năm sinh người xem đã nhập từ trước vẫn đọc lại được;
 * khi lưu chỉ còn ghi đúng trường này.
 */

const KEY = "earth-climate-progress";

export function loadBirthYear(): number | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { birthYear?: unknown };
    return typeof parsed.birthYear === "number" ? parsed.birthYear : null;
  } catch {
    return null;
  }
}

export function saveBirthYear(birthYear: number | null) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ birthYear }));
  } catch {
    // localStorage bị chặn thì năm sinh chỉ sống trong phiên — chấp nhận được
  }
}
