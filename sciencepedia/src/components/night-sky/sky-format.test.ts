import { test } from "node:test";
import assert from "node:assert/strict";

import {
  altitudeBand,
  headingFromOrientation,
  needsOrientationPermission,
  smoothHeading,
  altitudeBandLabel,
  daylightOverlay,
  fmtDecDm,
  fmtAzDms,
  fmtDecDms,
  fmtRaDms,
  fmtRaHm,
  placeCursorBox,
  pinchFov,
  zoomFov,
} from "./sky-format";

/**
 * Ô đọc toạ độ tại con trỏ in RA/Dec tới phút — sai một phút là người
 * đọc trỏ nhầm sao. Các ca chốt ở đây là ca làm tròn dồn qua mốc
 * (giờ, độ, vòng 24h) và ca dấu của xích vĩ quanh 0°, là hai chỗ một
 * hàm tách phần nguyên/phần lẻ ngây thơ sẽ sai.
 */

test("fmtRaHm: giờ + phút theo kiểu ô toạ độ", () => {
  assert.equal(fmtRaHm(0), "0h 00m");
  assert.equal(fmtRaHm(266.25), "17h 45m"); // tâm Ngân Hà, ca mẫu của ô toạ độ
  assert.equal(fmtRaHm(262.5), "17h 30m");
  assert.equal(fmtRaHm(16), "1h 04m"); // phút < 10 vẫn đệm 0
});

test("fmtRaHm: làm tròn dồn qua mốc giờ và vòng 24h", () => {
  assert.equal(fmtRaHm(359.999), "0h 00m"); // 1440 phút → vòng về 0h
  assert.equal(fmtRaHm(360), "0h 00m");
  assert.equal(fmtRaHm(-15), "23h 00m"); // đầu vào âm vẫn chuẩn hoá về [0, 360)
});

test("fmtDecDm: độ + phút cung có dấu", () => {
  assert.equal(fmtDecDm(-29), "−29° 00′"); // ca mẫu của ô toạ độ
  assert.equal(fmtDecDm(41.2693), "+41° 16′"); // M31
  assert.equal(fmtDecDm(-5.3911), "−5° 23′");
  assert.equal(fmtDecDm(-0.5), "−0° 30′"); // độ 0 vẫn giữ dấu trừ
  assert.equal(fmtDecDm(0), "+0° 00′");
});

test("fmtDecDm: làm tròn dồn qua mốc độ, không in −0°", () => {
  assert.equal(fmtDecDm(29.9999), "+30° 00′");
  assert.equal(fmtDecDm(-0.004), "+0° 00′"); // tròn về 0 phút thì mất dấu trừ
  assert.equal(fmtDecDm(89.9999), "+90° 00′");
});

test("placeCursorBox: ô lệch phải/xuống theo con trỏ ở giữa khung", () => {
  const frame = { width: 1000, height: 600 };
  const box = { width: 300, height: 32 };
  assert.deepEqual(placeCursorBox({ x: 500, y: 300 }, box, frame), {
    left: 516,
    top: 318,
  });
});

test("placeCursorBox: chạm mép phải/dưới thì lật sang phía đối diện", () => {
  const frame = { width: 1000, height: 600 };
  const box = { width: 300, height: 32 };
  // Sát mép phải: 990 + 16 + 300 vượt khung → ô sang trái con trỏ.
  assert.deepEqual(placeCursorBox({ x: 990, y: 300 }, box, frame), {
    left: 674,
    top: 318,
  });
  // Sát mép dưới: 590 + 18 + 32 vượt khung → ô lên trên con trỏ.
  assert.deepEqual(placeCursorBox({ x: 500, y: 590 }, box, frame), {
    left: 516,
    top: 540,
  });
  // Góc dưới-phải: lật cả hai chiều.
  assert.deepEqual(placeCursorBox({ x: 990, y: 590 }, box, frame), {
    left: 674,
    top: 540,
  });
});

test("placeCursorBox: khung nhỏ hơn ô thì kẹp về lề, không toạ độ âm", () => {
  const placed = placeCursorBox(
    { x: 100, y: 50 },
    { width: 300, height: 32 },
    { width: 200, height: 100 },
  );
  assert.equal(placed.left, 4);
  assert.ok(placed.top >= 4);
});

test("zoomFov: phóng to chia góc nhìn, thu nhỏ nhân lên", () => {
  assert.equal(zoomFov(30, 1.5), 20);
  assert.equal(zoomFov(30, 1 / 1.5), 45);
  assert.equal(zoomFov(30, 1), 30);
});

test("zoomFov: kẹp đúng giới hạn cứng [1, 60] của engine", () => {
  assert.equal(zoomFov(2, 4), 1); // phóng quá tay dừng ở 1°
  assert.equal(zoomFov(50, 0.5), 60); // thu quá tay dừng ở 60°
  assert.equal(zoomFov(1, 2), 1);
  assert.equal(zoomFov(60, 0.9), 60);
});

test("zoomFov: hệ số hỏng thì giữ nguyên góc nhìn", () => {
  assert.equal(zoomFov(30, 0), 30);
  assert.equal(zoomFov(30, Number.NaN), 30);
});

