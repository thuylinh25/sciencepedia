import type { ChemElement } from "@/lib/periodic-table/elements";

/**
 * Lõi tính toán của công cụ Cấu hình electron (/electron-configuration).
 *
 * Nguồn sự thật duy nhất là trường `config` trong bộ dữ kiện bảng tuần
 * hoàn (`elements-data.json`, Bowserinator CC BY-SA 3.0) — module này
 * không chứa một bảng cấu hình thứ hai nào để mà lệch. Mọi thứ khác
 * (thứ tự lấp, ngoại lệ, electron độc thân, dạng rút gọn dự đoán theo
 * Aufbau) đều SUY RA từ chuỗi đó cộng với thứ tự Madelung.
 *
 * Ngoại lệ không phải danh sách viết tay: nguyên tố nào có cấu hình
 * thật khác cấu hình mà nguyên lý Aufbau dự đoán thì là ngoại lệ.
 * Đếm trên dữ kiện hiện tại được đúng 20 (Cr, Cu, Nb, Mo, Ru, Rh, Pd,
 * Ag, La, Ce, Gd, Pt, Au, Ac, Th, Pa, U, Np, Cm, Lr) — test khoá con
 * số này để lần cập nhật dữ kiện sau mà nó đổi thì có người nhìn thấy.
 */

export type SubshellLetter = "s" | "p" | "d" | "f";

export interface Subshell {
  /** "1s", "3d", … */
  id: string;
  n: number;
  letter: SubshellLetter;
  /** Số orbital trong phân lớp: s 1, p 3, d 5, f 7. */
  orbitals: number;
  /** Sức chứa electron (Pauli): gấp đôi số orbital. */
  capacity: number;
}

const ORBITALS: Record<SubshellLetter, number> = { s: 1, p: 3, d: 5, f: 7 };

function subshell(id: string): Subshell {
  const n = Number(id[0]);
  const letter = id[1] as SubshellLetter;
  const orbitals = ORBITALS[letter];
  return { id, n, letter, orbitals, capacity: orbitals * 2 };
}

/**
 * Thứ tự lấp đầy Madelung (quy tắc n + ℓ): 1s → 2s → 2p → … → 7p.
 * 19 phân lớp chứa vừa đúng 118 electron của oganesson.
 */
export const AUFBAU_ORDER: readonly Subshell[] = [
  "1s",
  "2s",
  "2p",
  "3s",
  "3p",
  "4s",
  "3d",
  "4p",
  "5s",
  "4d",
  "5p",
  "6s",
  "4f",
  "5d",
  "6p",
  "7s",
  "5f",
  "6d",
  "7p",
].map(subshell);

export const SUBSHELL_BY_ID = new Map(AUFBAU_ORDER.map((s) => [s.id, s]));

/** Màu nhận diện phân lớp — chốt ở mockup đã duyệt 2026-12-14. */
export const SUBSHELL_COLORS: Record<SubshellLetter, string> = {
  s: "#22D3EE",
  p: "#3ECF5A",
  d: "#F59E0B",
  f: "#AB5CF2",
};

/** "1s2 2s2 2p6" → Map { 1s: 2, 2s: 2, 2p: 6 }. */
export function parseConfig(config: string): Map<string, number> {
  const out = new Map<string, number>();
  for (const token of config.trim().split(/\s+/)) {
    const m = token.match(/^(\d)([spdf])(\d+)$/);
    if (!m) throw new Error(`Token cấu hình không đọc được: "${token}"`);
    out.set(`${m[1]}${m[2]}`, Number(m[3]));
  }
  return out;
}

/**
 * Cấu hình mà nguyên lý Aufbau DỰ ĐOÁN cho số hiệu z: cứ lấp đầy từng
 * phân lớp theo thứ tự Madelung. Nguyên tố thật nào khác bản dự đoán
 * này thì là ngoại lệ.
 */
