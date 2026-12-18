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
 * - Chờ danh sách giọng (voiceschanged) và chọn giọng khớp locale.
 *   Máy không có giọng khớp ngôn ngữ trang (Linh 2026-12-18 bấm Phát
 *   không nghe thấy gì — bản cũ im lặng hẳn) thì đọc bằng giọng mặc
 *   định của máy và báo trạng thái "fallback-voice" để giao diện hiện
 *   dòng gợi ý nhỏ, không im lặng âm thầm nữa.
 * - resume() trước khi speak + nhắc resume định kỳ lúc đang đọc:
 *   Chrome hay kẹt trạng thái paused sau cancel/câu dài, speak xong
 *   không phát tiếng và onend không bao giờ tới.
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
  default?: boolean;
}

/** Trạng thái giọng đọc để giao diện báo cho người xem biết. */
export type NarrationStatus = "ok" | "fallback-voice" | "no-tts" | "error";

export interface NarrationUtterance {
  text: string;
  lang: string;
  voice: NarrationVoice | null;
  rate: number;
  onend: (() => void) | null;
  onerror: ((event?: { error?: string }) => void) | null;
}

export interface NarrationSynth {
  cancel(): void;
  speak(utterance: NarrationUtterance): void;
  resume?(): void;
  getVoices(): NarrationVoice[];
  addEventListener?(type: "voiceschanged", listener: () => void): void;
  removeEventListener?(type: "voiceschanged", listener: () => void): void;
}

/** MP3 đọc sẵn từng giai đoạn (Linh 2026-12-18: như Tuệ Pháp, máy nào
 * cũng nghe được, không phụ thuộc giọng trình duyệt). Tên file mang
 * dấu vân nội dung; đổi caption phải tạo lại file + cập nhật bảng này. */
export const SYNAPSE_NARRATION_AUDIO: Record<NarrationLocale, string[]> = {
  vi: [
    "/audio/synapse/vi-stage1.832e2f1829.mp3",
    "/audio/synapse/vi-stage2.62fd35ab94.mp3",
    "/audio/synapse/vi-stage3.8d3271ecc5.mp3",
    "/audio/synapse/vi-stage4.f6c95eb4c4.mp3",
    "/audio/synapse/vi-stage5.387c51b060.mp3",
  ],
  en: [
    "/audio/synapse/en-stage1.77312acc85.mp3",
    "/audio/synapse/en-stage2.caf2e3547e.mp3",
    "/audio/synapse/en-stage3.759493fd56.mp3",
    "/audio/synapse/en-stage4.a8433a1d8b.mp3",
    "/audio/synapse/en-stage5.fe6e73fcb4.mp3",
  ],
};

export interface NarrationAudio {
  playbackRate: number;
  preservesPitch?: boolean;
  onended: ((event?: unknown) => void) | null;
  onerror: ((event?: unknown) => void) | null;
  play(): Promise<void> | void;
  pause(): void;
}

export interface NarrationDeps {
  synth: NarrationSynth | null;
  /** Tạo phần tử audio cho MP3 đọc sẵn; thiếu thì dùng giọng trình duyệt. */
  createAudio?: (url: string) => NarrationAudio;
  createUtterance: (text: string) => NarrationUtterance;
  /** Tách cancel/speak sang tick sau; tiêm được để test. */
  defer?: (fn: () => void) => void;
  /** Chờ tối đa danh sách giọng (ms) trước khi quyết định fallback. */
  voiceWaitMs?: number;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
  /** Báo trạng thái giọng (fallback/không TTS/lỗi) cho giao diện. */
  onStatus?: (status: NarrationStatus) => void;
}

export class SynapseNarration {
  private deps: NarrationDeps;
  private generation = 0;
  private speaking = false;
  private stage = -1;
  private resumeTimer: unknown = null;
  private audio: NarrationAudio | null = null;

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
    // Giữ cuối giai đoạn ngay cả trong lúc chờ danh sách giọng.
    this.speaking = true;

    // Ưu tiên MP3 đọc sẵn; lỗi tải/phát mới rơi về giọng trình duyệt.
    const url = SYNAPSE_NARRATION_AUDIO[locale][stageIndex];
    if (this.deps.createAudio && url) {
      const played = await this.playAudio(url, token, speed);
      if (played || token !== this.generation) return played;
    }

    if (!synth) {
      this.speaking = false;
      this.deps.onStatus?.("no-tts");
      return false;
    }
    const picked = await this.pickVoice(locale);
    if (token !== this.generation) return false; // đã bị stop/thay câu
    const voice = picked?.voice ?? null;
    this.deps.onStatus?.(picked?.fallback ? "fallback-voice" : "ok");

    const utter = this.deps.createUtterance(
      spokenCaption(title, body, locale),
    );
    utter.lang = locale === "vi" ? "vi-VN" : "en-US";
    if (voice) utter.voice = voice;
    utter.rate = Math.min(2, Math.max(0.5, speed));
    const finish = () => {
      if (token === this.generation) {
        this.speaking = false;
        this.clearResumeTimer();
      }
    };
    utter.onend = finish;
    utter.onerror = (event) => {
      finish();
      // cancel/chuyển câu chủ động không phải lỗi cần báo.
      const code = event?.error;
      if (
        token === this.generation &&
        code !== "canceled" &&
        code !== "interrupted"
      ) {
        this.deps.onStatus?.("error");
      }
    };

