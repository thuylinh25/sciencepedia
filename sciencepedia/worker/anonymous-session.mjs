// SessionProvider gọi GET /api/auth/session ở MỌI trang, kể cả khách
// chưa đăng nhập. Không có cookie phiên Auth.js thì đáp án chắc chắn
// là null — trả ngay ở Worker wrapper, không nạp Next/Auth.js/Prisma
// (đo production 23/12/2026: lượt ẩn danh 0,6–1,5s, góp phần chạm
// trần CPU Free 10ms). Có cookie phiên (kể cả cookie chunk .0/.1)
// thì chuyển nguyên vẹn cho Auth.js quyết định, không tự phán đoán.
const SESSION_COOKIE =
  /(?:^|;\s*)(?:__Secure-|__Host-)?authjs\.session-token(?:\.\d+)?=/;

export function isAnonymousSessionRequest(request) {
  if (request.method !== "GET") return false;
  const { pathname } = new URL(request.url);
  if (pathname !== "/api/auth/session") return false;
  return !SESSION_COOKIE.test(request.headers.get("cookie") ?? "");
}

export function anonymousSessionResponse() {
  return new Response("null", {
    status: 200,
    headers: {
      "content-type": "application/json",
      "cache-control": "private, no-cache, no-store",
    },
  });
}