export function naiveAufbau(z: number): Map<string, number> {
  const out = new Map<string, number>();
  let left = z;
  for (const sub of AUFBAU_ORDER) {
    if (left <= 0) break;
    const take = Math.min(sub.capacity, left);
    out.set(sub.id, take);
    left -= take;
  }
  if (left > 0) throw new Error(`Z=${z} vượt quá sức chứa của 19 phân lớp`);
  return out;
}

function sameOccupancy(a: Map<string, number>, b: Map<string, number>): boolean {
  if (a.size !== b.size) return false;
  for (const [id, count] of a) if (b.get(id) !== count) return false;
  return true;
}

export interface OccupiedSubshell {
  subshell: Subshell;
  electrons: number;
}

/**
 * Các phân lớp có electron, xếp theo THỨ TỰ LẤP ĐẦY (4s trên 3d) —
 * lựa chọn sư phạm đã duyệt ở mockup: hàng của sơ đồ ô orbital chính
 * là trình tự electron tìm chỗ. (Chuỗi `config` của dữ kiện gần như
 * luôn đã theo thứ tự này; riêng Ce viết "6s2 5d1 4f1" — xếp lại ở
 * đây để mọi nguyên tố đọc cùng một mạch.)
 */
export function occupiedInFillingOrder(
  occupancy: Map<string, number>,
): OccupiedSubshell[] {
  return AUFBAU_ORDER.filter((sub) => (occupancy.get(sub.id) ?? 0) > 0).map(
    (sub) => ({ subshell: sub, electrons: occupancy.get(sub.id)! }),
  );
}

/**
 * Trạng thái từng ô orbital khi phân lớp đang chứa `electrons`
 * electron, theo quy tắc Hund: mỗi ô một electron ↑ trước, đủ lượt
 * mới ghép đôi ↓.
 */
export type BoxState = "empty" | "up" | "pair";

export function hundBoxes(sub: Subshell, electrons: number): BoxState[] {
  return Array.from({ length: sub.orbitals }, (_, i) => {
    if (electrons > sub.orbitals + i) return "pair";
    if (electrons > i) return "up";
    return "empty";
  });
}

/** Electron độc thân của một phân lớp đang chứa `electrons` electron. */
export function unpairedIn(sub: Subshell, electrons: number): number {
  return electrons <= sub.orbitals
    ? electrons
    : sub.capacity - electrons;
}

const NOBLE_CORES: { symbol: string; z: number }[] = [
  { symbol: "He", z: 2 },
  { symbol: "Ne", z: 10 },
  { symbol: "Ar", z: 18 },
  { symbol: "Kr", z: 36 },
  { symbol: "Xe", z: 54 },
  { symbol: "Rn", z: 86 },
  { symbol: "Og", z: 118 },
];

const LETTER_ORDER: Record<SubshellLetter, number> = { s: 0, p: 1, d: 2, f: 3 };

/**
 * Dạng rút gọn kiểu khí hiếm của một bản đồ chiếm chỗ, viết theo đúng
 * quy ước của dữ kiện (`configSemantic`): lõi khí hiếm gần nhất, phần
 * còn lại xếp theo n rồi s < p < d < f — "[Ar] 3d6 4s2" chứ không
 * phải thứ tự lấp. Dùng để dựng dạng rút gọn DỰ ĐOÁN của ngoại lệ,
 * đặt cạnh dạng thật của dữ kiện mà không lệch quy ước.
 */
export function semanticForm(z: number, occupancy: Map<string, number>): string {
  const core = [...NOBLE_CORES].reverse().find((c) => c.z < z);
  const coreOccupancy = core ? naiveAufbau(core.z) : new Map<string, number>();
  const rest = [...occupancy.entries()]
    .map(([id, count]) => ({ id, count: count - (coreOccupancy.get(id) ?? 0) }))
    .filter((t) => t.count > 0)
    .sort((a, b) => {
      const sa = SUBSHELL_BY_ID.get(a.id)!;
      const sb = SUBSHELL_BY_ID.get(b.id)!;
      return sa.n - sb.n || LETTER_ORDER[sa.letter] - LETTER_ORDER[sb.letter];
    })
    .map((t) => `${t.id}${t.count}`);
  return core ? [`[${core.symbol}]`, ...rest].join(" ") : rest.join(" ");
}

