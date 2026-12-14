import { test } from "node:test";
import assert from "node:assert/strict";

import { checkCronSecret } from "./cron-secret";

/**
 * Cổng bí mật cron/revalidate (audit P2-5/P2-6): ba trạng thái phải khớp
 * đúng mã lỗi các route đã trả từ trước — chưa đặt bí mật 503 (tự khoá),
 * sai bí mật 401, đúng bí mật cho qua. So sánh bằng timingSafeEqual trên
 * bản băm, nên chuỗi dài/ngắn khác nhau không được ném lỗi.
 */

test("đúng Bearer secret thì ok", () => {
  assert.equal(checkCronSecret("Bearer s3cret-value", "s3cret-value"), "ok");
});

test("chưa đặt secret thì missing-secret, kể cả khi header đúng dạng", () => {
  assert.equal(checkCronSecret("Bearer anything", undefined), "missing-secret");
  assert.equal(checkCronSecret(null, undefined), "missing-secret");
  assert.equal(checkCronSecret("Bearer ", ""), "missing-secret");
});

test("thiếu header Authorization thì unauthorized", () => {
  assert.equal(checkCronSecret(null, "s3cret-value"), "unauthorized");
  assert.equal(checkCronSecret("", "s3cret-value"), "unauthorized");
});

test("sai secret thì unauthorized — kể cả tiền tố đúng một phần", () => {
  assert.equal(checkCronSecret("Bearer wrong", "s3cret-value"), "unauthorized");
  assert.equal(
    checkCronSecret("Bearer s3cret-valu", "s3cret-value"),
    "unauthorized",
  );
  assert.equal(
    checkCronSecret("Bearer s3cret-value-extra", "s3cret-value"),
    "unauthorized",
  );
});

test("thiếu tiền tố Bearer hoặc sai hoa thường thì unauthorized", () => {
  assert.equal(checkCronSecret("s3cret-value", "s3cret-value"), "unauthorized");
  assert.equal(
    checkCronSecret("bearer s3cret-value", "s3cret-value"),
    "unauthorized",
  );
  assert.equal(
    checkCronSecret("Bearer  s3cret-value", "s3cret-value"),
    "unauthorized",
  );
});

test("secret unicode/dài vẫn so đúng, không ném lỗi độ dài buffer", () => {
  const secret = "bí-mật-".repeat(50);
  assert.equal(checkCronSecret(`Bearer ${secret}`, secret), "ok");
  assert.equal(checkCronSecret("Bearer x", secret), "unauthorized");
});
