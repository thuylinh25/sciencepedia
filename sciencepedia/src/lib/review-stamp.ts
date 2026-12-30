/**
 * Thân bài đổi thì dấu duyệt cũ hết hiệu lực.
 *
 * Byline "đã được biên tập viên duyệt" là lời chứng cho MỘT bản chữ cụ thể. Trước 2026-12-30 form
 * quản trị giữ nguyên byline khi lưu, nên bài Sarcopenia bị lưu nhầm bản rút gọn mất cảnh báo cho
 * người bệnh thận mà vẫn mang dấu duyệt suốt gần ba tháng.
 *
 * Hàm thuần, không chạm CSDL: test được, và server action là nơi cưỡng chế duy nhất.
 */
type FactCheck = "PENDING" | "PASSED" | "REVISE" | "FAILED";
type Review = { reviewedById: string | null; factCheck: FactCheck };
type Body = { content: string; contentEn: string | null };

/** Trình duyệt gửi textarea với CRLF; khác xuống dòng hay khoảng trắng cuối không phải sửa bài. */
const normaliseBody = (text: string | null) =>
  (text ?? "").replace(/\r\n?/g, "\n").trim();

export function bodyChanged(before: Body, after: Body): boolean {
  return (
    normaliseBody(before.content) !== normaliseBody(after.content) ||
    normaliseBody(before.contentEn) !== normaliseBody(after.contentEn)
  );
}

/**
 * Trạng thái duyệt sẽ ghi. `cleared` = lượt lưu này vừa gỡ dấu.
 *
 * Form luôn gửi lại người duyệt đang có, nên "vẫn người ấy" không phân biệt được với "không đụng
 * tới ô này" — chỉ việc chọn một người duyệt KHÁC mới được coi là ký mới ngay trong lượt lưu. Ký
 * lại cùng người thì lưu thêm một lượt sau khi thân bài đã yên.
 *
 * REVISE/FAILED giữ nguyên: đó là phán quyết xấu, gỡ về PENDING sẽ làm mất nó.
 */
export function reviewAfterSave(
  before: Review & Body,
  after: Review & Body,
): Review & { cleared: boolean } {
  const kept = {
    reviewedById: after.reviewedById,
    factCheck: after.factCheck,
    cleared: false,
  };
  const wasStamped = before.reviewedById !== null || before.factCheck === "PASSED";
  const signedNow =
    after.reviewedById !== null && after.reviewedById !== before.reviewedById;
  if (!wasStamped || signedNow || !bodyChanged(before, after)) return kept;

  const factCheck = after.factCheck === "PASSED" ? "PENDING" : after.factCheck;
  return {
    reviewedById: null,
    factCheck,
    cleared: after.reviewedById !== null || factCheck !== after.factCheck,
  };
}