export interface ElementConfigInfo {
  /** Phân lớp có electron, theo thứ tự lấp đầy. */
  occupied: OccupiedSubshell[];
  /** Cấu hình thật khác dự đoán Aufbau. */
  isException: boolean;
  /** Dạng rút gọn thật (đã bỏ dấu * của nguồn). */
  semantic: string;
  /** Dạng rút gọn mà Aufbau dự đoán — chỉ khác `semantic` ở ngoại lệ. */
  naiveSemantic: string;
  /**
   * Cấu hình chưa được thực nghiệm xác nhận. Nguồn đánh dấu bằng dấu
   * * đứng đầu `configSemantic` (Db → Og, 14 nguyên tố); trường
   * `configPredicted` của dữ kiện hiện toàn false nên không dùng nó.
   */
  predicted: boolean;
  unpaired: number;
  /** Phân lớp cuối cùng theo thứ tự lấp mà nguyên tố chạm tới. */
  lastSubshell: Subshell;
}

export function elementConfigInfo(element: ChemElement): ElementConfigInfo {
  const occupancy = parseConfig(element.config);
  const naive = naiveAufbau(element.number);
  const occupied = occupiedInFillingOrder(occupancy);
  return {
    occupied,
    isException: !sameOccupancy(occupancy, naive),
    semantic: element.configSemantic.replace(/^\*/, ""),
    naiveSemantic: semanticForm(element.number, naive),
    predicted: element.configSemantic.startsWith("*"),
    unpaired: occupied.reduce(
      (sum, o) => sum + unpairedIn(o.subshell, o.electrons),
      0,
    ),
    lastSubshell: occupied[occupied.length - 1].subshell,
  };
}

/**
 * Trình tự đặt từng electron khi phát lại animation: đi theo thứ tự
 * lấp đầy, mỗi phân lớp nhận đúng số electron THẬT của nó (ngoại lệ
 * vì thế hiện nguyên hình: Cr đặt 1 electron vào 4s rồi 5 vào 3d).
 * Phần tử thứ k là id phân lớp của electron thứ k + 1.
 */
export function fillingSequence(element: ChemElement): string[] {
  const { occupied } = elementConfigInfo(element);
  return occupied.flatMap((o) =>
    Array.from({ length: o.electrons }, () => o.subshell.id),
  );
}

/**
 * Electron trên từng LỚP (n = 1, 2, …) sau khi đã đặt `placed`
 * electron theo trình tự lấp — dữ kiện cho mô hình Bohr. Vì thứ tự
 * lấp không đi theo lớp (4s trước 3d), giữa chừng phát lại một lớp
 * ngoài có thể đã có electron trong khi lớp trong chưa đầy: sắt ở
 * electron thứ 19 là [2, 8, 8, 1] chứ không phải [2, 8, 9]. Đặt đủ Z
 * thì kết quả khớp trường `shells` của dữ kiện (test khoá điều này
 * cho cả 118 nguyên tố).
 */
export function shellCountsAt(element: ChemElement, placed: number): number[] {
  const counts = new Array<number>(element.shells.length).fill(0);
  const sequence = fillingSequence(element);
  const n = Math.min(Math.max(placed, 0), sequence.length);
  for (let i = 0; i < n; i++) {
    counts[Number(sequence[i][0]) - 1] += 1;
  }
  return counts;
}

/**
 * Chuyến bay của một electron vào/ra mô hình Bohr (Linh, 2026-12-14:
 * "khi lấp electron bay lần lượt từ ngoài vào"). Chỉ phát lại và bước
 * từng electron mới có chuyến bay; kéo thanh trượt/nhảy nguyên tố thì
 * electron hiện ngay tại chỗ — quyết định đó nằm ở component cha, còn
 * ở đây là phần toán thuần để test khoá được.
 */
