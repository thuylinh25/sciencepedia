import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

import { buttonVariants } from "./button";

/**
 * Kiểm toán UX di động 2026-12-09, H-1 + §14F (Medium #4): sàn chạm
 * dùng chung nâng 40px → 44px dưới `lg` (Apple HIG / WCAG 2.5.5), mật
 * độ desktop từ `lg` giữ nguyên từng cỡ. Các test này khoá sàn đó ở
 * mức class: ai hạ một cỡ nút xuống dưới 44px dưới lg, gỡ chip/slider
 * dùng chung, hay hạ luật hộp chạm của thanh trượt là test đỏ — thay
 * vì chờ đợt quét UX tiếp theo phát hiện lại.
 */

const read = (rel: string) =>
  readFileSync(path.join(process.cwd(), rel), "utf8");

test("ui/button: mọi cỡ dưới 44px ở desktop đều cao 44px dưới lg", () => {
  const def = buttonVariants({ size: "default" });
  assert.ok(def.includes("h-11"), "default phải h-11 dưới lg");
  assert.ok(def.includes("lg:h-10"), "default phải về h-10 từ lg");

  const sm = buttonVariants({ size: "sm" });
  assert.ok(sm.includes("h-11"), "sm phải h-11 dưới lg");
  assert.ok(sm.includes("lg:h-8"), "sm phải về h-8 từ lg");

  const icon = buttonVariants({ size: "icon" });
  assert.ok(icon.includes("size-11"), "icon phải size-11 dưới lg");
  assert.ok(icon.includes("lg:size-10"), "icon phải về size-10 từ lg");

  const iconSm = buttonVariants({ size: "icon-sm" });
  assert.ok(iconSm.includes("size-11"), "icon-sm phải size-11 dưới lg");
  assert.ok(iconSm.includes("lg:size-8"), "icon-sm phải về size-8 từ lg");
});

test("ui/button: cỡ lg/xl vốn ≥44px giữ nguyên ở mọi bề rộng", () => {
  assert.ok(buttonVariants({ size: "lg" }).includes("h-12"));
  assert.ok(buttonVariants({ size: "xl" }).includes("h-14"));
});

test("ui/select + ui/switch: cùng sàn 44px dưới lg, desktop giữ nguyên", () => {
  const select = read("src/components/ui/select.tsx");
  assert.ok(select.includes('"h-11 lg:h-8"'), "select sm: h-11 → lg:h-8");
  assert.ok(select.includes('"h-11 lg:h-10"'), "select default: h-11 → lg:h-10");

  const switchSrc = read("src/components/ui/switch.tsx");
  assert.ok(switchSrc.includes("h-11 w-14"), "switch: 56×44 dưới lg");
  assert.ok(switchSrc.includes("lg:h-5 lg:w-9"), "switch: 36×20 từ lg");
});

test("globals.css: hộp chạm của input[type=range] là 44px dưới lg", () => {
  const css = read("src/app/globals.css");
  assert.ok(
    css.includes('input[type="range"] {\n    min-height: 2.75rem;'),
    "luật range toàn cục phải là min-height 2.75rem (44px)",
  );
  assert.ok(
    css.includes(".ui-slider::-webkit-slider-thumb"),
    "globals phải có núm 24px cho ui/slider (WebKit)",
  );
  assert.ok(
    css.includes(".ui-slider::-moz-range-thumb"),
    "globals phải có núm 24px cho ui/slider (Firefox)",
  );
});

test("ui/chip: một đặc tả — 44px dưới lg, trạng thái qua prop selected", () => {
  const chip = read("src/components/ui/chip.tsx");
  assert.ok(chip.includes("max-lg:min-h-11"), "chip phải max-lg:min-h-11");
  assert.ok(chip.includes("aria-pressed"), "chip phải tự gắn aria-pressed");

  for (const page of [
    "src/components/animal-cell/organelle-panel.tsx",
    "src/components/micro-world/cell-type-panel.tsx",
    "src/components/night-sky/night-sky.tsx",
  ]) {
    assert.ok(
      read(page).includes('from "@/components/ui/chip"'),
      `${page} phải dùng ui/chip dùng chung`,
    );
  }
});

