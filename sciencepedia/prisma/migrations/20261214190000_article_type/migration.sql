-- Loại bài (kiểm toán kiến trúc 2026-12-14, P2-2).
--
-- Cộng thêm thuần tuý: enum mới + cột mới có DEFAULT. Bài cũ nhận
-- 'CONCEPT' ngay khi cột ra đời, không cần backfill và không hàng nào
-- bị khoá lâu. Phân loại lại từng bài (hồ sơ/hiện tượng/phương pháp/
-- tin) là quyết định biên tập qua form admin — migration cố ý KHÔNG
-- suy đoán loại bài từ tiêu đề/thẻ, đoán sai hàng loạt đắt hơn để
-- mặc định rồi sửa dần.
--
-- Thứ tự vận hành: `prisma migrate deploy` chạy trong build Vercel
-- trước `next build` (docs/architecture.md), nên cột tồn tại trước khi
-- mã mới phục vụ. Nếu build command đổi, chủ kho chạy
-- `npm run db:deploy` TRƯỚC khi promote bản mới — mã mới đọc cột này
-- ở mọi truy vấn bài viết.

-- CreateEnum
CREATE TYPE "ArticleType" AS ENUM ('CONCEPT', 'PROFILE', 'PHENOMENON', 'METHOD', 'NEWS');

-- AlterTable
ALTER TABLE "Article" ADD COLUMN "articleType" "ArticleType" NOT NULL DEFAULT 'CONCEPT';

-- Lọc theo loại bài ở /articles và search đi cùng status PUBLISHED.
CREATE INDEX "Article_status_articleType_idx" ON "Article"("status", "articleType");
