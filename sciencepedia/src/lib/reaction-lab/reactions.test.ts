import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  REACTIONS,
  atomTotals,
  matchReaction,
  parseFormula,
  reactantRatio,
  reducedRatio,
} from "./reactions";

describe("parseFormula", () => {
  it("đếm nguyên tử trong công thức đơn giản", () => {
    assert.deepEqual(parseFormula("H2O"), { H: 2, O: 1 });
    assert.deepEqual(parseFormula("CO2"), { C: 1, O: 2 });
    assert.deepEqual(parseFormula("Na"), { Na: 1 });
    assert.deepEqual(parseFormula("Cl2"), { Cl: 2 });
    assert.deepEqual(parseFormula("NH3"), { N: 1, H: 3 });
  });

  it("xử lý ngoặc có hệ số — Fe(OH)3 là Fe 1, O 3, H 3", () => {
    assert.deepEqual(parseFormula("Fe(OH)3"), { Fe: 1, O: 3, H: 3 });
    assert.deepEqual(parseFormula("Ca(OH)2"), { Ca: 1, O: 2, H: 2 });
  });

  it("ném lỗi với công thức sai cú pháp", () => {
    assert.throws(() => parseFormula("H2O)"));
    assert.throws(() => parseFormula("2H"));
  });
});

describe("cân bằng phương trình — dữ kiện khoá của danh mục", () => {
  it("cả 5 phản ứng đều cân bằng nguyên tử hai vế", () => {
    for (const reaction of REACTIONS) {
      const left = atomTotals(reaction.reactants);
      const right = atomTotals(reaction.products);
      assert.deepEqual(
        left,
        right,
        `${reaction.id}: vế trái ${JSON.stringify(left)} ≠ vế phải ${JSON.stringify(right)}`,
      );
    }
  });

  it("muối là 2Na + Cl2 → 2NaCl — clo ở dạng phân tử đôi", () => {
    const salt = REACTIONS.find((r) => r.id === "salt")!;
    assert.deepEqual(salt.reactants, [
      { coefficient: 2, formula: "Na" },
      { coefficient: 1, formula: "Cl2" },
    ]);
    assert.deepEqual(salt.products, [{ coefficient: 2, formula: "NaCl" }]);
  });

  it("gỉ sắt gắn cờ simplified và sản phẩm là Fe(OH)3", () => {
    const rust = REACTIONS.find((r) => r.id === "rust")!;
    assert.equal(rust.simplified, true);
    assert.deepEqual(rust.products, [{ coefficient: 4, formula: "Fe(OH)3" }]);
    for (const other of REACTIONS) {
      if (other.id !== "rust") assert.equal(other.simplified, undefined);
    }
  });

  it("tỉ lệ rút gọn của từng phản ứng đúng như phương trình cân bằng", () => {
    const byId = Object.fromEntries(
      REACTIONS.map((r) => [r.id, reactantRatio(r)] as const),
    );
    assert.deepEqual(byId["water"], { H: 2, O: 1 });
    assert.deepEqual(byId["salt"], { Na: 1, Cl: 1 });
    assert.deepEqual(byId["carbon-dioxide"], { C: 1, O: 2 });
    assert.deepEqual(byId["ammonia"], { N: 1, H: 3 });
    assert.deepEqual(byId["rust"], { Fe: 1, O: 3, H: 3 });
  });
});

describe("reducedRatio", () => {
  it("rút gọn theo ước chung lớn nhất, bỏ qua số 0", () => {
    assert.deepEqual(reducedRatio({ H: 4, O: 2 }), { H: 2, O: 1 });
    assert.deepEqual(reducedRatio({ H: 6, O: 0, N: 2 }), { H: 3, N: 1 });
    assert.deepEqual(reducedRatio({}), {});
  });
});

