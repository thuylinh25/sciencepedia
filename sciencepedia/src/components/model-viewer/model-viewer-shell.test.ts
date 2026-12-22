import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Tràn viền 32 trang mô hình Thế giới vi mô (Linh duyệt 2026-12-14):
 * khoá các bất biến bố cục ở mức nguồn — sân khấu sát mép trừ thanh
 * tab dưới (công thức Hệ Mặt Trời), chip tiêu đề + pill kính + ẩn
 * giao diện, panel lớp phủ (cột phải desktop / sheet peek mobile),
 * ghi chú trình bày + ghi công luôn tới được, và biến thể DNA giữ
 * panel 4 tab trong cùng khung.
 */

const read = (rel: string) =>
  readFileSync(path.join(process.cwd(), rel), "utf8");

const shell = read("src/components/model-viewer/model-viewer-shell.tsx");
const dna = read("src/components/micro-world/dna/dna-experience.tsx");
const typePage = read("src/app/[locale]/micro-world/[type]/page.tsx");
const animalPage = read("src/app/[locale]/micro-world/animal-cell/page.tsx");
const cellViewer = read("src/components/micro-world/cell-type-viewer.tsx");

test("sân khấu tràn viền qua StageFrame dùng chung, fullscreen một bản", () => {
  // P2-3: công thức chiều cao (trừ header + thanh tab dưới) sống ở
  // StageFrame, fullscreen sống ở immersive-chrome — vỏ không chép lại.
  assert.ok(shell.includes("<StageFrame"), "vỏ phải dùng StageFrame");
  assert.ok(shell.includes("useStageFullscreen"));
  assert.ok(!shell.includes("requestFullscreen"), "fullscreen không chép ở vỏ");
  assert.ok(!shell.includes("100dvh-64px"), "công thức chiều cao không chép ở vỏ");
  assert.ok(shell.includes("data-model-stage"));
  const frame = read("src/components/immersive/stage-frame.tsx");
  assert.ok(
    frame.includes("h-[calc(100dvh-64px-46px-env(safe-area-inset-top)-env(safe-area-inset-bottom))]"),
    "StageFrame giữ công thức trừ thanh tab dưới",
  );
  assert.ok(frame.includes("lg:h-[calc(100dvh-80px-env(safe-area-inset-top))]"));
});

test("chip tiêu đề, pill kính, ẩn giao diện H/Esc qua immersive-chrome", () => {
  for (const piece of [
    "useImmersiveChrome",
    "GlassPill",
    "HideUiButton",
    "RestoreUiButton",
    "data-chrome-hidden",
    "scaleLabel",
  ]) {
    assert.ok(shell.includes(piece), `vỏ thiếu ${piece}`);
  }
});

test("panel lớp phủ: cột phải 364px desktop, sheet mobile thu gọn mặc định", () => {
  assert.ok(shell.includes("lg:w-[364px]"), "panel desktop phải rộng 364px");
  assert.ok(shell.includes("lg:right-[396px]"), "vùng vẽ phải chừa panel");
  // Mobile (Linh 20:51 22/12/2026): panel thu gọn mặc định, không
  // thanh peek thường trực — vùng vẽ chỉ chừa pill một hàng ở đáy
  // (bottom-[72px]) và chip tiêu đề một hàng ở đỉnh (top-[64px]);
  // DNA chừa thêm hàng chuyển chế độ (top-[108px]). Px cố định.
  assert.ok(shell.includes("bottom-[72px]"), "vùng vẽ mobile chỉ chừa pill một hàng");
  assert.ok(!shell.includes("bottom-[124px]"), "không chừa peek thường trực nữa");
  assert.ok(shell.includes('mobileCanvasTopClass = "top-[64px]"'), "vùng vẽ mobile phải chừa chip tiêu đề");
  assert.ok(dna.includes('mobileCanvasTopClass="top-[108px]"'), "DNA chừa thêm hàng chip chế độ");
  assert.ok(shell.includes('sheetOpen ? "flex" : "hidden"'), "đầu sheet chỉ hiện khi panel mở");
  assert.ok(dna.includes("Eye"), "nút Hiển thị DNA nằm trong pill điều khiển");
  assert.ok(shell.includes("useCompactDefaultHidden(chrome)"), "mobile mặc định chỉ icon mắt");
  assert.ok(shell.includes("RestoreUiButton"), "bấm mắt mở khung điều hướng");
  assert.ok(shell.includes("HideUiButton"), "bấm mắt gạch ẩn lại");
  assert.ok(shell.includes("aria-expanded={sheetOpen}"));
  assert.ok(shell.includes("peek.title") && shell.includes("peek.summary"));
  assert.ok(shell.includes("onPointerUp"), "peek phải kéo được");
});

test("ghi công là SourceNote ngoài chrome, khung chỉ còn dòng nguồn", () => {
  assert.ok(shell.includes("footerNote"), "vỏ phải render footerNote");
  assert.ok(
    shell.includes('<SourceNote') && shell.includes('variant="panel"'),
    "footerNote phải qua SourceNote (không mang data-chrome)",
  );
  assert.ok(
    !cellViewer.includes("presentationNote") &&
      cellViewer.includes("type.credit"),
    "viewer loại tế bào: khung chỉ dòng ghi công, không ghi chú dài",
  );
  assert.ok(
    !dna.includes("presentationNote") && dna.includes("type.credit"),
    "DNA: khung chỉ dòng ghi công PDB, không ghi chú dài",
  );
});

test("biến thể DNA: cùng khung, panel 4 tab + intro ẩn panel", () => {
  assert.ok(dna.includes("ModelStageFrame"));
  assert.ok(dna.includes("panelHidden={inIntro}"));
  assert.ok(dna.includes("<DnaPanel"));
  assert.ok(dna.includes("DnaModeSwitch"));
  assert.ok(dna.includes("startExploring"));
});

test("trang mô hình: H1 sr-only, sân khấu trước container nội dung", () => {
  for (const [name, page] of [
    ["[type]", typePage],
    ["animal-cell", animalPage],
  ] as const) {
    assert.ok(page.includes('className="sr-only"'), `${name} thiếu H1 sr-only`);
    const stage = page.search(/CellTypeViewer|DnaExperience|AnimalCell/);
    const container = page.indexOf("container-page");
    assert.ok(
      stage !== -1 && container !== -1 && stage < container,
      `${name}: sân khấu phải đứng trước container nội dung`,
    );
  }
});