export type ElectronFlightDirection = "in" | "out";

export interface ElectronFlight {
  /** Tăng dần mỗi chuyến — component con nhận diện chuyến mới bằng số này. */
  seq: number;
  direction: ElectronFlightDirection;
  /** Chỉ số 0-based của electron trong `fillingSequence`. */
  index: number;
}

/**
 * Electron thứ `index` (0-based) thuộc lớp nào, là electron thứ mấy
 * trong lớp đó ngay sau khi đặt (slot 0-based), và lớp chứa bao nhiêu
 * electron tại thời điểm ấy — đủ để mô hình Bohr biết đích đến của
 * chuyến bay và ẩn đúng chấm đang bay.
 */
export function shellSlotForIndex(
  element: ChemElement,
  index: number,
): { shell: number; slot: number; countInShell: number } {
  const sequence = fillingSequence(element);
  const shell = Number(sequence[index][0]) - 1;
  const countInShell = shellCountsAt(element, index + 1)[shell];
  return { shell, slot: countInShell - 1, countInShell };
}

/**
 * Nhịp lấp electron khi phát lại (Linh, 2026-12-15: "tốc độ lấp chậm
 * lại, electron trước xong mới đến cái sau, không vào liên tiếp").
 *
 * Trước đây nhịp bước là 3600/Z ms còn chuyến bay dài gấp đôi nhịp
 * bước, nên luôn có ≥2 electron bay chồng nhau (Fe: bước 138ms, bay
 * 276ms; Og: bước ~31ms, bay 260ms — khoảng 9 chuyến chồng nhau).
 *
 * Nay một bước = một chuyến bay + một khoảng lắng (xung hạ cánh),
 * và electron tiếp theo chỉ bắt đầu sau khi electron trước bay xong
 * VÀ lắng xong: `stepMs = flightMs + settleMs` theo cấu trúc, cha
 * hẹn bước kế bằng timeout nối chuỗi, mô hình Bohr xếp hàng mọi
 * chuyến bay tới sớm. Không còn chồng chuyến ở bất kỳ Z nào.
 *
 * Thời lượng chuyến bay co theo Z để nguyên tố nặng không kéo dài
 * vô hạn: Fe (26) bay 327ms + lắng 147ms = 474ms/electron, cả hành
 * trình ~12,3 giây; Og (118) bay 200ms + lắng 90ms = 290ms/electron,
 * ~34,2 giây. Nguyên tố nhẹ nhất bay 400ms + lắng 180ms.
 */
export interface FillingTiming {
  /** Thời lượng một chuyến bay vào (ms). */
  flightMs: number;
  /** Khoảng lắng sau hạ cánh trước khi electron kế bắt đầu (ms). */
  settleMs: number;
  /** Nhịp một electron trọn vẹn: flightMs + settleMs. */
  stepMs: number;
  /** Tổng thời gian lấp đủ Z electron (ms), xấp xỉ stepMs × Z. */
  totalMs: number;
}

export function fillingTiming(z: number): FillingTiming {
  const clamped = Math.min(118, Math.max(1, Math.round(z)));
  const flightMs = Math.round(Math.min(400, Math.max(200, 8500 / clamped)));
  const settleMs = Math.round(Math.min(180, Math.max(80, flightMs * 0.45)));
  const stepMs = flightMs + settleMs;
  return { flightMs, settleMs, stepMs, totalMs: stepMs * clamped };
}

/** Bước tay từng electron: bay chậm hơn phát lại cho rõ cú bay. */
export const MANUAL_FLIGHT_MS = 650;
export const MANUAL_SETTLE_MS = 180;

/** Góc cơ sở của chấm thứ `slot` trong lớp `shell` (trước khi cộng pha quay). */
export function shellSlotAngle(shell: number, slot: number, count: number): number {
  return (slot / count) * Math.PI * 2 - Math.PI / 2 + shell * 0.7;
}
