import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type FakeAudio = {
  currentTime: number;
  onended: (() => void) | null;
  onerror: (() => void) | null;
  pause: ReturnType<typeof vi.fn>;
  play: ReturnType<typeof vi.fn>;
  src: string;
  volume: number;
};

const resolveSpy = vi.fn((url: string) => Promise.resolve(url));

vi.mock("@/features/workout/domain/audio-cache", () => ({
  resolveCachedAudioUrl: (url: string) => resolveSpy(url),
}));

function abortError(): DOMException {
  return new DOMException("The play() request was interrupted", "AbortError");
}

async function flush(): Promise<void> {
  for (let i = 0; i < 5; i += 1) {
    await Promise.resolve();
  }
}

describe("playPrerecordedAudio interruption handling", () => {
  let audio: FakeAudio;
  let rejectPlay: Array<(error: unknown) => void>;

  beforeEach(() => {
    vi.resetModules();
    rejectPlay = [];
    audio = {
      currentTime: 0,
      onended: null,
      onerror: null,
      pause: vi.fn(),
      play: vi.fn(
        () =>
          new Promise<void>((_resolve, reject) => {
            rejectPlay.push(reject);
          }),
      ),
      src: "",
      volume: 1,
    };
    vi.stubGlobal(
      "Audio",
      vi.fn(function FakeAudioCtor() {
        return audio;
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // onEnd fires exactly when the failure path (warning tone) runs.
  async function loadModule() {
    return import("@/features/workout/domain/audio-cues");
  }

  it("does not beep when a newer cue interrupts an error cue", async () => {
    const { playPrerecordedAudio } = await loadModule();
    const onEnd = vi.fn();

    playPrerecordedAudio("https://cdn.test/system/vi/knee_angle.mp3", { onEnd, priority: "error" });
    await flush();
    playPrerecordedAudio("https://cdn.test/counts/vi/5.mp3", { priority: "normal" });
    await flush();

    rejectPlay[0]?.(abortError());
    audio.onerror?.();
    await flush();

    expect(audio.src).toBe("https://cdn.test/counts/vi/5.mp3");
    expect(onEnd).not.toHaveBeenCalled();
    expect(audio.play).toHaveBeenCalledTimes(2);
  });

  it("reports a real load failure only once even when error event and play rejection both fire", async () => {
    const { playPrerecordedAudio } = await loadModule();
    const onEnd = vi.fn();

    playPrerecordedAudio("https://cdn.test/system/vi/missing.mp3", { onEnd, priority: "error" });
    await flush();

    audio.onerror?.();
    rejectPlay[0]?.(new DOMException("Failed to load", "NotSupportedError"));
    await flush();

    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("ignores a stale failure after cancelAllSpeech", async () => {
    const { cancelAllSpeech, playPrerecordedAudio } = await loadModule();
    const onEnd = vi.fn();

    playPrerecordedAudio("https://cdn.test/system/vi/knee_angle.mp3", { onEnd, priority: "error" });
    await flush();
    cancelAllSpeech();
    rejectPlay[0]?.(abortError());
    await flush();

    expect(onEnd).not.toHaveBeenCalled();
  });
});

describe("resolveCachedAudioUrl on a cache miss", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns the network URL immediately instead of waiting for the download", async () => {
    vi.doUnmock("@/features/workout/domain/audio-cache");
    const fetchMock = vi.fn(() => new Promise<Response>(() => {}));
    const put = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("caches", {
      open: vi.fn(async () => ({ match: vi.fn(async () => undefined), put })),
    });

    const { resolveCachedAudioUrl } = await import("@/features/workout/domain/audio-cache");
    const url = "https://cdn.test/counts/vi/7.mp3";

    await expect(resolveCachedAudioUrl(url)).resolves.toBe(url);
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("serves a Blob URL once the MP3 is in Cache Storage", async () => {
    vi.doUnmock("@/features/workout/domain/audio-cache");
    const blob = { size: 3 } as Blob;
    vi.stubGlobal("caches", {
      open: vi.fn(async () => ({
        match: vi.fn(async () => ({ blob: async () => blob })),
        put: vi.fn(),
      })),
    });
    const createObjectURL = vi.fn(() => "blob:cached-7");
    vi.spyOn(URL, "createObjectURL").mockImplementation(createObjectURL);

    const { resolveCachedAudioUrl } = await import("@/features/workout/domain/audio-cache");
    const url = "https://cdn.test/counts/vi/7.mp3";

    await expect(resolveCachedAudioUrl(url)).resolves.toBe("blob:cached-7");
    await expect(resolveCachedAudioUrl(url)).resolves.toBe("blob:cached-7");
    expect(createObjectURL).toHaveBeenCalledTimes(1);
  });
});
