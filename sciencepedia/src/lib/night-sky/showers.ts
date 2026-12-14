/**
 * Mưa sao băng lớn hằng năm — dữ kiện cho điểm phát xạ trên khung
 * trời và panel thông tin (Top 10, mục 7 của chương trình bầu trời
 * đêm; PR-F).
 *
 * ## Nguồn dữ kiện — ba lớp, ghi rõ để không trộn
 *
 * - **Khoảng hoạt động + điểm phát xạ trôi** (`start*`/`end*`/
 *   `radiant*`): khớp ĐÚNG tệp `showers.json` mà engine VirtualSky
 *   tự nạp để vẽ điểm phát xạ (dữ liệu IMO, bản engine đang dùng).
 *   Trang và engine phải nói cùng một vị trí: trang tính ứng viên
 *   bấm chọn bằng đúng nội suy tuyến tính engine dùng để vẽ, nên
 *   hai lớp không bao giờ lệch nhau. Đừng sửa một nơi mà quên nơi
 *   kia.
 * - **Ngày cực điểm danh nghĩa** (`peakMonth`/`peakDay`): cùng ước
 *   lệ với các chip sự kiện của trang trong `events.ts` (13/12
 *   Geminids, 17/11 Leonids…) — bảy trận đầu lấy nguyên từ đó;
 *   Ursids (cực điểm 22/12 theo IMO) là trận trang chưa có chip sự
 *   kiện nên được bổ sung ở đây.
 * - **ZHR, thiên thể mẹ, tốc độ** (`zhr`, `parent*`, `speedKmS`):
 *   con số danh nghĩa chuẩn trong lịch mưa sao băng của IMO
 *   (International Meteor Organization) cho từng trận — ZHR là mức
 *   lý thuyết trong điều kiện lý tưởng, panel ghi chú rõ điều đó
 *   chứ không hứa hẹn số sao thấy được tối nay (đúng tinh thần
 *   `events.ts` vốn không in tỉ lệ sao/giờ ở chip sự kiện).
 *
 * ## Quy tắc hoạt động — gương của engine
 *
 * Một trận "đang hoạt động" tại thời điểm xem khi thời điểm nằm
 * GIỮA hai mốc nửa đêm địa phương của trình duyệt (start < t < end)
 * — đúng phép so sánh engine làm trong `drawMeteorShowers`, kể cả
 * mùa vắt qua năm mới (Quadrantids 30/12 → 10/1): engine đã được
 * vá (PATCH-SCIENCEPEDIA-13) để dời mốc kết thúc sang năm sau
 * trong đúng trường hợp đó, và hàm ở đây liệt kê mùa theo năm bắt
 * đầu nên hai phía khớp nhau cả ở những ngày cuối tháng 12.
 */

export type MeteorShower = {
  /** Id ngắn — khớp id trong `events.ts` ("geminids", "perseids"…). */
  id: string;
  /** Mã IAU ba chữ — khớp khoá trong `showers.json` của engine. */
  code: string;
  /** Tên đầy đủ như các chip sự kiện của trang vẫn gọi. */
  nameVi: string;
  nameEn: string;
  /** Tên ngắn (tên riêng quốc tế, tiếng Việt cũng dùng nguyên). */
  shortName: string;
  /** Id mục chòm sao chứa điểm phát xạ trong `catalog.ts`. */
  radiantConstellationId: string;
  startMonth: number;
  startDay: number;
  endMonth: number;
  endDay: number;
  /** Điểm phát xạ (độ) ở đầu và cuối khoảng hoạt động — điểm phát
      xạ trôi dần theo ngày, engine nội suy tuyến tính giữa hai mốc. */
  radiantStartRaDeg: number;
  radiantStartDecDeg: number;
  radiantEndRaDeg: number;
  radiantEndDecDeg: number;
  peakMonth: number;
  peakDay: number;
  /** ZHR danh nghĩa theo IMO — điều kiện lý tưởng, xem ghi chú đầu tệp. */
  zhr: number;
  parentVi: string;
  parentEn: string;
  /** Tốc độ địa tâm của sao băng (km/s) theo IMO. */
  speedKmS: number;
  descriptionVi: string;
  descriptionEn: string;
};

