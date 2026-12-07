import type { ScenarioKey } from "@/lib/climate";

/**
 * Tiến trình khám phá của trang khí hậu — chỉ nằm ở localStorage của
 * người xem (khoá `earth-climate-progress`), cùng khuôn với quiz của
 * bảng tuần hoàn: không tài khoản, không máy chủ, không bảng xếp hạng.
 */

export type BadgeId =
  | "firstScrub"
  | "reach2100"
  | "bothScenarios"
  | "allLayers"
  | "allChapters";

export const BADGE_IDS: BadgeId[] = [
  "firstScrub",
  "reach2100",
  "bothScenarios",
  "allLayers",
  "allChapters",
];

export type ClimateProgress = {
  badges: BadgeId[];
  chaptersSeen: number[];
  layersSeen: string[];
  scenariosSeen: ScenarioKey[];
  maxYear: number;
  birthYear: number | null;
};

export const EMPTY_PROGRESS: ClimateProgress = {
  badges: [],
  chaptersSeen: [1],
  layersSeen: ["temperature"],
  scenariosSeen: [],
  maxYear: 2025,
  birthYear: null,
};

const KEY = "earth-climate-progress";

export function loadProgress(): ClimateProgress {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return EMPTY_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<ClimateProgress>;
    return {
      badges: Array.isArray(parsed.badges) ? parsed.badges : [],
      chaptersSeen: Array.isArray(parsed.chaptersSeen)
        ? parsed.chaptersSeen
        : [1],
      layersSeen: Array.isArray(parsed.layersSeen)
        ? parsed.layersSeen
        : ["temperature"],
      scenariosSeen: Array.isArray(parsed.scenariosSeen)
        ? parsed.scenariosSeen
        : [],
      maxYear: typeof parsed.maxYear === "number" ? parsed.maxYear : 2025,
      birthYear:
        typeof parsed.birthYear === "number" ? parsed.birthYear : null,
    };
  } catch {
    return EMPTY_PROGRESS;
  }
}

export function saveProgress(progress: ClimateProgress) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(progress));
  } catch {
    // localStorage bị chặn thì tiến trình chỉ sống trong phiên — chấp nhận được
  }
}
