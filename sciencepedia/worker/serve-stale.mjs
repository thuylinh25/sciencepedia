/**
 * Lớp trả trang (cache interception) không bao giờ bắt người đọc chờ dựng lại.
 *
 * OpenNext với Next 15 coi trang có tag vừa `revalidateTag` là HẾT HẠN: lượt mở
 * kế tiếp dựng đồng bộ trên Worker. Tag `articles` nằm trên gần 9/10 số trang,
 * nên sửa một bài là cả site dựng lại cùng lúc. Đo trên Worker thử 2026-12-25:
 * mỗi lượt dựng 100–1.000 ms CPU, 10/80 lượt mở trả 503, kể cả trang có sẵn
 * trong kho (trần CPU gói Free cộng dồn, lượt nặng kéo hỏng lượt nhẹ).
 *
 * Ở đây trang ấy thành QUÁ HẠN: trả bản cũ ngay, xếp hàng dựng lại ở nền.
 * CHỈ gắn vào `middleware.override`. Phía server phải giữ nguyên nghĩa "hết
 * hạn", nếu không lượt dựng nền đọc `unstable_cache` cũ và nướng lại dữ liệu cũ.
 */

/** Header Next ghi tag của trang vào bản cache. */
const CACHE_TAGS_HEADER = "x-next-cache-tags";

/**
 * @param {any} store kho cache gốc (R2)
 * @param {any} tagCache tag cache "nextMode"
 */
export function serveStaleOnRevalidatedTag(store, tagCache) {
  return {
    name: `${store.name}-serve-stale`,
    /** @param {string} key @param {any} cacheType */
    async get(key, cacheType) {
      const entry = await store.get(key, cacheType);
      if (!entry?.value) return entry;
      const header = entry.value.meta?.headers?.[CACHE_TAGS_HEADER];
      const tags = typeof header === "string" ? header.split(",").filter(Boolean) : [];
      const expired =
        tags.length > 0 && (await tagCache.hasBeenRevalidated(tags, entry.lastModified));
      return {
        ...entry,
        // Đã tự tra tag ở trên; đừng để interceptor tra lại rồi rơi về server.
        shouldBypassTagCache: true,
        // TTL 1 giây = quá hạn. Giữ `lastModified` thật: hàng đợi dựa vào nó để
        // bỏ lượt trùng, đặt lùi giờ là trang vừa dựng xong bị bỏ qua.
        value: expired ? { ...entry.value, revalidate: 1 } : entry.value,
      };
    },
    /** @param {any[]} args */
    set: (...args) => store.set(...args),
    /** @param {any[]} args */
    delete: (...args) => store.delete(...args),
  };
}

/**
 * Hàng đợi không chặn phản hồi. Durable Object chỉ dựng một trang mỗi lúc, nên
 * chờ nó nhận việc là chờ cả trang đang dựng của người khác.
 *
 * @param {any} queue
 * @param {() => { waitUntil(promise: Promise<unknown>): void }} getContext
 */
export function sendInBackground(queue, getContext) {
  return {
    name: `${queue.name}-background`,
    /** @param {any} message */
    async send(message) {
      getContext().waitUntil(
        queue.send(message).catch((/** @type {unknown} */ error) => {
          console.warn("[cache] không xếp được lượt dựng lại:", error);
        }),
      );
    },
  };
}
