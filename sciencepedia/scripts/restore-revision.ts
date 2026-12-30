import { PrismaClient } from "@prisma/client";

import { readingTimeOf } from "./lib/corrections";
import { revalidateSite } from "./revalidate-site";

/**
 * Khôi phục thân bài từ một bản `Revision` — cho trường hợp lưu nhầm qua /admin.
 *
 *   npm run revision:restore -- --slug <s> --revision <id>           # chạy khô, KHÔNG ghi
 *   npm run revision:restore -- --slug <s> --revision <id> --write   # thực thi
 *
 * Chỉ đổi `content` và `readingTime`: Revision cũ không chụp đủ các trường khác. Bản hiện tại được
 * chụp vào Revision trong cùng transaction nên khôi phục nhầm vẫn quay lại được.
 *
 * KHÔNG đụng `factCheck`/byline. Người chạy phải chắc bản khôi phục đúng là bản đã ký; khôi phục một
 * bản khác thì phải gỡ byline, vì byline không được đứng trên nội dung chưa ai duyệt.
 */
const prisma = new PrismaClient();

function arg(name: string): string {
  const at = process.argv.indexOf(`--${name}`);
  const value = at === -1 ? undefined : process.argv[at + 1];
  if (!value || value.startsWith("--")) throw new Error(`Thiếu --${name} <giá trị>`);
  return value;
}

async function main() {
  const slug = arg("slug");
  const article = await prisma.article.findUniqueOrThrow({
    where: { slug },
    select: { id: true, title: true, content: true, readingTime: true, status: true, factCheck: true, reviewedAt: true, updatedAt: true },
  });
  const revision = await prisma.revision.findUniqueOrThrow({ where: { id: arg("revision") } });
  if (revision.articleId !== article.id) throw new Error("Revision không thuộc bài này");
  if (revision.content === article.content) {
    console.log("Thân bài đã trùng bản này — không có gì để làm.");
    return;
  }

  const readingTime = readingTimeOf(revision.content);
  console.log(`${slug}\n  bản khôi phục: ${revision.createdAt.toISOString()} · ${revision.note ?? "(không ghi chú)"}`);
  console.log(`  thân bài ${article.content.length} → ${revision.content.length} ký tự · readingTime ${article.readingTime} → ${readingTime}`);
  console.log(`  giữ nguyên: status ${article.status} · factCheck ${article.factCheck} · ký ${article.reviewedAt?.toISOString() ?? "—"}`);

  if (!process.argv.includes("--write")) {
    console.log("\nChưa ghi gì. Thêm --write để thực thi.");
    return;
  }

  await prisma.$transaction(async (tx) => {
    await tx.revision.create({
      data: {
        articleId: article.id,
        title: article.title,
        content: article.content,
        note: `Trước khi khôi phục thân bài từ Revision ${revision.id} (${revision.createdAt.toISOString()})`,
      },
    });
    // Khoá theo updatedAt: ai đó vừa lưu bài thì dừng, không đè lên bản của họ.
    const { count } = await tx.article.updateMany({
      where: { id: article.id, updatedAt: article.updatedAt },
      data: { content: revision.content, readingTime },
    });
    if (count !== 1) throw new Error("Bài vừa bị sửa ở nơi khác — đã huỷ, chạy lại từ đầu");
  });
  console.log("\nĐÃ GHI.");
  await revalidateSite([slug]);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
