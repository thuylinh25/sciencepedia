import "server-only";

/**
 * Nạp `sharp` lười, không import tĩnh.
 *
 * `sharp` là thư viện native: Cloudflare Workers không chạy được, và một
 * import tĩnh ở đầu module sẽ kéo nó vào bundle Worker (build hỏng hoặc
 * phình gói). Nạp động tại điểm dùng giữ đường Vercel/local nguyên vẹn,
 * còn trên Workers lỗi được nói rõ thay vì sập khó hiểu.
 *
 * Hệ quả đã biết khi dual-run: tải ảnh biên tập (dựng biến thể WebP) chưa
 * chạy trên Cloudflare — việc đó vẫn làm qua bản Vercel cho tới khi có
 * phương án thay thế (Cloudflare Images hoặc dựng biến thể ngoài Worker).
 * Xem docs/cloudflare-migration.md.
 */
export async function loadSharp(): Promise<typeof import("sharp").default> {
  try {
    const mod = await import("sharp");
    return mod.default;
  } catch {
    throw new Error(
      "Xử lý ảnh (sharp) không chạy trên Cloudflare Workers — hãy tải ảnh qua bản Vercel trong lúc dual-run",
    );
  }
}
