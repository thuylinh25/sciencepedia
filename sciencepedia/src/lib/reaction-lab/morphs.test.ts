import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { expansionMorph } from "./morphs";
import { REACTIONS, atomTotals } from "./reactions";

/**
 * Khoá cảnh morph của 12 phản ứng mở rộng: số nguyên tử trên sân khấu
 * phải khớp đúng phương trình cân bằng (nguyên tử không sinh ra, không
 * mất đi — kể cả cảnh 36 nguyên tử của quang hợp/hô hấp), và mọi liên
 * kết phải trỏ vào nguyên tử có thật.
 */

const EXPANSION_IDS = [
  "photosynthesis",
  "respiration",
  "limestone-acid",
  "iron-copper-sulfate",
  "precipitation",
  "peroxide-decomposition",
  "neutralisation",
  "quicklime",
  "limewater",
  "ammonia-hydrochloric",
  "ethanol-combustion",
  "zinc-copper-sulfate",
] as const;

describe("expansionMorph — cảnh 12 phản ứng mở rộng", () => {
  it("đủ cảnh cho 12 phản ứng mới, 9 phản ứng gốc trả null", () => {
    for (const id of EXPANSION_IDS) {
      assert.ok(expansionMorph(id), `${id} thiếu cảnh morph`);
    }
    for (const reaction of REACTIONS) {
      if (!(EXPANSION_IDS as readonly string[]).includes(reaction.id)) {
        assert.equal(expansionMorph(reaction.id), null, reaction.id);
      }
    }
  });

  it("số nguyên tử từng nguyên tố trên sân khấu khớp phương trình", () => {
    for (const id of EXPANSION_IDS) {
      const reaction = REACTIONS.find((r) => r.id === id)!;
      const morph = expansionMorph(id)!;
      const counts: Record<string, number> = {};
      for (const atom of morph.atoms) {
        counts[atom.symbol] = (counts[atom.symbol] ?? 0) + 1;
      }
      assert.deepEqual(counts, atomTotals(reaction.reactants), id);
      assert.deepEqual(counts, atomTotals(reaction.products), id);
    }
  });

  it("quang hợp/hô hấp diễn đủ 36 nguyên tử, không cắt bớt", () => {
    assert.equal(expansionMorph("photosynthesis")!.atoms.length, 36);
    assert.equal(expansionMorph("respiration")!.atoms.length, 36);
  });

  it("mọi liên kết trỏ vào nguyên tử có thật, không tự nối chính nó", () => {
    for (const id of EXPANSION_IDS) {
      const morph = expansionMorph(id)!;
      for (const bond of morph.bonds) {
        assert.ok(bond.a >= 0 && bond.a < morph.atoms.length, id);
        assert.ok(bond.b >= 0 && bond.b < morph.atoms.length, id);
        assert.notEqual(bond.a, bond.b, id);
      }
      // Cả hai phía đều có liên kết (trừ cụm ion thuần — ở đây phản ứng
      // nào cũng có ít nhất một liên kết cộng hoá trị mỗi phía).
      assert.ok(morph.bonds.some((b) => b.side === "reactant"), id);
      assert.ok(morph.bonds.some((b) => b.side === "product"), id);
    }
  });

  it("nguyên tử không đứng yên tại chỗ — cảnh thật sự morph", () => {
    for (const id of EXPANSION_IDS) {
      const morph = expansionMorph(id)!;
      const moved = morph.atoms.filter(
        (a) =>
          Math.hypot(a.to[0] - a.from[0], a.to[1] - a.from[1], a.to[2] - a.from[2]) >
          0.1,
      );
      assert.ok(moved.length >= morph.atoms.length / 2, id);
    }
  });
});
