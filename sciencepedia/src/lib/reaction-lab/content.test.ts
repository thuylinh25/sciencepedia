import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ELEMENT_BY_SYMBOL } from "../periodic-table/elements";
import { LESSONS, REACTION_CONTENT, WATER_LESSON_STEPS } from "./content";
import { REACTIONS, atomTotals } from "./reactions";
import type { ReactionId } from "./reactions";

/**
 * Khoá dữ liệu bài học dẫn dắt: cả 21 phản ứng của danh mục đều phải có
 * một bài học 5 bước song ngữ hoàn chỉnh, hai nguyên tử “nhân vật” của
 * bước 1–2 phải là nguyên tố thật của vế chất tham gia, và bài nước —
 * bài gốc — không được lệch khỏi định nghĩa đã lên sóng ở Phase 1.
 */

describe("LESSONS — đủ bài cho cả danh mục", () => {
  it("mỗi phản ứng trong REACTIONS có đúng một bài học", () => {
    assert.deepEqual(
      Object.keys(LESSONS).sort(),
      REACTIONS.map((r) => r.id).sort(),
    );
  });

  it("mỗi bài có đúng 5 bước, mọi trường song ngữ đều không rỗng", () => {
    for (const reaction of REACTIONS) {
      const lesson = LESSONS[reaction.id];
      assert.equal(lesson.steps.length, 5, `${reaction.id}: phải có 5 bước`);
      lesson.steps.forEach((step, i) => {
        for (const field of ["title", "body", "detail"] as const) {
          assert.ok(step[field].vi.trim().length > 0, `${reaction.id} bước ${i + 1}: ${field}.vi rỗng`);
          assert.ok(step[field].en.trim().length > 0, `${reaction.id} bước ${i + 1}: ${field}.en rỗng`);
        }
      });
    }
  });

  it("khung 5 bước khớp bài nước: bước 1 khám phá nguyên tử, bước 5 phương trình cân bằng", () => {
    for (const reaction of REACTIONS) {
      const steps = LESSONS[reaction.id].steps;
      assert.equal(steps[0].title.vi, "Khám phá nguyên tử", reaction.id);
      assert.equal(steps[1].title.vi, "Electron hoá trị", reaction.id);
      assert.equal(steps[2].title.vi, "Hình thành liên kết", reaction.id);
      assert.equal(steps[4].title.vi, "Phương trình cân bằng", reaction.id);
    }
  });

  it("các nguyên tử nhân vật là nguyên tố thật thuộc vế chất tham gia", () => {
    for (const reaction of REACTIONS) {
      const lesson = LESSONS[reaction.id];
      const symbols = lesson.atomElements.filter((symbol) => symbol !== undefined);
      assert.ok(symbols.length === 2 || symbols.length === 3, reaction.id);
      assert.equal(new Set(symbols).size, symbols.length, reaction.id);
      const reactantElements = new Set(Object.keys(atomTotals(reaction.reactants)));
      for (const symbol of symbols) {
        assert.ok(ELEMENT_BY_SYMBOL.has(symbol), `${reaction.id}: ${symbol} không có trong bộ dữ kiện nguyên tố`);
        assert.ok(reactantElements.has(symbol), `${reaction.id}: ${symbol} không thuộc chất tham gia`);
      }
    }
  });

  it("quang hợp, hô hấp, đốt etanol: H có mặt trên sân khấu nguyên tử", () => {
    for (const id of ["photosynthesis", "respiration", "ethanol-combustion"] as const) {
      assert.deepEqual(LESSONS[id].atomElements, ["C", "O", "H"], id);
    }
  });

  it("bài nước giữ nguyên định nghĩa gốc của Phase 1", () => {
    assert.equal(LESSONS.water.steps, WATER_LESSON_STEPS);
    assert.deepEqual(LESSONS.water.atomElements, ["O", "H"]);
    assert.equal(WATER_LESSON_STEPS.length, 5);
  });
});

