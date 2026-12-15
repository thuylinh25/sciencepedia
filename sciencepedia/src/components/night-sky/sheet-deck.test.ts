import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Kiểm toán UX di động 2026-12-09, C-3 + §13.5 (Medium #2 phần 3):
 * bầu trời đêm phải hết cảnh hai lớp đáy chồng nhau — sàn thời gian
 * nổi riêng (~58px) lơ lửng trên nấc peek của sheet (68px). Khuôn
 * chốt: sàn GỘP vào peek của sheet (một lớp đáy duy nhất), người dùng
 * kéo/chạm chỉ còn HAI nấc peek / expanded 55dvh, và `full` 88dvh chỉ
 * là trạng thái chương trình đặt cho nội dung đọc dài (sổ tay chòm
 * sao). Các test này khoá khuôn ở mức class/cấu trúc như
 * info-sheet.test.ts: ai dựng lại lớp sàn nổi trên điện thoại, thêm
 * nấc người dùng thứ ba, hay cho full quay lại chu trình kéo/chạm là
 * test đỏ.
 */

const read = (rel: string) =>
  readFileSync(path.join(process.cwd(), rel), "utf8");

const src = read("src/components/night-sky/night-sky.tsx");

test("sheet night-sky: hai nấc người dùng peek/expanded, full là trạng thái nội dung", () => {
  assert.ok(
    src.includes('type SheetSnap = "peek" | "expanded" | "full"'),
    "SheetSnap gồm peek/expanded + full nội dung",
  );
  assert.ok(
    src.includes(
      'const USER_SHEET_ORDER: readonly SheetSnap[] = ["peek", "expanded"]',
    ),
    "chu trình người dùng chỉ có peek/expanded",
  );
  assert.ok(!src.includes('"half"'), "nấc half cũ đã bỏ hẳn");
  assert.ok(
    src.includes('"max-lg:h-[7.25rem]"'),
    "peek 7.25rem: tay cầm + tiêu đề + hàng sàn thời gian",
  );
  assert.ok(src.includes('"max-lg:h-[min(55dvh,20rem)]"'), "expanded cao 55dvh");
  assert.ok(
    src.includes('"max-lg:h-[min(88dvh,24rem)]"'),
    "full 88dvh vẫn còn cho trạng thái nội dung",
  );
});

test("sheet night-sky: full chỉ do chương trình đặt (sổ tay), không nằm trong kéo/chạm", () => {
  const fullSets = src.match(/setSheetSnap\("full"\)/g) ?? [];
  assert.equal(
    fullSets.length,
    2,
    "full chỉ được đặt khi mở sổ tay + chi tiết sổ tay",
  );
  assert.ok(
    src.includes('if (snap === "full") return dy < 0 ? "full" : "expanded"'),
    "kéo từ full: xuống về expanded, lên giữ nguyên — full không là đích kéo",
  );
  assert.ok(
    src.includes('snap === "full"\n                  ? "expanded"'),
    "chạm từ full về expanded, không luân phiên qua full",
  );
});

test("sky deck: gộp vào peek của sheet, cùng component + cùng handler", () => {
  const decks = src.match(/<SkyDeck/g) ?? [];
  assert.equal(
    decks.length,
    2,
    "SkyDeck dùng ở hai nơi: trong khung (desktop/toàn màn hình) + trong peek",
  );
  for (const prop of [
    "onSeekMinutes={seekMinutes}",
    "onTogglePlay={togglePlay}",
    "onStep={stepMinutes}",
    "onSpeedChange={setSpeed}",
  ]) {
    assert.equal(
      src.split(prop).length - 1,
      2,
      `${prop} phải được truyền y hệt cho cả hai bản sàn`,
    );
  }
  const peekDeckAt = src.indexOf("Sàn thời gian GỘP TRONG PEEK");
  assert.ok(peekDeckAt >= 0, "khối sàn trong peek có chú thích tại chỗ");
  const peekDeckBlock = src.slice(peekDeckAt, peekDeckAt + 1600);
  assert.ok(
    peekDeckBlock.includes('sheetSnap === "peek"'),
    "sàn trong sheet chỉ hiện ở nấc peek",
  );
  assert.ok(
    peekDeckBlock.includes("lg:hidden"),
    "sàn trong sheet chỉ dưới lg (desktop dùng sàn trong khung)",
  );
  assert.ok(
    peekDeckBlock.includes("!learnOpen"),
    "chế độ học không đặt sàn trong peek",
  );
});

test("sky deck: bản trong khung không còn nổi trên peek ở điện thoại", () => {
  const frameDeckAt = src.indexOf("Sàn điều khiển TRONG KHUNG TRỜI");
  assert.ok(frameDeckAt >= 0, "khối sàn trong khung có chú thích tại chỗ");
  const frameDeckBlock = src.slice(frameDeckAt, frameDeckAt + 1600);
  assert.ok(
    frameDeckBlock.includes("max-lg:hidden"),
    "dưới lg sàn trong khung ẩn (trừ toàn màn hình) — hết lớp nổi riêng",
  );
  assert.ok(
    frameDeckBlock.includes("isFullscreen"),
    "toàn màn hình vẫn giữ sàn trong khung vì sheet biến mất",
  );
});

test("ghi công ảnh: mobile nằm trong hàng tiêu đề sheet, không nổi giữa trời", () => {
  // Linh chụp 2026-12-12: "Ảnh: ESO/S. Brunier · CC BY 4.0" lơ lửng ở
  // bottom 9.5rem trên sheet. CC BY bắt buộc ghi nguồn nên dòng này phải
  // luôn hiện — nhưng ở mép sheet, không giữa khung trời.
  assert.ok(
    !src.includes('bottom-[9.5rem] left-3'),
    "không còn ghi công/trạng thái tải nổi ở bottom 9.5rem phía trái",
  );
  const sheetHeaderAt = src.indexOf("Hàng tiêu đề sheet");
  assert.ok(sheetHeaderAt >= 0, "hàng tiêu đề sheet có chú thích tại chỗ");
  const sheetHeaderBlock = src.slice(sheetHeaderAt, sheetHeaderAt + 1400);
  assert.ok(
    sheetHeaderBlock.includes('t("photoCreditShort")'),
    "ghi công rút gọn nằm trong hàng tiêu đề sheet",
  );
  assert.ok(
    sheetHeaderBlock.includes("photoActive || photoLoading"),
    "sheet hiện ghi công khi ảnh hiện, dòng chờ khi đang tải",
  );
  // Toàn màn hình sheet biến mất: bản trong khung sát trên sàn điều khiển.
  assert.ok(
    src.includes('bottom-[4.75rem] left-3'),
    "toàn màn hình: ghi công sát trên sàn điều khiển ở góc dưới-trái",
  );
  // Desktop giữ nguyên góc dưới-trái với bản ghi công đầy đủ.
  assert.ok(
    src.includes('bottom-3 left-3') && src.includes('t("photoCredit")'),
    "desktop: ghi công đầy đủ ở góc dưới-trái",
  );
});
