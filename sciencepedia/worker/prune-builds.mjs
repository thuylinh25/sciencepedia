/**
 * Dọn bản build cũ trong kho cache R2 (binding NEXT_INC_CACHE_R2_BUCKET).
 *
 * Mỗi lần deploy nạp một thư mục mới theo build ID, ~230 MB (đo 2026-12-25);
 * không dọn thì khoảng 43 lần deploy là hết 10 GB miễn phí của R2.
 *
 * Không dùng lifecycle rule theo tuổi: lâu không deploy thì nó xoá luôn bản
 * đang chạy và mọi trang quay về dựng trên Worker. Giữ theo SỐ bản thì không.
 */
export const KEEP_BUILDS = 5;
/** Trần mỗi lượt cron: gói Free cho 50 subrequest, mỗi vòng dùng 2. */
const MAX_DELETE_ROUNDS = 12;

/**
 * @param {any} bucket
 * @param {string} [prefix] khớp NEXT_INC_CACHE_R2_PREFIX của OpenNext
 * @returns {Promise<{ builds: number, removed: string[], objects: number }>}
 */
export async function pruneOldBuilds(bucket, prefix = "incremental-cache") {
  const root = `${prefix}/`;
  const { delimitedPrefixes } = await bucket.list({ prefix: root, delimiter: "/" });
  if (delimitedPrefixes.length <= KEEP_BUILDS) {
    return { builds: delimitedPrefixes.length, removed: [], objects: 0 };
  }

  // Tuổi của một bản = tệp mới nhất trong mẫu đầu. Bản đang chạy còn được dựng
  // lại nền ghi thêm nên chỉ có thể trông mới hơn, không bao giờ cũ hơn.
  const dated = [];
  for (const build of delimitedPrefixes.slice(0, 20)) {
    const { objects } = await bucket.list({ prefix: build, limit: 100 });
    dated.push({ build, at: Math.max(0, ...objects.map((o) => o.uploaded.getTime())) });
  }
  dated.sort((a, b) => b.at - a.at);

  const removed = [];
  let objects = 0;
  let rounds = 0;
  for (const { build } of dated.slice(KEEP_BUILDS)) {
    for (;;) {
      if (rounds++ >= MAX_DELETE_ROUNDS) return { builds: delimitedPrefixes.length, removed, objects };
      const page = await bucket.list({ prefix: build, limit: 1000 });
      if (page.objects.length > 0) await bucket.delete(page.objects.map((o) => o.key));
      objects += page.objects.length;
      if (!page.truncated) break;
    }
    removed.push(build);
  }
  return { builds: delimitedPrefixes.length, removed, objects };
}
