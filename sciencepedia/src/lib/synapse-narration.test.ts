import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  SYNAPSE_NARRATION_AUDIO,
  SynapseNarration,
  spokenCaption,
  type NarrationSynth,
  type NarrationUtterance,
  type NarrationVoice,
} from "./synapse-narration";

type SynapseCopy = Record<string, string>;
function synapseCopy(locale: "vi" | "en"): SynapseCopy {
  const messages = JSON.parse(
    readFileSync(join(process.cwd(), `messages/${locale}.json`), "utf8"),
  ) as { microWorld: { synapse: SynapseCopy } };
  return messages.microWorld.synapse;
}

test("văn bản đọc = đúng caption đang hiện, ký hiệu chuyển dạng đọc (VI)", () => {
  const copy = synapseCopy("vi");
  for (let stage = 1; stage <= 5; stage += 1) {
    const spoken = spokenCaption(
      copy[`stage${stage}Title`],
      copy[`stage${stage}Body`],
      "vi",
    );
    // Không còn ký hiệu hoá học thô trong văn bản nói.
    assert.doesNotMatch(spoken, /Ca²⁺|Na⁺|K⁺/);
    // Mọi từ nội dung của caption đều có mặt (không rút gọn/diễn giải).
    const captionWords = `${copy[`stage${stage}Title`]} ${copy[`stage${stage}Body`]}`
      .replace(/Ca²⁺|Na⁺|K⁺|·|—|\d+–\d+/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2);
    for (const word of captionWords) {
      assert.ok(
        spoken.includes(word.replace(/[.;]$/, "")),
        `giai đoạn ${stage} thiếu từ "${word}" trong: ${spoken}`,
      );
    }
  }
  assert.match(
    spokenCaption(copy.stage2Title, copy.stage2Body, "vi"),
    /canxi tràn vào kích các túi chứa neo vào vùng hoạt động của màng/,
  );
  assert.match(
    spokenCaption(copy.stage1Title, copy.stage1Body, "vi"),
    /kênh natri mở rồi kali đóng lại/,
  );
  assert.match(
    spokenCaption(copy.stage3Title, copy.stage3Body, "vi"),
    /20 đến 40 nanomet/,
  );
});

test("văn bản đọc = đúng caption đang hiện (EN)", () => {
  const copy = synapseCopy("en");
  assert.match(
    spokenCaption(copy.stage2Title, copy.stage2Body, "en"),
    /calcium influx drives vesicles to dock/,
  );
  assert.match(
    spokenCaption(copy.stage1Title, copy.stage1Body, "en"),
    /sodium channels open and potassium channels reset/,
  );
  assert.match(
    spokenCaption(copy.stage3Title, copy.stage3Body, "en"),
    /20 to 40 nanometres/,
  );
});

test("không còn khóa narration rút gọn trong messages", () => {
  for (const locale of ["vi", "en"] as const) {
    const copy = synapseCopy(locale);
    for (let stage = 1; stage <= 5; stage += 1) {
      assert.equal(copy[`narration${stage}`], undefined);
    }
  }
});

class MockSynth implements NarrationSynth {
  voices: NarrationVoice[] = [{ lang: "vi-VN" }, { lang: "en-US" }];
  spoken: NarrationUtterance[] = [];
  cancels = 0;
  resumes = 0;
  private listeners = new Set<() => void>();

  cancel() {
    this.cancels += 1;
  }
  speak(utterance: NarrationUtterance) {
    this.spoken.push(utterance);
  }
  resume() {
    this.resumes += 1;
  }
  getVoices() {
    return this.voices;
  }
  addEventListener(_type: "voiceschanged", listener: () => void) {
    this.listeners.add(listener);
  }
  removeEventListener(_type: "voiceschanged", listener: () => void) {
    this.listeners.delete(listener);
  }
  emitVoicesChanged() {
    for (const listener of this.listeners) listener();
  }
}

