import assert from "node:assert/strict";
import test from "node:test";

import { wwwRedirectUrl } from "./host-redirect.mjs";

test("www chuyển về apex, giữ path + query", () => {
  assert.equal(
    wwwRedirectUrl("https://www.sciencepedia.vn/vi/series?x=1"),
    "https://sciencepedia.vn/vi/series?x=1",
  );
});

test("apex và workers.dev không bị chuyển hướng", () => {
  assert.equal(wwwRedirectUrl("https://sciencepedia.vn/vi"), null);
  assert.equal(
    wwwRedirectUrl("https://sciencepedia.lethuylinh25.workers.dev/vi"),
    null,
  );
});
