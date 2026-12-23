import assert from "node:assert/strict";
import test from "node:test";

import {
  anonymousSessionResponse,
  isAnonymousSessionRequest,
} from "./anonymous-session.mjs";

test("session ẩn danh được chặn ở Worker, có cookie phiên thì qua Auth.js", () => {
  const base = "https://sciencepedia.example/api/auth/session";
  assert.equal(isAnonymousSessionRequest(new Request(base)), true);
  assert.equal(
    isAnonymousSessionRequest(
      new Request(base, { headers: { cookie: "theme=dark; authretry=1" } }),
    ),
    true,
  );
  for (const cookie of [
    "authjs.session-token=abc",
    "__Secure-authjs.session-token=abc",
    "__Secure-authjs.session-token.0=abc; __Secure-authjs.session-token.1=def",
  ]) {
    assert.equal(
      isAnonymousSessionRequest(new Request(base, { headers: { cookie } })),
      false,
      cookie,
    );
  }
  assert.equal(
    isAnonymousSessionRequest(new Request(base, { method: "POST" })),
    false,
  );
  assert.equal(
    isAnonymousSessionRequest(
      new Request("https://sciencepedia.example/api/auth/providers"),
    ),
    false,
  );
});

test("phản hồi session ẩn danh là null JSON, không đệm", async () => {
  const response = anonymousSessionResponse();
  assert.equal(response.status, 200);
  assert.equal(await response.text(), "null");
  assert.match(response.headers.get("cache-control"), /no-store/);
});