test("daylightOverlay: nửa đêm thiên văn không phủ gì", () => {
  assert.deepEqual(daylightOverlay(-25), { day: 0, twilight: 0 });
});

test("daylightOverlay: trưa phủ ngày gần kín, hết ấm chạng vạng", () => {
  const o = daylightOverlay(35);
  assert.equal(o.day, 0.58);
  assert.equal(o.twilight, 0);
});

test("daylightOverlay: hoàng hôn còn ấm và đã sáng đáng kể", () => {
  const o = daylightOverlay(-4);
  assert.ok(o.twilight > 0.5 && o.twilight <= 0.55);
  assert.ok(o.day > 0.2 && o.day < 0.35);
});

test("daylightOverlay: lớp ngày đơn điệu theo độ cao Mặt Trời", () => {
  assert.ok(daylightOverlay(0).day > daylightOverlay(-6).day);
  assert.ok(daylightOverlay(-6).day > daylightOverlay(-12).day);

test("altitudeBand: mốc lời thường cho độ cao con trỏ", () => {
  assert.equal(altitudeBand(-3), "below");
  assert.equal(altitudeBand(0), "horizon");
  assert.equal(altitudeBand(14.9), "horizon");
  assert.equal(altitudeBand(15), "low");
  assert.equal(altitudeBand(39.9), "low");
  assert.equal(altitudeBand(40), "high");
  assert.equal(altitudeBand(64.9), "high");
  assert.equal(altitudeBand(65), "zenith");
  assert.equal(altitudeBandLabel("zenith").vi, "gần ngay đỉnh đầu");
});

test("headingFromOrientation: iOS thắng, Android lật alpha, cộng góc màn hình", () => {
  assert.equal(headingFromOrientation(null, 90, 0), 90);
  assert.equal(headingFromOrientation(90, null, 0), 270);
  assert.equal(headingFromOrientation(90, undefined, 90), 0);
  assert.equal(headingFromOrientation(null, null, 0), null);
  assert.equal(headingFromOrientation(0, null, 0), 0);
});

test("smoothHeading: đi đường ngắn qua mốc 0/360", () => {
  assert.equal(smoothHeading(null, 123), 123);
  assert.equal(smoothHeading(350, 10, 0.5), 0);
  assert.equal(smoothHeading(10, 350, 0.5), 0);
  assert.equal(smoothHeading(100, 200, 1), 200);
});

test("needsOrientationPermission: chỉ iOS/iPadOS", () => {
  assert.equal(
    needsOrientationPermission("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)", "iPhone", 5),
    true,
  );
  assert.equal(
    needsOrientationPermission("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", "MacIntel", 5),
    true,
  );
  assert.equal(
    needsOrientationPermission("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", "MacIntel", 0),
    false,
  );
  assert.equal(
    needsOrientationPermission("Mozilla/5.0 (Windows NT 10.0; Win64; x64)", "Win32", 0),
    false,
  );
  assert.equal(
    needsOrientationPermission("Mozilla/5.0 (Linux; Android 14; Pixel 8)", "Linux armv8l", 5),
    false,
  );
});
});

test("pinchFov: mở ngón phóng to, chụm ngón thu nhỏ", () => {
  assert.equal(pinchFov(30, 100, 200), 15);
  assert.equal(pinchFov(30, 200, 100), 60);
  assert.equal(pinchFov(20, 150, 150), 20);
});

test("pinchFov: kẹp vào [1, 60] và chịu số liệu hỏng", () => {
  assert.equal(pinchFov(30, 100, 4000), 1);
  assert.equal(pinchFov(50, 400, 100), 60);
  assert.equal(pinchFov(30, 0, 100), 30);
  assert.equal(pinchFov(30, 100, 0), 30);
  assert.equal(pinchFov(30, Number.NaN, 100), 30);
});


test("fmtRaDms: đổi giờ thập phân sang giờ–phút–giây, dồn qua mốc ngày", () => {
  assert.equal(fmtRaDms(18.6156), "18h 36m 56s");
  assert.equal(fmtRaDms(0.40472), "0h 24m 17s");
  assert.equal(fmtRaDms(23.99999), "0h 00m 00s");
  assert.equal(fmtRaDms(-0.5), "23h 30m 00s");
});

test("fmtDecDms: có dấu, dồn qua mốc độ, 0 thì dấu cộng", () => {
  assert.equal(fmtDecDms(38.7837), "+38° 47′ 01″");
  assert.equal(fmtDecDms(-1.095), "−1° 05′ 42″");
  assert.equal(fmtDecDms(52.3125), "+52° 18′ 45″");
  assert.equal(fmtDecDms(-0.0001), "+0° 00′ 00″");
  assert.equal(fmtDecDms(89.99999), "+90° 00′ 00″");
});

test("fmtAzDms: không dấu, chuẩn hoá về [0, 360)", () => {
  assert.equal(fmtAzDms(178.4028), "178° 24′ 10″");
  assert.equal(fmtAzDms(360), "0° 00′ 00″");
  assert.equal(fmtAzDms(-10), "350° 00′ 00″");
});