test("home/scale-track + scale-rail: ô trạm 84px, không đệm căn giữa, không nút /zoom (2026-12-12)", () => {
  // Brief redesign 2026-12-10 áp sàn 48px CỤC BỘ cho thẻ hành trình
  // (không nâng sàn 44px toàn site): ô trạm rộng 84px, vùng bấm là cả
  // ô cao ≥120px. Khoá ở mức class để một lần rút gọn vô ý không lặng
  // lẽ hạ chúng xuống dưới chuẩn đã duyệt.
  const track = read("src/components/home/scale-track.tsx");
  assert.ok(track.includes("w-[84px]"), "ô trạm phải rộng 84px");
  // MOB-13 (audit UX 2026-12-15): snap-proximity thay mandatory — snap
  // bắt buộc giành cử chỉ cuộn chéo trên điện thoại; proximity vẫn neo
  // trạm khi cuộn chậm tới gần.
  assert.ok(
    track.includes("snap-proximity") && !track.includes("snap-mandatory"),
    "rãnh phải snap-proximity, không snap-mandatory",
  );
  assert.ok(
    track.includes("min-h-[120px]"),
    "vùng bấm trạm phải cao ≥48px (120px cố định, không rem)",
  );
  // Ảnh chụp điện thoại thật 2026-12-12: đệm nửa khung hai đầu đẩy trạm
  // Nguyên tử vào giữa thẻ, nửa trái trống chết. Rãnh không được đệm
  // căn giữa trở lại; điểm snap chia đều quãng cuộn thật bằng
  // scroll-margin theo cqw (toán ở lib/scale-track-scroll.ts).
  assert.ok(
    !track.includes("px-[calc(50%"),
    "rãnh không được đệm nửa khung hai đầu (vùng trống chết)",
  );
  assert.ok(
    track.includes("scrollMarginLeft") && track.includes("100cqw"),
    "điểm snap phải chia đều quãng cuộn thật (scroll-margin cqw)",
  );

  // Nút "Đi trọn hành trình thu phóng" bị gỡ 2026-12-12 ở mọi bề ngang
  // (chỉ gỡ hiển thị — /zoom vẫn vào từ tab Hành trình + Công cụ).
  const rail = read("src/components/home/scale-rail.tsx");
  assert.ok(
    !rail.includes("railZoomLink"),
    "thẻ hành trình không còn nút Đi trọn hành trình thu phóng",
  );
});

test("layout/bottom-tab-bar: 5 tab, có Hành trình /zoom và arbitration thắng Công cụ (2026-12-10)", () => {
  // Tab Hành trình là cửa vào hạng nhất của /zoom trên điện thoại;
  // arbitration: /zoom phải sáng tab Hành trình, KHÔNG sáng Công cụ
  // (dù href của nó nằm trong SITE_TOOLS). Khoá ở mức mã nguồn để
  // một lần sắp xếp lại mảng tab không lặng lẽ nuốt mất ưu tiên này.
  const bar = read("src/components/layout/bottom-tab-bar.tsx");
  assert.ok(bar.includes('href: "/zoom"'), "tab bar phải có tab /zoom");
  assert.ok(
    bar.includes('t("journeyTab")'),
    "nhãn tab Hành trình phải là khoá nav.journeyTab",
  );
  assert.ok(
    bar.includes("!isZoomRoute"),
    "họ Công cụ phải loại /zoom (arbitration)",
  );
  const order = ['id: "home"', 'id: "journey"', 'id: "tools"', 'id: "articles"', 'id: "search"'];
  const positions = order.map((marker) => bar.indexOf(marker));
  assert.ok(
    positions.every((pos) => pos >= 0),
    "đủ 5 tab: home, journey, tools, articles, search",
  );
  assert.deepEqual(
    [...positions].sort((a, b) => a - b),
    positions,
    "thứ tự tab phải là Trang chủ · Hành trình · Công cụ · Bài viết · Tìm kiếm",
  );
});