describe("trung thực hoá học trong nội dung bài học", () => {
  const stepBody = (id: ReactionId, idx: number) => LESSONS[id].steps[idx].body;
  const stepDetail = (id: ReactionId, idx: number) => LESSONS[id].steps[idx].detail;

  it("muối: bước cấu trúc nói rõ không tồn tại phân tử NaCl", () => {
    assert.match(stepBody("salt", 3).vi, /Không tồn tại “một phân tử NaCl”/);
    assert.match(stepBody("salt", 3).en, /no such thing as “one NaCl molecule”/);
  });

  it("CO₂: bước cấu trúc ghi góc thẳng 180°", () => {
    assert.match(stepBody("carbon-dioxide", 3).vi, /180°/);
    assert.match(stepBody("carbon-dioxide", 3).en, /180°/);
  });

  it("amoniac: bước cấu trúc ghi góc ~107° và cặp tự do", () => {
    assert.match(stepBody("ammonia", 3).vi, /107°/);
    assert.match(stepBody("ammonia", 3).vi, /cặp electron tự do/i);
    assert.match(stepBody("ammonia", 3).en, /107°/);
    assert.match(stepBody("ammonia", 3).en, /lone pair/i);
  });

  it("gỉ sắt: bước phương trình luôn gắn nhãn đơn giản hoá", () => {
    const rust = LESSONS.rust.steps;
    assert.match(rust[4].body.vi, /đơn giản hoá/);
    assert.match(rust[4].body.en, /simplified/);
    assert.match(rust[3].detail.vi, /Fe₂O₃·xH₂O/);
  });

  it("metan: bước cấu trúc ghi góc tứ diện 109,5°, bước cuối cảnh báo CO", () => {
    assert.match(stepBody("methane-combustion", 3).vi, /109,5°/);
    assert.match(stepBody("methane-combustion", 3).en, /109\.5°/);
    assert.match(stepDetail("methane-combustion", 4).vi, /cacbon monoxit CO/);
    assert.match(stepDetail("methane-combustion", 4).vi, /cực độc/);
    assert.match(stepDetail("methane-combustion", 4).en, /carbon monoxide, CO/);
    assert.match(stepDetail("methane-combustion", 4).en, /poisonous/);
  });

  it("điện phân: nói rõ cần năng lượng điện và tỉ lệ thể tích 2:1", () => {
    assert.match(stepBody("electrolysis", 2).vi, /năng lượng điện/);
    assert.match(stepBody("electrolysis", 2).en, /electrical energy/i);
    assert.match(stepBody("electrolysis", 3).vi, /2:1/);
    assert.match(stepBody("electrolysis", 3).en, /2:1/);
  });

  it("magie: bước cấu trúc nói rõ không có phân tử MgO rời, có cảnh báo lửa sáng", () => {
    assert.match(stepBody("magnesium", 3).vi, /không.*phân tử MgO/i);
    assert.match(stepBody("magnesium", 3).en, /no.*MgO molecule/i);
    const all = LESSONS.magnesium.steps
      .map((s) => `${s.body.vi} ${s.detail.vi}`)
      .join(" ");
    assert.match(all, /không.*nhìn trực tiếp/i);
  });

  it("kẽm + axit: trung thực về ion trong dung dịch và nhãn đơn giản hoá", () => {
    const all = LESSONS["zinc-acid"].steps
      .map((s) => `${s.body.vi} ${s.detail.vi}`)
      .join(" ");
    assert.match(all, /Zn²⁺/);
    assert.match(all, /H₃O⁺/);
    assert.match(all, /đơn giản hoá/i);
    assert.match(all, /Zn \+ 2H⁺ → Zn²⁺ \+ H₂/);
  });

  it("REACTION_CONTENT đủ cho cả 21 phản ứng (chip bài học lấy tên từ đây)", () => {
    for (const reaction of REACTIONS) {
      const content = REACTION_CONTENT[reaction.id];
      assert.ok(content.name.vi.length > 0 && content.name.en.length > 0, reaction.id);
      assert.ok(content.tagline.vi.length > 0 && content.tagline.en.length > 0, reaction.id);
      assert.ok(content.fact.vi.length > 0 && content.fact.en.length > 0, reaction.id);
      for (const depth of ["simple", "intermediate", "advanced"] as const) {
        assert.ok(content.why[depth].vi.length > 0, `${reaction.id} why.${depth}.vi`);
        assert.ok(content.why[depth].en.length > 0, `${reaction.id} why.${depth}.en`);
      }
    }
  });

  it("mọi phản ứng simplified đều nói rõ đơn giản hoá ở bước phương trình", () => {
    for (const reaction of REACTIONS) {
      if (!reaction.simplified) continue;
      const step5 = LESSONS[reaction.id].steps[4];
      assert.match(step5.body.vi, /đơn giản hoá/i, reaction.id);
      assert.match(step5.body.en, /simplified/i, reaction.id);
    }
  });
});
