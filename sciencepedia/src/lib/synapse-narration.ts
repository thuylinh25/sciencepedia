/**
 * Giọng đọc cho hoạt hình synapse (Linh 2026-12-18: "audio đang đọc
 * sai nội dung"). Trước đây narration đọc một câu diễn giải rút gọn
 * riêng (`narration1..5`), không phải caption đang hiện, và giai đoạn
 * 3,6 giây ngắn hơn câu đọc nên giọng tràn sang giai đoạn sau rồi bị
 * cắt giữa chừng.
 *
 * Nay:
 * - Văn bản đọc = đúng caption đang hiện (tiêu đề + thân), chỉ chuyển
 *   ký hiệu hoá học/số sang dạng đọc ở tầng văn bản nói; chữ hiển thị
 *   không đổi.
 * - Controller giữ "đang đọc" để vòng lặp hoạt hình dừng ở cuối giai
 *   đoạn chờ giọng đọc xong mới sang giai đoạn kế — không cắt câu.
 * - Generation token chống utterance cũ: cancel rồi speak tách tick
 *   (race đã biết trên Chrome), sự kiện end/error của câu cũ bị bỏ qua.
 * - Chờ danh sách giọng (voiceschanged) và chọn giọng khớp locale;
 *   máy có giọng nhưng không giọng nào khớp ngôn ngữ trang thì không
 *   đọc (thà im lặng còn hơn giọng Anh đọc tiếng Việt), hoạt hình vẫn
 *   chạy bình thường và không bị giữ chờ.
 */

export type NarrationLocale = "vi" | "en";

/** Ký hiệu → dạng đọc, theo ngôn ngữ. Chỉ áp cho văn bản nói. */
const SYMBOL_SPEECH: Record<NarrationLocale, Array<[RegExp, string]>> = {
  vi: [
    [/Ca²⁺/g, "canxi"],
    [/Na⁺/g, "natri"],
    [/K⁺/g, "kali"],
    [/(\d+)\s*[–—-]\s*(\d+)/g, "$1 đến $2"],
    [/·/g, "."],
    [/—/g, ","],
  ],
  en: [
    [/Ca²⁺/g, "calcium"],
    [/Na⁺/g, "sodium"],
    [/K⁺/g, "potassium"],
    [/(\d+)\s*[–—-]\s*(\d+)/g, "$1 to $2"],
    [/·/g, "."],
    [/—/g, ","],
  ],
};

/**
 * Văn bản nói của một giai đoạn: đúng tiêu đề + thân caption đang
 * hiện, ký hiệu chuyển sang dạng đọc. Không rút gọn, không diễn giải.
 */
export function spokenCaption(
  title: string,
  body: string,
  locale: NarrationLocale,
): string {
  let text = `${title}. ${body}`;
  for (const [pattern, replacement] of SYMBOL_SPEECH[locale]) {
    text = text.replace(pattern, replacement);
  }
  return text
    .replace(/\s+/g, " ")
    .replace(/\s+([.,;])/g, "$1")
    .replace(/\.\s*\./g, ".")
    .trim();
}

export interface NarrationVoice {
  lang: string;
}

export interface NarrationUtterance {
  text: string;
  lang: string;
  voice: NarrationVoice | null;
  rate: number;
  onend: (() => void) | null;
  onerror: (() => void) | null;
}

export interface NarrationSynth {
  cancel(): void;
  speak(utterance: NarrationUtterance): void;
  getVoices(): NarrationVoice[];
  addEventListener?(type: "voiceschanged", listener: () => void): void;
  removeEventListener?(type: "voiceschanged", listener: () => void): void;
}

export interface NarrationDeps {
  synth: NarrationSynth | null;
  createUtterance: (text: string) => NarrationUtterance;
  /** Tách cancel/speak sang tick sau; tiêm được để test. */
  defer?: (fn: () => void) => void;
  /** Chờ tối đa danh sách giọng (ms) trước khi quyết định fallback. */
  voiceWaitMs?: number;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
}