export const METEOR_SHOWERS: readonly MeteorShower[] = [
  {
    id: "quadrantids",
    code: "QUA",
    nameVi: "Mưa sao băng Quadrantids",
    nameEn: "Quadrantid meteor shower",
    shortName: "Quadrantids",
    radiantConstellationId: "const-bootes",
    startMonth: 12,
    startDay: 30,
    endMonth: 1,
    endDay: 10,
    radiantStartRaDeg: 228,
    radiantStartDecDeg: 50,
    radiantEndRaDeg: 234,
    radiantEndDecDeg: 48,
    peakMonth: 1,
    peakDay: 3,
    zhr: 80,
    parentVi: "Tiểu hành tinh 2003 EH1",
    parentEn: "Asteroid 2003 EH1",
    speedKmS: 41,
    descriptionVi:
      "Một trong những trận mưa mạnh nhất năm nhưng cực điểm rất hẹp — chỉ khoảng sáu giờ quanh ngày 3/1, lỡ là phải chờ sang năm. Tên trận mưa giữ theo chòm sao đã bị xoá khỏi bản đồ trời hiện đại: Tượng Hạn (Quadrans Muralis), nay thuộc vùng bắc Mục Phu.",
    descriptionEn:
      "One of the year's strongest showers, but its peak is very narrow — only about six hours around January 3, and missing it means waiting a year. It is named after a constellation that no longer exists on modern charts: Quadrans Muralis, now part of northern Boötes.",
  },
  {
    id: "lyrids",
    code: "LYR",
    nameVi: "Mưa sao băng Lyrids",
    nameEn: "Lyrid meteor shower",
    shortName: "Lyrids",
    radiantConstellationId: "const-lyra",
    startMonth: 4,
    startDay: 16,
    endMonth: 4,
    endDay: 25,
    radiantStartRaDeg: 263,
    radiantStartDecDeg: 34,
    radiantEndRaDeg: 269,
    radiantEndDecDeg: 34,
    peakMonth: 4,
    peakDay: 22,
    zhr: 18,
    parentVi: "Sao chổi Thatcher (C/1861 G1)",
    parentEn: "Comet Thatcher (C/1861 G1)",
    speedKmS: 49,
    descriptionVi:
      "Trận mưa sao băng được ghi chép sớm nhất còn lưu lại: sử sách Trung Hoa đã mô tả “sao rơi như mưa” từ năm 687 trước Công nguyên. Sao băng Lyrids nhanh, sáng và đôi khi để lại vệt khói kéo dài vài giây.",
    descriptionEn:
      "The earliest meteor shower still on record: Chinese chronicles described stars “falling like rain” as long ago as 687 BC. Lyrid meteors are fast and bright, and occasionally leave trails that linger for seconds.",
  },
  {
    id: "eta-aquariids",
    code: "ETA",
    nameVi: "Mưa sao băng Eta Aquariids",
    nameEn: "Eta Aquariid meteor shower",
    shortName: "Eta Aquariids",
    radiantConstellationId: "const-aquarius",
    startMonth: 4,
    startDay: 19,
    endMonth: 5,
    endDay: 28,
    radiantStartRaDeg: 323,
    radiantStartDecDeg: -7,
    radiantEndRaDeg: 353,
    radiantEndDecDeg: 7,
    peakMonth: 5,
    peakDay: 6,
    zhr: 50,
    parentVi: "Sao chổi Halley (1P/Halley)",
    parentEn: "Comet Halley (1P/Halley)",
    speedKmS: 66,
    descriptionVi:
      "Những hạt bụi sao chổi Halley để lại: Trái Đất lội qua dòng hạt của nó mỗi tháng 5, và gặp lại chính dòng hạt đó ở phía bên kia quỹ đạo vào tháng 10 (trận Orionids). Nơi sao băng tỏa ra ở Bảo Bình chỉ mọc trước bình minh vài giờ nên đây là trận mưa của người dậy sớm.",
    descriptionEn:
      "Debris shed by Halley's Comet: every May the Earth wades through its stream — and meets the same stream on the other side of its orbit in October (the Orionids). The point the meteors radiate from in Aquarius rises only a few hours before dawn, so this is a shower for early risers.",
  },
  {
    id: "perseids",
    code: "PER",
    nameVi: "Mưa sao băng Perseids",
    nameEn: "Perseid meteor shower",
    shortName: "Perseids",
    radiantConstellationId: "const-perseus",
    startMonth: 7,
    startDay: 17,
    endMonth: 8,
    endDay: 24,
    radiantStartRaDeg: 6,
    radiantStartDecDeg: 50,
    radiantEndRaDeg: 63,
    radiantEndDecDeg: 58,
    peakMonth: 8,
    peakDay: 12,
    zhr: 100,
    parentVi: "Sao chổi Swift–Tuttle (109P)",
    parentEn: "Comet Swift–Tuttle (109P)",
    speedKmS: 59,
    descriptionVi:
      "Trận mưa sao băng được yêu thích nhất năm ở Bắc bán cầu: đêm tháng 8 ấm, sao băng nhiều và sáng, nơi sao băng tỏa ra ở Anh Tiên lên cao dần về khuya. Thiên thể mẹ là sao chổi Swift–Tuttle, sao chổi lớn nhất trong số các thiên thể bay qua gần Trái Đất theo chu kỳ.",
    descriptionEn:
      "The Northern Hemisphere's best-loved shower: warm August nights, plentiful bright meteors, and meteors radiating from Perseus, climbing higher as the night deepens. Its parent, comet Swift–Tuttle, is the largest object known to make repeated passes near Earth.",
  },
  {
    id: "orionids",
    code: "ORI",
    nameVi: "Mưa sao băng Orionids",
    nameEn: "Orionid meteor shower",
    shortName: "Orionids",
    radiantConstellationId: "const-orion",
    startMonth: 10,
    startDay: 2,
    endMonth: 11,
    endDay: 7,
    radiantStartRaDeg: 85,
    radiantStartDecDeg: 14,
    radiantEndRaDeg: 105,
    radiantEndDecDeg: 17,
    peakMonth: 10,
    peakDay: 21,
    zhr: 20,
    parentVi: "Sao chổi Halley (1P/Halley)",
    parentEn: "Comet Halley (1P/Halley)",
    speedKmS: 66,
    descriptionVi:
      "Lần thứ hai trong năm Trái Đất gặp dòng hạt của sao chổi Halley (lần đầu là Eta Aquariids tháng 5). Sao băng Orionids thuộc nhóm nhanh nhất — khoảng 66 km/s — nên thường để lại vệt sáng kéo dài sau khi tắt.",
    descriptionEn:
      "The Earth's second yearly meeting with Halley's debris stream (the first is May's Eta Aquariids). Orionid meteors are among the fastest — about 66 km/s — and often leave glowing trains behind them.",
  },
  {
    id: "leonids",
    code: "LEO",
    nameVi: "Mưa sao băng Leonids",
    nameEn: "Leonid meteor shower",
    shortName: "Leonids",
    radiantConstellationId: "const-leo",
    startMonth: 11,
    startDay: 6,
    endMonth: 11,
    endDay: 30,
    radiantStartRaDeg: 147,
    radiantStartDecDeg: 24,
    radiantEndRaDeg: 159,
    radiantEndDecDeg: 19,
    peakMonth: 11,
    peakDay: 17,
    zhr: 15,
    parentVi: "Sao chổi Tempel–Tuttle (55P)",
    parentEn: "Comet Tempel–Tuttle (55P)",
    speedKmS: 71,
    descriptionVi:
      "Trận mưa của những cơn bão sao băng huyền thoại: năm 1833 và 1966, sao băng từng rơi hàng nghìn vệt mỗi giờ. Chu kỳ bão gắn với vòng quay 33 năm của sao chổi mẹ; những năm thường, Leonids chỉ ở mức khiêm tốn nhưng sao băng rất nhanh và sáng.",
    descriptionEn:
      "The shower of legendary meteor storms: in 1833 and 1966, meteors fell by the thousands per hour. The storms follow the parent comet's 33-year orbit; in ordinary years the Leonids are modest, but their meteors are very fast and bright.",
  },
  {
    id: "geminids",
    code: "GEM",
    nameVi: "Mưa sao băng Geminids",
    nameEn: "Geminid meteor shower",
    shortName: "Geminids",
    radiantConstellationId: "const-gemini",
    startMonth: 12,
    startDay: 7,
    endMonth: 12,
    endDay: 17,
    radiantStartRaDeg: 103,
    radiantStartDecDeg: 33,
    radiantEndRaDeg: 118,
    radiantEndDecDeg: 32,
    peakMonth: 12,
    peakDay: 13,
    zhr: 120,
    parentVi: "Tiểu hành tinh 3200 Phaethon",
    parentEn: "Asteroid 3200 Phaethon",
    speedKmS: 35,
    descriptionVi:
      "Trận mưa đều đặn và mạnh nhất năm — và là trận mưa lớn duy nhất không đến từ sao chổi: thiên thể mẹ là tiểu hành tinh 3200 Phaethon. Sao băng Geminids bay chậm hơn các trận khác, thường sáng và nhiều màu, nơi sao băng tỏa ra ở Song Tử mọc từ đầu tối nên xem được gần như suốt đêm.",
    descriptionEn:
      "The year's most reliable and richest shower — and the only major one not from a comet: its parent is the asteroid 3200 Phaethon. Geminid meteors are slower than most, often bright and colourful, and the point the meteors radiate from in Gemini rises in the early evening, so the show lasts nearly all night.",
  },
  {
    id: "ursids",
    code: "URS",
    nameVi: "Mưa sao băng Ursids",
    nameEn: "Ursid meteor shower",
    shortName: "Ursids",
    radiantConstellationId: "const-ursa-minor",
    startMonth: 12,
    startDay: 17,
    endMonth: 12,
    endDay: 26,
    radiantStartRaDeg: 217,
    radiantStartDecDeg: 76,
    radiantEndRaDeg: 217,
    radiantEndDecDeg: 74,
    peakMonth: 12,
    peakDay: 22,
    zhr: 10,
    parentVi: "Sao chổi Tuttle (8P/Tuttle)",
    parentEn: "Comet Tuttle (8P/Tuttle)",
    speedKmS: 33,
    descriptionVi:
      "Trận mưa lặng lẽ ngay trước Giáng sinh, thường bị bỏ qua giữa mùa lễ. Sao băng tỏa ra từ gần sao Kochab ở Tiểu Hùng, xích vĩ +76° — từ Việt Nam nơi đó gần như không bao giờ lặn, chỉ cần chờ trời đủ tối và đủ trong.",
    descriptionEn:
      "A quiet shower just before Christmas, often overlooked in the holiday season. The meteors radiate from near Kochab in Ursa Minor at declination +76° — from Vietnam it almost never sets; all it asks for is a dark, clear night.",
  },
];