test("tab đáy + footer + filter vi mô: không dính/tràn khi phóng chữ (22/12/2026)", () => {
  const bar = read("src/components/layout/bottom-tab-bar.tsx");
  assert.ok(bar.includes("grid grid-cols-5"), "năm ô tab đều nhau");
  assert.ok(bar.includes("FitTabLabel"), "nhãn tab tự co vừa ô");
  assert.ok(bar.includes("text-chrome"), "chữ tab px cố định");
  assert.ok(bar.includes("min-h-[46px]"), "vùng chạm tab 46px trên sàn 44px");
  const footer = read("src/components/layout/site-footer.tsx");
  assert.ok(footer.includes("min-h-[44px]"), "link footer chạm 44px cố định");
  assert.ok(footer.includes("break-words"), "chữ footer không tràn mép");
  const hub = read("src/components/micro-world/hub-browser.tsx");
  assert.ok(hub.includes("lg:sticky"), "filter vi mô chỉ sticky desktop");
  assert.ok(!hub.includes('"sticky top-16'), "filter vi mô không sticky mobile");
  assert.ok(hub.includes("overflow-x-auto"), "chip nhóm mobile một hàng cuộn ngang");
});

test("ui/slider: các thanh trượt DOM đã về component dùng chung", () => {
  for (const page of [
    "src/components/galaxy/milky-way.tsx",
    "src/components/solar/solar-system.tsx",
    "src/components/universe/universe.tsx",
    "src/components/human-atlas/human-atlas.tsx",
    "src/components/night-sky/sky-deck.tsx",
  ]) {
    assert.ok(
      read(page).includes('from "@/components/ui/slider"'),
      `${page} phải dùng ui/slider dùng chung`,
    );
  }
  // Ngoại lệ có chủ đích duy nhất: thanh thời gian khí hậu là lớp bắt
  // chạm vô hình phủ lên rãnh/núm vẽ tay — giữ input trần (xem chú
  // thích tại chỗ trong time-machine-bar.tsx).
  assert.ok(
    read("src/components/climate/time-machine-bar.tsx").includes(
      'type="range"',
    ),
    "climate giữ input trần có chủ đích",
  );
});

/**
 * Sàn chạm TOÀN CỤC (audit P2-6): quét tĩnh mọi thẻ tương tác trong
 * `src/**` — button/a/Link/input/select/summary — và đỏ nếu một thẻ
 * khai chiều cao dưới 44px (`h-*`/`size-*`/`min-h-*` < 11, hoặc đệm
 * dọc `py-0…1.5` không kèm chiều cao tối thiểu) mà không có sàn
 * `min-h-11`/`max-lg:min-h-11` (44px dưới lg, mật độ desktop giữ
 * nguyên như luật button/chip ở trên).
 *
 * Ngoại lệ có chủ đích, ghi rõ tại đây thay vì im lặng bỏ qua:
 *  - thẻ `hidden … lg:` — chỉ hiện ở desktop, nơi sàn 44px không áp;
 *  - hộp chạm mở rộng bằng `after:-inset-2.5` quanh nút size-6
 *    (24 + 2×10 = 44px vùng chạm, hình tròn vẽ giữ nguyên).
 *
 * Quét theo thẻ mở với đếm ngoặc nhọn: `onClick={() => …}` chứa `>`
 * nên regex thẻ đơn giản sẽ cắt cụt và bỏ sót đúng những nút cần bắt.
 */
