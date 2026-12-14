-- Glossary sources vào DB + Revision chụp đầy đủ song ngữ (kiểm toán
-- kiến trúc 2026-12-14, P3).
--
-- Chỉ CỘNG THÊM: một bảng mới + năm cột nullable. Không đổi tên, không
-- xoá, không đổi kiểu cột nào đang có, không backfill.
--
-- 1. `GlossarySource`: nguồn của mục từ điển trước đây chỉ nằm trong
--    `prisma/seed-data/glossary.json` (75 mục, 177 nguồn tại
--    2026-12-14), không truy vấn được. Migration chỉ tạo bảng trống;
--    dữ liệu đi theo file nguồn qua `npm run glossary:seed -- --write`
--    sau khi migration đã áp — không nhúng 177 nguồn vào DDL.
--
-- 2. `Revision` thêm `titleEn`/`summary`/`summaryEn`/`contentEn`/
--    `sources` (JSONB ảnh chụp các hàng Source). Hàng cũ để NULL:
--    nghĩa là lượt chụp đó không ghi các trường ấy, không phải bản EN
--    trống. Mã ghi mới nằm ở `src/lib/revision-snapshot.ts` +
--    `src/server/actions/articles.ts`; các script biên tập một lần cũ
--    vẫn chỉ ghi title/content và vẫn hợp lệ nhờ cột nullable.
--
-- Thứ tự vận hành: `prisma migrate deploy` chạy trong build Vercel
-- trước `next build` (vercel.json), nên bảng/cột tồn tại trước khi mã
-- mới phục vụ. Nếu build command đổi, chủ kho chạy `npm run db:deploy`
-- TRƯỚC khi promote bản mới — lượt lưu bài qua admin ghi các cột
-- Revision mới. Bảng GlossarySource chỉ được seed chạm tới, giao diện
-- chưa đọc, nên nó an toàn kể cả khi seed chạy muộn.
--
-- Về khoá: ADD COLUMN nullable không DEFAULT chỉ sửa catalog. Bảng mới
-- trống nên index/FK không quét dữ liệu cũ.

-- AlterTable
ALTER TABLE "Revision" ADD COLUMN     "contentEn" TEXT,
ADD COLUMN     "sources" JSONB,
ADD COLUMN     "summary" TEXT,
ADD COLUMN     "summaryEn" TEXT,
ADD COLUMN     "titleEn" TEXT;

-- CreateTable
CREATE TABLE "GlossarySource" (
    "id" TEXT NOT NULL,
    "termId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "url" TEXT,
    "publisher" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GlossarySource_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GlossarySource_termId_sortOrder_idx" ON "GlossarySource"("termId", "sortOrder");

-- AddForeignKey
ALTER TABLE "GlossarySource" ADD CONSTRAINT "GlossarySource_termId_fkey" FOREIGN KEY ("termId") REFERENCES "GlossaryTerm"("id") ON DELETE CASCADE ON UPDATE CASCADE;
