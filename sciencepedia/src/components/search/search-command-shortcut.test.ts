import assert from "node:assert/strict";
import { test } from "node:test";

import { isSearchCommandShortcut } from "./search-command-shortcut";

const base = {
  key: "k",
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
};

test("⌘K và Ctrl+K mở hộp tìm nhanh", () => {
  assert.equal(isSearchCommandShortcut({ ...base, metaKey: true }), true);
  assert.equal(isSearchCommandShortcut({ ...base, ctrlKey: true }), true);
  // Caps Lock / layout khác vẫn cho key "K".
  assert.equal(
    isSearchCommandShortcut({ ...base, key: "K", metaKey: true }),
    true,
  );
});

test("K trần và tổ hợp có Shift/Alt không bị cướp", () => {
  assert.equal(isSearchCommandShortcut(base), false);
  assert.equal(
    isSearchCommandShortcut({ ...base, metaKey: true, shiftKey: true }),
    false,
  );
  assert.equal(
    isSearchCommandShortcut({ ...base, ctrlKey: true, altKey: true }),
    false,
  );
  assert.equal(
    isSearchCommandShortcut({ ...base, key: "j", metaKey: true }),
    false,
  );
});