    synth.cancel();
    const defer = this.deps.defer ?? ((fn) => setTimeout(fn, 50));
    defer(() => {
      if (token !== this.generation) return;
      // Chrome kẹt paused sau cancel: resume ngay trước speak.
      synth.resume?.();
      synth.speak(utter);
      this.scheduleResume(token);
    });
    return true;
  }

  private async playAudio(
    url: string,
    token: number,
    speed: number,
  ): Promise<boolean> {
    let audio: NarrationAudio;
    try {
      audio = this.deps.createAudio!(url);
    } catch {
      return false;
    }
    this.audio = audio;
    audio.playbackRate = Math.min(2, Math.max(0.5, speed));
    audio.preservesPitch = true;
    return new Promise<boolean>((resolve) => {
      let settled = false;
      const settle = (ok: boolean) => {
        if (!settled) {
          settled = true;
          resolve(ok);
        }
      };
      audio.onended = () => {
        if (token === this.generation) this.speaking = false;
      };
      audio.onerror = () => {
        if (token === this.generation) settle(false);
      };
      try {
        const result = audio.play();
        if (result && typeof result.then === "function") {
          result.then(
            () => {
              if (token === this.generation) this.deps.onStatus?.("ok");
              settle(true);
            },
            () => settle(false),
          );
        } else {
          this.deps.onStatus?.("ok");
          settle(true);
        }
      } catch {
        settle(false);
      }
    });
  }

  /** Cắt giọng ngay (tạm dừng/kéo thanh/bước tay/rời trang). */
  stop(): void {
    this.generation += 1;
    this.speaking = false;
    this.stage = -1;
    this.clearResumeTimer();
    this.audio?.pause();
    this.audio = null;
    this.deps.synth?.cancel();
  }

  /** Gọi trong cử chỉ bấm Phát: gỡ paused + hâm nóng danh sách giọng. */
  resume(): void {
    const synth = this.deps.synth;
    if (!synth) return;
    synth.getVoices();
    synth.resume?.();
  }

  private scheduleResume(token: number): void {
    this.clearResumeTimer();
    const setTimer = this.deps.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
    this.resumeTimer = setTimer(() => {
      if (token !== this.generation || !this.speaking) return;
      this.deps.synth?.resume?.();
      this.scheduleResume(token);
    }, 8000);
    // Không giữ tiến trình test/server sống vì timer nhắc resume.
    (this.resumeTimer as { unref?: () => void })?.unref?.();
  }

  private clearResumeTimer(): void {
    if (this.resumeTimer === null) return;
    const clearTimer =
      this.deps.clearTimer ??
      ((handle) => clearTimeout(handle as ReturnType<typeof setTimeout>));
    clearTimer(this.resumeTimer);
    this.resumeTimer = null;
  }

  /**
   * Chọn giọng khớp locale. getVoices() lần đầu thường rỗng nên chờ
   * voiceschanged tối đa voiceWaitMs. Trả giọng khớp; danh sách vẫn
   * rỗng thì null (trình duyệt tự chọn theo lang); máy có giọng nhưng
   * không giọng nào khớp thì giọng mặc định kèm fallback=true để
   * giao diện báo — vẫn đọc, không im lặng.
   */
  private pickVoice(
    locale: NarrationLocale,
  ): Promise<{ voice: NarrationVoice | null; fallback: boolean } | null> {
    const synth = this.deps.synth;
    if (!synth) return Promise.resolve(null);
    const match = () =>
      synth
        .getVoices()
        .find((v) => v.lang.toLowerCase().startsWith(locale));
    const fallback = () => {
      const voices = synth.getVoices();
      const voice = voices.find((v) => v.default) ?? voices[0] ?? null;
      return { voice, fallback: true };
    };
    const found = match();
    if (found) return Promise.resolve({ voice: found, fallback: false });
    if (synth.getVoices().length > 0) return Promise.resolve(fallback());
    if (!synth.addEventListener) return Promise.resolve(null);

    const waitMs = this.deps.voiceWaitMs ?? 800;
    const setTimer =
      this.deps.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
    const clearTimer =
      this.deps.clearTimer ??
      ((handle) => clearTimeout(handle as ReturnType<typeof setTimeout>));
    return new Promise((resolve) => {
      let settled = false;
      const done = (
        value: { voice: NarrationVoice | null; fallback: boolean } | null,
      ) => {
        if (settled) return;
        settled = true;
        clearTimer(timer);
        synth.removeEventListener?.("voiceschanged", onVoices);
        resolve(value);
      };
      const onVoices = () => {
        const voice = match();
        if (voice) done({ voice, fallback: false });
        else if (synth.getVoices().length > 0) done(fallback());
      };
      const timer = setTimer(() => {
        const voice = match();
        if (voice) done({ voice, fallback: false });
        else done(synth.getVoices().length > 0 ? fallback() : null);
      }, waitMs);
      synth.addEventListener?.("voiceschanged", onVoices);
    });
  }
}