export function findShower(id: string): MeteorShower | undefined {
  return METEOR_SHOWERS.find((shower) => shower.id === id);
}

export type ShowerActivity = {
  shower: MeteorShower;
  /** Điểm phát xạ tại thời điểm xem (độ), nội suy như engine vẽ. */
  radiantRaDeg: number;
  radiantDecDeg: number;
  /** Mốc cực điểm danh nghĩa của mùa đang xét: 19:00 giờ địa
      phương, cùng ước lệ với các chip sự kiện của trang. */
  peak: Date;
  /** Số ngày tới cực điểm (dương = còn ở phía trước). */
  daysToPeak: number;
};

/** Mùa hoạt động (theo năm bắt đầu) có thể chứa `at`: mùa vắt năm
    thì năm kết thúc = năm bắt đầu + 1. */
function seasonBounds(
  shower: MeteorShower,
  startYear: number,
): { start: Date; end: Date } {
  const wraps =
    shower.endMonth < shower.startMonth ||
    (shower.endMonth === shower.startMonth &&
      shower.endDay < shower.startDay);
  return {
    start: new Date(startYear, shower.startMonth - 1, shower.startDay),
    end: new Date(
      wraps ? startYear + 1 : startYear,
      shower.endMonth - 1,
      shower.endDay,
    ),
  };
}

