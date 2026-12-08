import { test } from "node:test";
import assert from "node:assert/strict";

import type {
  BodyName,
  BodyReport,
  MoonReport,
  SkyReport,
  StarReport,
} from "./astro";
import type { CatalogEntry } from "./catalog";
import {
  buildTonightFeed,
  type TonightInput,
  type TonightShowerInput,
} from "./tonight";

/**
 * Kiểm thử bộ xếp hạng "Tối nay" bằng báo cáo TỰ DỰNG (vật thể
 * thuần, không qua engine) — cùng kỷ luật với tour.test.ts: thứ cần
 * chốt là logic chọn lọc và xếp hạng, không phải số thiên văn (số
 * thật đã có astro.test.ts lo). Giờ giấc dùng UTC cho gọn; module
 * không biết múi giờ, chỉ so thứ tự các mốc.
 */

const ANCHOR = new Date("2026-12-07T12:00:00Z"); // 19:00 Hà Nội
const H = 3_600_000;
const at = (hoursAfterAnchor: number) =>
  new Date(ANCHOR.getTime() + hoursAfterAnchor * H);

const fmtTime = (d: Date) => d.toISOString().slice(11, 16);

function body(
  name: BodyName,
  opts: {
    alt?: number;
    culmIn?: number | null;
    culmAlt?: number;
    riseIn?: number | null;
    setIn?: number | null;
    dec?: number;
  } = {},
): BodyReport {
  return {
    body: name,
    raHours: 0,
    decDeg: opts.dec ?? 0,
    altitudeDeg: opts.alt ?? 30,
    azimuthDeg: 180,
    compassVi: "Nam",
    compassEn: "South",
    rise: opts.riseIn === null ? null : at(opts.riseIn ?? -2),
    set: opts.setIn === null ? null : at(opts.setIn ?? 6),
    culmination:
      opts.culmIn === null
        ? null
        : {
            time: at(opts.culmIn ?? 1),
            altitudeDeg: opts.culmAlt ?? 50,
          },
  };
}

function moonReport(
  illum: number,
  opts: Parameters<typeof body>[1] = {},
): MoonReport {
  return {
    ...body("Moon", opts),
    body: "Moon",
    illumFraction: illum,
    phaseAngleDeg: illum > 0.9 ? 175 : 20,
    phaseNameVi: illum > 0.9 ? "Trăng tròn" : "Lưỡi liềm đầu tháng",
    phaseNameEn: illum > 0.9 ? "Full Moon" : "Waxing Crescent",
    nextFullMoon: null,
    nextNewMoon: null,
  };
}

function reportWith(
  planets: BodyReport[],
  sun: Partial<SkyReport["sun"]> = {},
): SkyReport {
  return {
    sun: {
      altitudeDeg: -25,
      azimuthDeg: 300,
      state: "night",
      sunrise: at(11),
      sunset: at(-2),
      darkTime: null,
      ...sun,
    },
    moon: moonReport(0.02),
    planets,
  };
}

function inputWith(overrides: Partial<TonightInput> = {}): TonightInput {
  const planets = [
    body("Saturn", { culmIn: 0.4, culmAlt: 70, alt: 65 }),
    body("Mars", { culmIn: 10, culmAlt: 20, alt: -40 }),
  ];
  const magnitudes = new Map<BodyName, number>([
    ["Moon", -5],
    ["Saturn", 0.62],
    ["Mars", 1.0],
  ]);
  return {
    report: reportWith(planets),
    moon: moonReport(0.02),
    anchor: ANCHOR,
    latitudeDeg: 21,
    magnitudes,
    stars: [],
    constellations: [],
    shower: null,
    ...overrides,
  };
}

test("tonight: hành tinh cao và sáng xếp trên hành tinh thấp và mờ hơn", () => {
  const feed = buildTonightFeed(inputWith(), fmtTime);
  const ids = feed.entries.map((entry) => entry.id);
  assert.deepEqual(ids, ["saturn", "mars"]);
  const saturn = feed.entries[0];
  assert.equal(saturn.kind, "planet");
  assert.equal(saturn.visibility, "very-easy");
  assert.equal(saturn.equipment, "naked-eye");
  assert.equal(saturn.bestKind, "culmination");
  assert.equal(saturn.compassVi, "Nam");
});

