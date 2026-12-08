import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  activeShowersAt,
  findShower,
  METEOR_SHOWERS,
  showerActivityAt,
} from "./showers";

// Ngày giờ dựng bằng constructor địa phương — thư viện dùng đúng
// mốc nửa đêm địa phương như engine, nên test không phụ thuộc múi
// giờ của máy chạy.
const local = (
  y: number,
  m: number,
  d: number,
  h = 12,
  min = 0,
): Date => new Date(y, m - 1, d, h, min);

describe("showers dataset", () => {
  it("có đủ 8 trận lớn, mã IAU không trùng", () => {
    assert.equal(METEOR_SHOWERS.length, 8);
    assert.deepEqual(
      METEOR_SHOWERS.map((s) => s.code).sort(),
      ["ETA", "GEM", "LEO", "LYR", "ORI", "PER", "QUA", "URS"],
    );
    for (const shower of METEOR_SHOWERS) {
      assert.equal(findShower(shower.id), shower);
      assert.ok(shower.zhr > 0 && shower.speedKmS > 0);
      assert.ok(shower.radiantConstellationId.startsWith("const-"));
    }
  });
});

describe("showerActivityAt — Geminids", () => {
  const geminids = findShower("geminids")!;

  it("đang hoạt động đúng đêm cực điểm 13/12/2026 19:00", () => {
    const activity = showerActivityAt(geminids, local(2026, 12, 13, 19));
    assert.ok(activity);
    // Nội suy: f = 6 ngày 19 giờ / 10 ngày ≈ 0,679 → RA ≈ 113,2°.
    assert.ok(Math.abs(activity.radiantRaDeg - 113.2) < 0.3);
    assert.ok(Math.abs(activity.radiantDecDeg - 32.3) < 0.3);
    assert.ok(Math.abs(activity.daysToPeak) < 0.1);
    assert.equal(activity.peak.getDate(), 13);
    assert.equal(activity.peak.getMonth(), 11);
    assert.equal(activity.peak.getHours(), 19);
  });

  it("ngoài cửa sổ thì không hoạt động", () => {
    assert.equal(showerActivityAt(geminids, local(2026, 12, 6, 23)), null);
    assert.equal(showerActivityAt(geminids, local(2026, 12, 20, 12)), null);
    // Đúng nửa đêm bắt đầu/kết thúc: bất đẳng thức nghiêm ngặt như engine.
    assert.equal(showerActivityAt(geminids, local(2026, 12, 7, 0)), null);
    assert.equal(showerActivityAt(geminids, local(2026, 12, 17, 0)), null);
  });

  it("điểm phát xạ nội suy đúng hai đầu mút", () => {
    const start = showerActivityAt(geminids, local(2026, 12, 7, 0, 1));
    assert.ok(start);
    assert.ok(Math.abs(start.radiantRaDeg - 103) < 0.1);
    const end = showerActivityAt(geminids, local(2026, 12, 16, 23, 59));
    assert.ok(end);
    assert.ok(Math.abs(end.radiantRaDeg - 118) < 0.1);
    assert.ok(Math.abs(end.radiantDecDeg - 32) < 0.1);
  });

  it("daysToPeak dương trước cực điểm, âm sau cực điểm", () => {
    const before = showerActivityAt(geminids, local(2026, 12, 10, 19));
    assert.ok(before && Math.abs(before.daysToPeak - 3) < 0.01);
    const after = showerActivityAt(geminids, local(2026, 12, 15, 19));
    assert.ok(after && Math.abs(after.daysToPeak + 2) < 0.01);
  });
});

describe("showerActivityAt — Quadrantids vắt qua năm mới", () => {
  const quadrantids = findShower("quadrantids")!;

  it("hoạt động cả 31/12 lẫn đầu tháng 1 (mùa vắt năm)", () => {
    assert.ok(showerActivityAt(quadrantids, local(2026, 12, 31, 20)));
    assert.ok(showerActivityAt(quadrantids, local(2027, 1, 5, 20)));
  });

  it("cực điểm tháng 1 thuộc mùa bắt đầu từ tháng 12 năm trước", () => {
    const activity = showerActivityAt(quadrantids, local(2026, 12, 31, 19));
    assert.ok(activity);
    assert.equal(activity.peak.getFullYear(), 2027);
    assert.equal(activity.peak.getMonth(), 0);
    assert.equal(activity.peak.getDate(), 3);
    assert.ok(Math.abs(activity.daysToPeak - 3) < 0.01);
  });

  it("không hoạt động giữa tháng 12 hay giữa tháng 1", () => {
    assert.equal(showerActivityAt(quadrantids, local(2026, 12, 15)), null);
    assert.equal(showerActivityAt(quadrantids, local(2027, 1, 15)), null);
  });
});

describe("activeShowersAt", () => {
  it("đêm 13/12/2026 chỉ có Geminids trong 8 trận", () => {
    const active = activeShowersAt(local(2026, 12, 13, 19));
    assert.deepEqual(
      active.map((a) => a.shower.id),
      ["geminids"],
    );
  });

  it("ngày 17/12 giao mùa: Geminids đã tắt, Ursids vừa mở", () => {
    const active = activeShowersAt(local(2026, 12, 17, 12));
    assert.deepEqual(
      active.map((a) => a.shower.id),
      ["ursids"],
    );
  });

  it("Perseids giữa tháng 8: điểm phát xạ gần mốc IMO", () => {
    const active = activeShowersAt(local(2026, 8, 12, 22));
    assert.equal(active.length, 1);
    const perseids = active[0];
    assert.equal(perseids.shower.id, "perseids");
    // f = 26,9/38 ngày ≈ 0,71 → RA ≈ 46°, xích vĩ ≈ +55,7°.
    assert.ok(Math.abs(perseids.radiantRaDeg - 46) < 1.5);
    assert.ok(Math.abs(perseids.radiantDecDeg - 55.7) < 1);
    assert.ok(Math.abs(perseids.daysToPeak) < 1);
  });

  it("mùa xuân không có trận nào trong 8 trận", () => {
    assert.deepEqual(activeShowersAt(local(2026, 3, 10, 21)), []);
  });
});
