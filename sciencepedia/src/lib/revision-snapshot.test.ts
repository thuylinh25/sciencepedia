import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildRevisionSnapshot,
  snapshotChanged,
  type SnapshotSourceInput,
} from "./revision-snapshot";

const FIELDS = {
  title: "Tiêu đề",
  titleEn: "Title",
  summary: "Tóm tắt",
  summaryEn: "Summary",
  content: "Nội dung",
  contentEn: "Content",
};

const SOURCE: SnapshotSourceInput = {
  title: "Nguồn A",
  url: "https://example.org/a",
  publisher: "Nhà xuất bản",
  year: 2026,
  tier: 1,
  doi: "10.0000/a",
  accessedAt: new Date("2026-12-14T00:00:00Z"),
  retractedAt: null,
};

test("ảnh chụp giữ đủ song ngữ và nguồn dạng JSON ổn định", () => {
  const snapshot = buildRevisionSnapshot(FIELDS, [
    { ...SOURCE, title: "Nguồn B", doi: "10.0000/b" },
    SOURCE,
  ]);
  assert.equal(snapshot.titleEn, "Title");
  assert.equal(snapshot.contentEn, "Content");
  assert.equal(snapshot.summaryEn, "Summary");
  // Sắp xếp theo title bất kể thứ tự đầu vào; ngày thành ISO.
  assert.deepEqual(
    snapshot.sources.map((s) => s.title),
    ["Nguồn A", "Nguồn B"],
  );
  assert.equal(snapshot.sources[0].accessedAt, "2026-12-14T00:00:00.000Z");
  assert.equal(snapshot.sources[0].retractedAt, null);
});

test("sửa bản EN, tóm tắt hay nguồn đều kích hoạt chụp — không chỉ content VI", () => {
  const base = buildRevisionSnapshot(FIELDS, [SOURCE]);
  assert.equal(snapshotChanged(base, buildRevisionSnapshot(FIELDS, [SOURCE])), false);
  assert.equal(
    snapshotChanged(
      base,
      buildRevisionSnapshot({ ...FIELDS, contentEn: "Content v2" }, [SOURCE]),
    ),
    true,
  );
  assert.equal(
    snapshotChanged(
      base,
      buildRevisionSnapshot({ ...FIELDS, summary: "Tóm tắt v2" }, [SOURCE]),
    ),
    true,
  );
  assert.equal(
    snapshotChanged(
      base,
      buildRevisionSnapshot(FIELDS, [{ ...SOURCE, tier: 2 }]),
    ),
    true,
  );
  assert.equal(snapshotChanged(base, buildRevisionSnapshot(FIELDS, [])), true);
  // Cùng tập nguồn, khác thứ tự: không chụp thừa.
  const two = buildRevisionSnapshot(FIELDS, [
    SOURCE,
    { ...SOURCE, title: "Nguồn B", doi: "10.0000/b" },
  ]);
  const twoReversed = buildRevisionSnapshot(FIELDS, [
    { ...SOURCE, title: "Nguồn B", doi: "10.0000/b" },
    SOURCE,
  ]);
  assert.equal(snapshotChanged(two, twoReversed), false);
});