function makeNarration(synth: MockSynth | null) {
  const deferred: Array<() => void> = [];
  const statuses: string[] = [];
  const narration = new SynapseNarration({
    synth,
    onStatus: (status) => statuses.push(status),
    createUtterance: (text) => ({
      text,
      lang: "",
      voice: null,
      rate: 1,
      onend: null,
      onerror: null,
    }),
    defer: (fn) => deferred.push(fn),
    voiceWaitMs: 10,
  });
  return {
    narration,
    statuses,
    flushDeferred: () => deferred.splice(0).forEach((fn) => fn()),
  };
}

test("đọc caption giai đoạn, giữ isSpeaking tới khi utterance kết thúc", async () => {
  const synth = new MockSynth();
  const { narration, flushDeferred } = makeNarration(synth);
  const copy = synapseCopy("vi");

  const queued = await narration.speakStage(
    1,
    copy.stage2Title,
    copy.stage2Body,
    "vi",
    1,
  );
  assert.equal(queued, true);
  assert.equal(narration.isSpeaking(), true);
  // cancel trước, speak tách tick sau.
  assert.equal(synth.cancels, 1);
  assert.equal(synth.spoken.length, 0);
  flushDeferred();
  assert.equal(synth.spoken.length, 1);
  assert.equal(
    synth.spoken[0].text,
    spokenCaption(copy.stage2Title, copy.stage2Body, "vi"),
  );
  assert.equal(synth.spoken[0].lang, "vi-VN");
  assert.equal(synth.spoken[0].voice?.lang, "vi-VN");

  synth.spoken[0].onend?.();
  assert.equal(narration.isSpeaking(), false);
});

test("stop cắt giọng và utterance cũ không hồi sinh trạng thái", async () => {
  const synth = new MockSynth();
  const { narration, flushDeferred } = makeNarration(synth);
  await narration.speakStage(0, "1 · A", "Thân A.", "vi", 1);
  flushDeferred();
  narration.stop();
  assert.equal(narration.isSpeaking(), false);
  assert.equal(synth.cancels, 2);
  // Câu mới sau stop; end của câu cũ không tắt trạng thái câu mới.
  await narration.speakStage(1, "2 · B", "Thân B.", "vi", 1);
  flushDeferred();
  assert.equal(narration.isSpeaking(), true);
  synth.spoken[0].onend?.();
  assert.equal(narration.isSpeaking(), true);
  synth.spoken[1].onend?.();
  assert.equal(narration.isSpeaking(), false);
});

test("câu xếp chờ tick bị stop thì không bao giờ speak", async () => {
  const synth = new MockSynth();
  const { narration, flushDeferred } = makeNarration(synth);
  await narration.speakStage(0, "1 · A", "Thân A.", "vi", 1);
  narration.stop();
  flushDeferred();
  assert.equal(synth.spoken.length, 0);
});

test("không giọng khớp locale thì đọc giọng mặc định + báo fallback", async () => {
  const synth = new MockSynth();
  synth.voices = [{ lang: "en-US", default: true }, { lang: "fr-FR" }];
  const { narration, statuses, flushDeferred } = makeNarration(synth);
  const queued = await narration.speakStage(0, "1 · A", "Thân A.", "vi", 1);
  flushDeferred();
  // Linh 2026-12-18: bấm Phát không nghe thấy gì — không im lặng nữa.
  assert.equal(queued, true);
  assert.equal(synth.spoken.length, 1);
  assert.equal(synth.spoken[0].voice?.lang, "en-US");
  assert.deepEqual(statuses, ["fallback-voice"]);
  synth.spoken[0].onend?.();
  assert.equal(narration.isSpeaking(), false);
});

test("resume trước speak gỡ paused Chrome; lỗi thật báo status error", async () => {
  const synth = new MockSynth();
  const { narration, statuses, flushDeferred } = makeNarration(synth);
  narration.resume();
  await narration.speakStage(0, "1 · A", "Thân A.", "vi", 1);
  flushDeferred();
  assert.ok(synth.resumes >= 2);
  synth.spoken[0].onerror?.({ error: "synthesis-failed" });
  assert.equal(narration.isSpeaking(), false);
  assert.equal(statuses.at(-1), "error");
  // Lỗi do cancel chủ động không báo.
  await narration.speakStage(1, "2 · B", "Thân B.", "vi", 1);
  flushDeferred();
  synth.spoken[1].onerror?.({ error: "canceled" });
  assert.equal(statuses.at(-1), "ok");
});

