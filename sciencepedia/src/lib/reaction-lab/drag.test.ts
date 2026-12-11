import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { BUILD_TARGETS, KNOWN_BY_ID } from "./build";
import {
  DRAG_THRESHOLD_PX,
  exceedsDragThreshold,
  pointInRect,
  resolveDropAction,
  seedSymbolsForTarget,
} from "./drag";

describe("exceedsDragThreshold", () => {
  it("dưới ngưỡng vẫn là bấm/chạm, không thành kéo", () => {
    assert.equal(exceedsDragThreshold(0, 0), false);
    assert.equal(exceedsDragThreshold(3, 4), false); // đúng 5px < 6px
    assert.equal(exceedsDragThreshold(DRAG_THRESHOLD_PX, 0), false);
  });

  it("vượt ngưỡng theo bất kỳ hướng nào đều bắt đầu kéo", () => {
    assert.equal(exceedsDragThreshold(DRAG_THRESHOLD_PX + 1, 0), true);
    assert.equal(exceedsDragThreshold(0, -(DRAG_THRESHOLD_PX + 1)), true);
    assert.equal(exceedsDragThreshold(-5, -5), true); // đường chéo ~7,07px
  });
});

describe("pointInRect", () => {
  const rect = { left: 100, top: 50, right: 700, bottom: 650 };

  it("điểm trong khung và trên biên đều tính là thả trúng", () => {
    assert.equal(pointInRect(400, 350, rect), true);
    assert.equal(pointInRect(100, 50, rect), true);
    assert.equal(pointInRect(700, 650, rect), true);
  });

  it("điểm ngoài khung không tính", () => {
    assert.equal(pointInRect(99, 350, rect), false);
    assert.equal(pointInRect(701, 350, rect), false);
    assert.equal(pointInRect(400, 49, rect), false);
    assert.equal(pointInRect(400, 651, rect), false);
  });
});

describe("seedSymbolsForTarget", () => {
  it("mỗi đích phân tử thả đúng đa tập nguyên tử cấu thành", () => {
    for (const target of BUILD_TARGETS) {
      const symbols = seedSymbolsForTarget(target.id);
      if (!target.moleculeId) {
        assert.deepEqual(symbols, [], `đích ${target.id} không gieo nguyên tử`);
        continue;
      }
      const molecule = KNOWN_BY_ID.get(target.moleculeId)!;
      assert.deepEqual(
        [...symbols].sort(),
        [...molecule.atoms].sort(),
        `đích ${target.id} gieo đủ nguyên tử của ${molecule.formula}`,
      );
    }
  });

  it("H₂ gieo hai nguyên tử H chưa nối — đúng cảnh Linh kéo vào", () => {
    assert.deepEqual(seedSymbolsForTarget("h2"), ["H", "H"]);
    assert.deepEqual(seedSymbolsForTarget("ch4"), ["C", "H", "H", "H", "H"]);
  });

  it("id lạ trả mảng rỗng thay vì ném lỗi", () => {
    assert.deepEqual(seedSymbolsForTarget("khong-ton-tai"), []);
  });
});

describe("resolveDropAction", () => {
  it("nguyên tố Sandbox thả vào thì cộng vào khay Sandbox", () => {
    assert.deepEqual(
      resolveDropAction({ kind: "sandbox-element", symbol: "O" }),
      { type: "add-sandbox-element", symbol: "O" },
    );
  });

  it("nguyên tử ghép thả vào thì đặt một nguyên tử vào workspace", () => {
    assert.deepEqual(resolveDropAction({ kind: "build-atom", symbol: "Cl" }), {
      type: "add-build-atom",
      symbol: "Cl",
    });
  });

  it("phân tử đích thả vào thì chọn đích và gieo nguyên tử cấu thành", () => {
    assert.deepEqual(
      resolveDropAction({ kind: "build-target", targetId: "h2o" }),
      { type: "seed-build-target", targetId: "h2o", symbols: ["O", "H", "H"] },
    );
    assert.deepEqual(
      resolveDropAction({ kind: "build-target", targetId: "free" }),
      { type: "seed-build-target", targetId: "free", symbols: [] },
    );
  });
});