/** Cực điểm danh nghĩa thuộc mùa bắt đầu ở `startYear`: thử năm bắt
    đầu và năm kết thúc, lấy mốc nằm trong (hoặc sát nhất) khoảng
    hoạt động — Quadrantids cực điểm tháng 1 thuộc mùa bắt đầu từ
    tháng 12 năm trước, Geminids cực điểm nằm ngay trong năm bắt đầu. */
function seasonPeak(
  shower: MeteorShower,
  startYear: number,
  start: Date,
  end: Date,
): Date {
  const candidates = [startYear, startYear + 1].map(
    (year) => new Date(year, shower.peakMonth - 1, shower.peakDay, 19, 0),
  );
  const inside = candidates.find(
    (peak) => peak.getTime() >= start.getTime() && peak.getTime() <= end.getTime(),
  );
  if (inside) return inside;
  const mid = (start.getTime() + end.getTime()) / 2;
  return candidates.reduce((a, b) =>
    Math.abs(a.getTime() - mid) <= Math.abs(b.getTime() - mid) ? a : b,
  );
}

/**
 * Trạng thái hoạt động của một trận mưa tại `at`; null khi ngoài
 * khoảng hoạt động. Phép so sánh dùng mốc nửa đêm địa phương và bất
 * đẳng thức nghiêm ngặt — gương đúng của engine (xem ghi chú đầu
 * tệp), để dấu trên khung và ứng viên bấm chọn không bao giờ lệch.
 */
