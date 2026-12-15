/**
 * Nạp dữ liệu sitemap: hỏng CSDL thì NÉM LỖI, không xuất bản rút gọn.
 *
 * Bản trước bắt lỗi rồi trả sitemap chỉ gồm trang tĩnh: trên Cloudflare
 * thiếu secret, sitemap lặng lẽ co từ 592 còn 136 URL (thiếu 220 bài +
 * 152 thuật ngữ) mà vẫn 200 — đúng tín hiệu tệ nhất cho máy tìm kiếm
 * (delta audit 2026-12-15, A1). Ném lỗi thì:
 * - lúc chạy (ISR): Next giữ nguyên bản sitemap đầy đủ gần nhất trong
 *   cache và chỉ ghi log lỗi tái dựng;
 * - lúc build: build hỏng ồn ào thay vì deploy một sitemap cụt.
 * Cả hai đều tốt hơn một sitemap 136 URL trông như thật.
 */
export async function fetchSitemapDataOrThrow<T>(
  label: string,
  fetchData: () => Promise<T>,
): Promise<T> {
  try {
    return await fetchData();
  } catch (error) {
    throw new Error(
      `[sitemap] không đọc được ${label} từ CSDL — từ chối xuất sitemap ` +
        `rút gọn: ${(error as Error).message}`,
      { cause: error },
    );
  }
}
