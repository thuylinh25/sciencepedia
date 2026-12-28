import { test } from "node:test";
import assert from "node:assert/strict";

import { isConnectionError, retryOnConnectionError } from "./build-db-retry";

const withCode = (code: string, message = "") =>
  Object.assign(new Error(message), { code });

test("nhận ra đủ các dạng đứt kết nối thấy trong log build #568", () => {
  assert.ok(isConnectionError(withCode("ETIMEDOUT")));
  assert.ok(isConnectionError(withCode("P1017", "Server has closed the connection.")));
  assert.ok(
    isConnectionError(
      withCode("P2010", "Raw query failed. Code: `N/A`. Message: `Server has closed the connection.`"),
    ),
  );
  assert.ok(isConnectionError(new Error("timeout exceeded when trying to connect")));
});

test("lỗi truy vấn thật thì ném ngay, không thử lại", async () => {
  let calls = 0;
  await assert.rejects(
    retryOnConnectionError(async () => {
      calls++;
      throw withCode("P2010", 'Raw query failed. Code: `42703`. Message: `column "x" does not exist`');
    }, [0, 0]),
  );
  assert.equal(calls, 1);
});

test("đứt kết nối rồi nối lại được thì trả kết quả", async () => {
  let calls = 0;
  const value = await retryOnConnectionError(async () => {
    if (++calls < 3) throw withCode("ECONNRESET");
    return "ok";
  }, [0, 0]);
  assert.equal(value, "ok");
  assert.equal(calls, 3);
});

test("đứt mãi thì vẫn ném lỗi gốc để build hỏng ồn ào", async () => {
  const cause = withCode("ECONNRESET");
  let calls = 0;
  await assert.rejects(
    retryOnConnectionError(async () => {
      calls++;
      throw cause;
    }, [0, 0]),
    (error) => error === cause,
  );
  assert.equal(calls, 3);
});