test("chờ voiceschanged khi danh sách giọng ban đầu rỗng", async () => {
  const synth = new MockSynth();
  synth.voices = [];
  const { narration, flushDeferred } = makeNarration(synth);
  const pending = narration.speakStage(0, "1 · A", "Thân A.", "vi", 1);
  synth.voices = [{ lang: "vi-VN" }];
  synth.emitVoicesChanged();
  assert.equal(await pending, true);
  flushDeferred();
  assert.equal(synth.spoken[0].voice?.lang, "vi-VN");
});

test("không có TTS thì không đọc, không giữ chờ, báo no-tts", async () => {
  const { narration, statuses } = makeNarration(null);
  assert.equal(await narration.speakStage(0, "1 · A", "Thân.", "vi", 1), false);
  assert.equal(narration.isSpeaking(), false);
  assert.deepEqual(statuses, ["no-tts"]);
});

test("tốc độ đọc khớp tốc độ hoạt hình 0,5/1/2", async () => {
  const synth = new MockSynth();
  const { narration, flushDeferred } = makeNarration(synth);
  for (const speed of [0.5, 1, 2]) {
    await narration.speakStage(0, "1 · A", "Thân A.", "vi", speed);
    flushDeferred();
    assert.equal(synth.spoken.at(-1)?.rate, speed);
    narration.stop();
  }
});

test("MP3 đọc sẵn: đủ 5 giai đoạn × VI/EN, file thật trong public", () => {
  for (const locale of ["vi", "en"] as const) {
    assert.equal(SYNAPSE_NARRATION_AUDIO[locale].length, 5);
    for (const url of SYNAPSE_NARRATION_AUDIO[locale]) {
      assert.match(url, /^\/audio\/synapse\/(vi|en)-stage[1-5]\.[0-9a-f]{10}\.mp3$/);
      const bytes = readFileSync(join(process.cwd(), "public", url));
      assert.ok(bytes.length > 50_000, `${url} quá nhỏ`);
      assert.equal(bytes.subarray(0, 3).toString("latin1"), "ID3");
    }
  }
});

test("phát MP3 trước, lỗi file mới rơi về giọng trình duyệt", async () => {
  const played: string[] = [];
  let synthSpoke = 0;
  const narration = new SynapseNarration({
    synth: {
      cancel() {},
      speak() { synthSpoke += 1; },
      getVoices: () => [{ lang: "vi-VN" }],
    },
    createUtterance: (text) => ({ text, lang: "", voice: null, rate: 1, onend: null, onerror: null }),
    createAudio: (url) => {
      played.push(url);
      return {
        playbackRate: 1, onended: null, onerror: null,
        play: () => Promise.resolve(), pause() {},
      };
    },
    defer: (fn) => fn(),
  });
  assert.equal(await narration.speakStage(1, "2 · Ca²⁺", "thân", "vi", 2), true);
  assert.deepEqual(played, [SYNAPSE_NARRATION_AUDIO.vi[1]]);
  assert.equal(synthSpoke, 0);
  assert.equal(narration.isSpeaking(), true);

  const failing = new SynapseNarration({
    synth: {
      cancel() {},
      speak() { synthSpoke += 1; },
      getVoices: () => [{ lang: "vi-VN" }],
    },
    createUtterance: (text) => ({ text, lang: "", voice: null, rate: 1, onend: null, onerror: null }),
    createAudio: () => ({
      playbackRate: 1, onended: null, onerror: null,
      play: () => Promise.reject(new Error("404")), pause() {},
    }),
    defer: (fn) => fn(),
  });
  assert.equal(await failing.speakStage(0, "1", "thân", "vi", 1), true);
  assert.equal(synthSpoke, 1);
});