test("tonight: thiên thể lặn trước khi trời tối hẳn bị loại", () => {
  // Báo cáo neo tại hoàng hôn (trạng thái ban ngày → panel dùng báo
  // cáo buổi tối): cửa sổ đêm bắt đầu ở darkTime, một hành tinh đã
  // lặn trước mốc đó không được gợi ý.
  const evening = reportWith(
    [
      body("Saturn", { culmIn: 2, culmAlt: 70 }),
      body("Mercury", { culmIn: 0.2, culmAlt: 15, setIn: 0.8 }),
    ],
    { state: "twilight", darkTime: at(1.3), sunset: ANCHOR, sunrise: at(13) },
  );
  const feed = buildTonightFeed(
    inputWith({ report: evening, anchor: ANCHOR }),
    fmtTime,
  );
  assert.deepEqual(
    feed.entries.map((entry) => entry.id),
    ["saturn"],
  );
  assert.equal(feed.darkTime?.getTime(), at(1.3).getTime());
});

test("tonight: hành tinh sao mai được gợi ý theo giờ mọc, không theo đỉnh ban ngày", () => {
  const venus = body("Venus", {
    culmIn: 14, // qua kinh tuyến lúc 09:00 — sau bình minh (anchor + 11h)
    culmAlt: 59,
    riseIn: 8,
    setIn: 20,
    alt: -30,
  });
  const feed = buildTonightFeed(
    inputWith({
      report: reportWith([venus]),
      magnitudes: new Map<BodyName, number>([["Venus", -3.9]]),
    }),
    fmtTime,
  );
  assert.equal(feed.entries.length, 1);
  assert.equal(feed.entries[0].id, "venus");
  assert.equal(feed.entries[0].bestKind, "rise");
  assert.equal(feed.entries[0].bestTime?.getTime(), at(8).getTime());
});

test("tonight: Trăng gần như không có ánh sáng thì không thành mục gợi ý, nhưng đêm được ghi là không trăng", () => {
  const feed = buildTonightFeed(inputWith(), fmtTime);
  assert.ok(!feed.entries.some((entry) => entry.kind === "moon"));
  assert.equal(feed.darkness, "moonless");
  assert.equal(feed.moonIllumPct, 2);
  const darkness = feed.highlights.find((hl) => hl.kind === "darkness");
  assert.ok(darkness);
  assert.equal(darkness.headlineVi, "Đêm gần như không trăng");
});

test("tonight: Trăng tròn cao thì đứng đầu gợi ý và đêm được ghi là trăng sáng", () => {
  const fullMoon = moonReport(0.98, { culmIn: 3, culmAlt: 65, alt: 40 });
  const feed = buildTonightFeed(
    inputWith({
      report: { ...reportWith([]), moon: fullMoon },
      moon: fullMoon,
    }),
    fmtTime,
  );
  assert.equal(feed.entries[0]?.kind, "moon");
  assert.equal(feed.darkness, "bright");
});

function starEntry(
  id: string,
  name: string,
  magnitude: number,
  constellationId: string,
  distanceLy?: number,
): CatalogEntry {
  return {
    id: `star-${id}`,
    type: "star",
    nameVi: name,
    nameEn: name,
    raHours: 5.9,
    decDeg: 7.4,
    magnitude,
    constellationId,
    ...(distanceLy !== undefined ? { distanceLy } : {}),
  };
}

function starReportOf(culmIn: number, culmAlt: number): StarReport {
  return {
    raHours: 5.9,
    decDeg: 7.4,
    altitudeDeg: 20,
    azimuthDeg: 120,
    compassVi: "Đông Nam",
    compassEn: "Southeast",
    rise: at(-1),
    set: at(8),
    culmination: { time: at(culmIn), altitudeDeg: culmAlt },
  };
}

test("tonight: chòm có hai sao ứng viên thì chòm thay chỗ hai sao đó", () => {
  const betelgeuse = starEntry("betelgeuse", "Betelgeuse", 0.42, "const-orion", 548);
  const rigel = starEntry("rigel", "Rigel", 0.13, "const-orion", 848);
  const sirius = starEntry("sirius", "Sirius", -1.46, "const-canis-major", 8.61);
  const orionCentre: CatalogEntry = {
    id: "const-orion",
    type: "constellation",
    nameVi: "Lạp Hộ",
    nameEn: "Orion",
    raHours: 5.6,
    decDeg: 2.2,
  };
  const feed = buildTonightFeed(
    inputWith({
      report: reportWith([]),
      stars: [
        { entry: betelgeuse, report: starReportOf(5, 76) },
        { entry: rigel, report: starReportOf(5.2, 61) },
        { entry: sirius, report: starReportOf(6, 52) },
      ],
      constellations: [{ entry: orionCentre, report: starReportOf(5, 71) }],
    }),
    fmtTime,
  );
  const kinds = feed.entries.map((entry) => `${entry.kind}:${entry.id}`);
  assert.ok(kinds.includes("constellation:const-orion"));
  assert.ok(kinds.includes("star:star-sirius"));
  assert.ok(!kinds.some((kind) => kind.endsWith("star-betelgeuse")));
  assert.ok(!kinds.some((kind) => kind.endsWith("star-rigel")));
  const orion = feed.entries.find((entry) => entry.kind === "constellation");
  assert.ok(orion?.reasonVi.includes("Rigel"));
  const siriusEntry = feed.entries.find((entry) => entry.id === "star-sirius");
  assert.ok(siriusEntry?.reasonVi.includes("8,61"));
});