test("toàn cục: không thẻ tương tác nào dưới sàn chạm 44px dưới lg", () => {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const full = path.join(dir, entry);
      if (statSync(full).isDirectory()) walk(full);
      else if (entry.endsWith(".tsx")) files.push(full);
    }
  };
  walk(path.join(process.cwd(), "src"));

  const smallHeight = /(?<![\w:-])(?:h|size|min-h)-(?:[0-9]|10)\b/;
  // TOOL-10: đệm đều p-1/p-1.5 quanh icon cũng là nút nhỏ (24–28px)
  // dù không khai chiều cao — quét cả họ này, không chỉ py-*.
  const smallPad = /(?<![\w:-])(?:py|p)-(?:0|0\.5|1|1\.5)\b/;
  const violations: string[] = [];

  for (const file of files) {
    const source = readFileSync(file, "utf8");
    const tagStart = /<(button|Link|a|input|select|summary)\b/g;
    let match: RegExpExecArray | null;
    while ((match = tagStart.exec(source)) !== null) {
      let i = match.index + match[0].length;
      let depth = 0;
      let quote: string | null = null;
      while (i < source.length) {
        const char = source[i];
        if (quote) {
          if (char === quote) quote = null;
        } else if (char === '"' || char === "'" || char === "`") quote = char;
        else if (char === "{") depth += 1;
        else if (char === "}") depth -= 1;
        else if (char === ">" && depth === 0) break;
        i += 1;
      }
      const tag = source.slice(match.index, i + 1);
      const classAt = tag.indexOf("className=");
      if (classAt === -1) continue;
      const classes = [...tag.slice(classAt).matchAll(/"([^"]*)"|`([^`]*)`/g)]
        .map((part) => part[1] ?? part[2] ?? "")
        .join(" ");

      if (
        classes.includes("min-h-11") ||
        classes.includes("h-11") ||
        classes.includes("size-11") ||
        // Sàn 44px CỐ ĐỊNH cho chrome ứng dụng (header/Atlas/vỏ mô
        // hình): rem phình theo phóng chữ hệ thống nên px là đúng sàn
        // thật, không phải dưới sàn (2026-12-22).
        classes.includes("min-h-[44px]") ||
        classes.includes("h-[44px]") ||
        classes.includes("size-[44px]") ||
        // Cao tối thiểu trên sàn (vd ô di động min-h-16) và ô vuông
        // theo tỉ lệ (ô nguyên tố) vốn đã ≥44px.
        /(?<![\w:-])min-h-(?:1[2-9]|[2-9][0-9])\b/.test(classes) ||
        classes.includes("aspect-square")
      ) {
        continue;
      }
      if (classes.split(/\s+/).includes("hidden") && classes.includes("lg:")) {
        continue;
      }
      if (classes.includes("after:-inset-2.5")) continue;
      if (!smallHeight.test(classes) && !smallPad.test(classes)) continue;

      const line = source.slice(0, match.index).split("\n").length;
      violations.push(
        `${path.relative(process.cwd(), file)}:${line} <${match[1]}> ${classes.slice(0, 100)}`,
      );
    }
  }

  assert.deepEqual(
    violations,
    [],
    `thẻ dưới sàn chạm 44px (thêm max-lg:min-h-11):\n${violations.join("\n")}`,
  );
});

test("ui/dialog + ui/sheet + ui/tabs: sàn 44px + nhãn đóng song ngữ (MOB-03/04, INT-01/03)", () => {
  for (const file of ["src/components/ui/dialog.tsx", "src/components/ui/sheet.tsx"]) {
    const src = read(file);
    assert.ok(src.includes("min-h-11 min-w-11"), `${file}: nút đóng phải 44×44`);
    assert.ok(src.includes('t("close")'), `${file}: nhãn đóng phải qua messages`);
    assert.ok(!src.includes('sr-only">Đóng<'), `${file}: không hardcode "Đóng"`);
  }
  const tabs = read("src/components/ui/tabs.tsx");
  assert.ok(tabs.includes("h-11"), "tabs list h-11 dưới lg");
  assert.ok(tabs.includes("min-h-11"), "tabs trigger min-h-11 dưới lg");
  const button = read("src/components/ui/button.tsx");
  assert.ok(button.includes("aria-busy"), "Button loading phải có aria-busy (INT-01)");
  const chip = read("src/components/ui/chip.tsx");
  assert.ok(chip.includes("disabled:opacity-50"), "Chip phải có kiểu disabled (INT-01)");
});

test("tab đáy thu gọn thật + thẻ chặng bay không che hành tinh (21:39-21:40 22/12/2026)", () => {
  const bar = read("src/components/layout/bottom-tab-bar.tsx");
  assert.ok(bar.includes("h-[46px]"), "tab đáy cao 46px");
  assert.ok(bar.includes("size-[18px]"), "icon tab 18px");
  assert.ok(bar.includes("visualViewport"), "đo lại nhãn khi viewport/phóng chữ đổi");
  const solar = read("src/components/solar/solar-system.tsx");
  assert.ok(solar.includes("max-h-[112px]"), "thẻ chặng mobile gọn 112px");
  assert.ok(solar.includes("hidden text-chrome-label") && solar.includes("sm:grid"), "mô tả/thông số thẻ chặng ẩn mobile");
  const rig = read("src/components/solar/camera-rig.tsx");
  assert.ok(rig.includes("0.2"), "camera dịch khung mạnh hơn trên mobile");
  assert.ok(rig.includes("1.3"), "camera lùi xa hơn trên mobile để hành tinh lộ trọn");
});
