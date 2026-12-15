/**
 * Host nào phải mang `X-Robots-Tag: noindex`.
 *
 * Quyết định Batch 0 (delta audit A4, 2026-12-15): trong lúc dual-run,
 * bản `*.workers.dev` là bản xem trước — nó tự canonical về chính nó
 * (NEXT_PUBLIC_SITE_URL trỏ workers.dev) trong khi bản Vercel đang
 * noindex, tức bản duy nhất index được lại là bản preview (và đúng lúc
 * nó đang hỏng trang DB). Vì vậy workers.dev luôn noindex cho tới khi
 * cắt chuyển nguyên tử sang tên miền thật: lúc đó NEXT_PUBLIC_SITE_URL
 * đổi theo domain và host phục vụ không còn là workers.dev nữa, header
 * tự biến mất không cần sửa mã.
 *
 * Chỉ khớp hậu tố `.workers.dev` — domain thật và Vercel không bị đụng.
 */
export function isNoindexHost(host: string | null | undefined): boolean {
  if (!host) return false;
  const hostname = host.split(":")[0].toLowerCase();
  return hostname.endsWith(".workers.dev");
}