test("tonight: mưa sao băng vào mùa thì có mục riêng, hết mùa thì không", () => {
  const shower: TonightShowerInput = {
    id: "geminids",
    nameVi: "Mưa sao băng Geminids",
    nameEn: "Geminid meteor shower",
    radiantVi: "Song Tử",
    radiantEn: "Gemini",
    radiantCatalogId: "const-gemini",
    peak: at(24 * 6),
    daysToPeak: 6,
    radiantRise: at(1),
  };
  const inSeason = buildTonightFeed(inputWith({ shower }), fmtTime);
  const showerEntry = inSeason.entries.find((entry) => entry.kind === "shower");
  assert.ok(showerEntry);
  assert.equal(showerEntry.visibility, "patience");
  assert.equal(showerEntry.catalogId, "const-gemini");
  assert.ok(showerEntry.headlineVi.includes("đang vào mùa"));
  assert.ok(
    inSeason.highlights.some((hl) => hl.kind === "shower"),
    "trailer ban ngày phải có điểm nhấn mưa sao băng",
  );

  const outSeason = buildTonightFeed(inputWith({ shower: null }), fmtTime);
  assert.ok(!outSeason.entries.some((entry) => entry.kind === "shower"));
});

test("tonight: đêm cực điểm thì trận mưa chiếm khung của chòm phát xạ", () => {
  const pollux = starEntry("pollux", "Pollux", 1.14, "const-gemini", 33.78);
  const castor = starEntry("castor", "Castor", 1.93, "const-gemini", 49.15);
  const geminiCentre: CatalogEntry = {
    id: "const-gemini",
    type: "constellation",
    nameVi: "Song Tử",
    nameEn: "Gemini",
    raHours: 7.08,
    decDeg: 23.4,
  };
  const shower: TonightShowerInput = {
    id: "geminids",
    nameVi: "Mưa sao băng Geminids",
    nameEn: "Geminid meteor shower",
    radiantVi: "Song Tử",
    radiantEn: "Gemini",
    radiantCatalogId: "const-gemini",
    peak: at(1),
    daysToPeak: 0,
    radiantRise: at(-1),
  };
  const feed = buildTonightFeed(
    inputWith({
      report: reportWith([]),
      stars: [
        { entry: pollux, report: starReportOf(6, 83) },
        { entry: castor, report: starReportOf(6.2, 79) },
      ],
      constellations: [{ entry: geminiCentre, report: starReportOf(6, 88) }],
      shower,
    }),
    fmtTime,
  );
  const kinds = feed.entries.map((entry) => `${entry.kind}:${entry.id}`);
  assert.ok(kinds.includes("shower:shower-geminids"));
  assert.ok(!kinds.includes("constellation:const-gemini"));
  const showerEntry = feed.entries.find((entry) => entry.kind === "shower");
  assert.ok(showerEntry?.headlineVi.includes("đêm cực điểm"));
});

test("tonight: tối đa 5 mục gợi ý", () => {
  const specs: Array<[BodyName, number]> = [
    ["Venus", -4],
    ["Jupiter", -2.2],
    ["Saturn", 0.6],
    ["Mars", 1.0],
    ["Mercury", 0.5],
    ["Uranus", 5.6],
    ["Neptune", 7.9],
  ];
  const planets = specs.map(([name], i) =>
    body(name, { culmIn: 1 + i, culmAlt: 60 - i * 3, alt: 30, setIn: 12 }),
  );
  const magnitudes = new Map<BodyName, number>(specs);
  const brightMoon = moonReport(0.9, { culmIn: 2, culmAlt: 55, alt: 30 });
  const feed = buildTonightFeed(
    inputWith({
      report: { ...reportWith(planets), moon: brightMoon },
      moon: brightMoon,
      magnitudes,
    }),
    fmtTime,
  );
  assert.equal(feed.entries.length, 5);
  assert.equal(feed.entries[0].id, "venus");
});