export class SynapseNarration {
  private deps: NarrationDeps;
  private generation = 0;
  private speaking = false;
  private stage = -1;

  constructor(deps: NarrationDeps) {
    this.deps = deps;
  }

  /** Đang có câu đọc chưa xong — vòng lặp giữ cuối giai đoạn chờ. */
  isSpeaking(): boolean {
    return this.speaking;
  }

  currentStage(): number {
    return this.stage;
  }

  /**
   * Đọc caption của giai đoạn. Trả về true nếu câu đọc đã được xếp
   * (hoạt hình nên chờ ở cuối giai đoạn), false nếu không đọc được
   * (không TTS / không giọng khớp locale) — khi đó không giữ chờ.
   */
  async speakStage(
    stageIndex: number,
    title: string,
    body: string,
    locale: NarrationLocale,
    speed: number,
  ): Promise<boolean> {
    const synth = this.deps.synth;
    const token = ++this.generation;
    this.stage = stageIndex;
    if (!synth) {
      this.speaking = false;
      return false;
    }
    // Giữ cuối giai đoạn ngay cả trong lúc chờ danh sách giọng.
    this.speaking = true;

    const voice = await this.pickVoice(locale);
    if (token !== this.generation) return false; // đã bị stop/thay câu
    if (voice === "no-match") {
      this.speaking = false;
      return false;
    }

    const utter = this.deps.createUtterance(
      spokenCaption(title, body, locale),
    );
    utter.lang = locale === "vi" ? "vi-VN" : "en-US";
    if (voice) utter.voice = voice;
    utter.rate = Math.min(2, Math.max(0.5, speed));
    const finish = () => {
      if (token === this.generation) this.speaking = false;
    };
    utter.onend = finish;
    utter.onerror = finish;

    synth.cancel();
    const defer = this.deps.defer ?? ((fn) => setTimeout(fn, 50));
    defer(() => {
      if (token !== this.generation) return;
      synth.speak(utter);
    });
    return true;
  }

  /** Cắt giọng ngay (tạm dừng/kéo thanh/bước tay/rời trang). */
  stop(): void {
    this.generation += 1;
    this.speaking = false;
    this.stage = -1;
    this.deps.synth?.cancel();
  }

  /**
   * Chọn giọng khớp locale. getVoices() lần đầu thường rỗng nên chờ
   * voiceschanged tối đa voiceWaitMs. Trả giọng khớp, null khi danh
   * sách vẫn rỗng (để trình duyệt tự chọn theo lang), hoặc "no-match"
   * khi máy có giọng nhưng không giọng nào khớp ngôn ngữ trang.
   */
  private pickVoice(
    locale: NarrationLocale,
  ): Promise<NarrationVoice | null | "no-match"> {
    const synth = this.deps.synth;
    if (!synth) return Promise.resolve("no-match");
    const match = () =>
      synth
        .getVoices()
        .find((v) => v.lang.toLowerCase().startsWith(locale));
    const found = match();
    if (found) return Promise.resolve(found);
    if (synth.getVoices().length > 0) return Promise.resolve("no-match");
    if (!synth.addEventListener) return Promise.resolve(null);

    const waitMs = this.deps.voiceWaitMs ?? 800;
    const setTimer =
      this.deps.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
    const clearTimer =
      this.deps.clearTimer ??
      ((handle) => clearTimeout(handle as ReturnType<typeof setTimeout>));
    return new Promise((resolve) => {
      let settled = false;
      const done = (value: NarrationVoice | null | "no-match") => {
        if (settled) return;
        settled = true;
        clearTimer(timer);
        synth.removeEventListener?.("voiceschanged", onVoices);
        resolve(value);
      };
      const onVoices = () => {
        const voice = match();
        if (voice) done(voice);
        else if (synth.getVoices().length > 0) done("no-match");
      };
      const timer = setTimer(() => {
        const voice = match();
        if (voice) done(voice);
        else done(synth.getVoices().length > 0 ? "no-match" : null);
      }, waitMs);
      synth.addEventListener?.("voiceschanged", onVoices);
    });
  }
}