describe("matchReaction", () => {
  it("workspace trống → empty", () => {
    assert.deepEqual(matchReaction({}), { type: "empty" });
    assert.deepEqual(matchReaction({ H: 0, O: 0 }), { type: "empty" });
  });

  it("khớp cả 5 phản ứng từ đa tập chất tham gia đúng tỉ lệ", () => {
    // Nước: đúng tỉ lệ phân tử (2H + 1O) và đúng phương trình đầy đủ (4H + 2O).
    assert.equal(matchReaction({ H: 2, O: 1 }).type, "match");
    const water = matchReaction({ H: 4, O: 2 });
    assert.equal(water.type, "match");
    if (water.type === "match") assert.equal(water.reaction.id, "water");
    // Muối: Na:Cl = 1:1.
    const salt = matchReaction({ Na: 2, Cl: 2 });
    assert.equal(salt.type, "match");
    if (salt.type === "match") assert.equal(salt.reaction.id, "salt");
    assert.equal(matchReaction({ Na: 1, Cl: 1 }).type, "match");
    // CO2: C:O = 1:2.
    const co2 = matchReaction({ C: 1, O: 2 });
    assert.equal(co2.type, "match");
    if (co2.type === "match") assert.equal(co2.reaction.id, "carbon-dioxide");
    // Amoniac: N:H = 1:3.
    const nh3 = matchReaction({ N: 2, H: 6 });
    assert.equal(nh3.type, "match");
    if (nh3.type === "match") assert.equal(nh3.reaction.id, "ammonia");
    // Gỉ sắt: Fe:O:H = 1:3:3.
    const rust = matchReaction({ Fe: 4, O: 12, H: 12 });
    assert.equal(rust.type, "match");
    if (rust.type === "match") assert.equal(rust.reaction.id, "rust");
    assert.equal(matchReaction({ Fe: 1, O: 3, H: 3 }).type, "match");
  });

  it("tỉ lệ sai thì KHÔNG khớp", () => {
    assert.equal(matchReaction({ H: 1, O: 1 }).type, "none"); // nước cần 2:1
    assert.equal(matchReaction({ H: 2, O: 2 }).type, "none");
    assert.equal(matchReaction({ Na: 2, Cl: 1 }).type, "none"); // muối cần 1:1
    assert.equal(matchReaction({ C: 2, O: 2 }).type, "none"); // CO2 cần 1:2
    assert.equal(matchReaction({ N: 1, H: 2 }).type, "none"); // NH3 cần 1:3
    assert.equal(matchReaction({ Fe: 1, O: 2, H: 2 }).type, "none"); // gỉ cần 1:3:3
  });

  it("tổ hợp ngoài danh mục → none, không bịa phản ứng", () => {
    assert.equal(matchReaction({ K: 1, Br: 1 }).type, "none");
    assert.equal(matchReaction({ K: 2, Br: 2 }).type, "none");
    assert.equal(matchReaction({ H: 2, O: 1, C: 1 }).type, "none"); // thừa C
    assert.equal(matchReaction({ Na: 1, Cl: 1, O: 1 }).type, "none"); // thừa O
  });

  it("thiếu một nguyên tố nhưng đúng tỉ lệ → partial gợi ý đúng phản ứng", () => {
    const onlyH = matchReaction({ H: 2 });
    assert.equal(onlyH.type, "partial");
    if (onlyH.type === "partial") {
      assert.equal(onlyH.reaction.id, "water");
      assert.deepEqual(onlyH.missing, ["O"]);
    }
    const feO = matchReaction({ Fe: 1, O: 3 });
    assert.equal(feO.type, "partial");
    if (feO.type === "partial") {
      assert.equal(feO.reaction.id, "rust");
      assert.deepEqual(feO.missing, ["H"]);
    }
    const onlyNa = matchReaction({ Na: 3 });
    assert.equal(onlyNa.type, "partial");
    if (onlyNa.type === "partial") {
      assert.equal(onlyNa.reaction.id, "salt");
      assert.deepEqual(onlyNa.missing, ["Cl"]);
    }
  });

  it("đúng hướng nhiều phản ứng cùng lúc thì không đoán", () => {
    // Chỉ có O: đi đúng hướng nước, CO2 và gỉ cùng lúc → none, không gợi ý bừa.
    assert.equal(matchReaction({ O: 2 }).type, "none");
  });
});
