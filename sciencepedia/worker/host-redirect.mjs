// www.sciencepedia.vn -> sciencepedia.vn (308, giữ nguyên path + query).
// Làm trong Worker vì token Cloudflare hiện có không quản được DNS/Rules;
// custom domain www đã gắn sẵn vào Worker này nên request tới được đây.
// workers.dev GIỮ nguyên phục vụ song song (đường lui), không chuyển hướng.
export function wwwRedirectUrl(requestUrl) {
  const url = new URL(requestUrl);
  if (url.hostname !== "www.sciencepedia.vn") return null;
  url.protocol = "https:";
  url.hostname = "sciencepedia.vn";
  url.port = "";
  return url.toString();
}