export function showerActivityAt(
  shower: MeteorShower,
  at: Date,
): ShowerActivity | null {
  const year = at.getFullYear();
  for (const startYear of [year - 1, year, year + 1]) {
    const { start, end } = seasonBounds(shower, startYear);
    if (at.getTime() > start.getTime() && at.getTime() < end.getTime()) {
      const f =
        (at.getTime() - start.getTime()) / (end.getTime() - start.getTime());
      const peak = seasonPeak(shower, startYear, start, end);
      return {
        shower,
        radiantRaDeg:
          shower.radiantStartRaDeg +
          (shower.radiantEndRaDeg - shower.radiantStartRaDeg) * f,
        radiantDecDeg:
          shower.radiantStartDecDeg +
          (shower.radiantEndDecDeg - shower.radiantStartDecDeg) * f,
        peak,
        daysToPeak: (peak.getTime() - at.getTime()) / 86_400_000,
      };
    }
  }
  return null;
}

/** Mọi trận mưa đang hoạt động tại `at` (thường 0–2 trận; các cửa
    sổ IMO có chồng nhau ở vài ngày giao mùa như 17/12). */
export function activeShowersAt(at: Date): ShowerActivity[] {
  const out: ShowerActivity[] = [];
  for (const shower of METEOR_SHOWERS) {
    const activity = showerActivityAt(shower, at);
    if (activity) out.push(activity);
  }
  return out;
}
