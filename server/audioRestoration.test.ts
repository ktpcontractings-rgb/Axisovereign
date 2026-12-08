import { describe, expect, it, vi } from "vitest";
import { tryResumeAudioContext } from "../client/src/hooks/useElevenLabsVoice";

describe("audio restoration unlock contract", () => {
  it("accepts an already-running audio context without calling resume", async () => {
    const resume = vi.fn<() => Promise<void>>();
    const ready = await tryResumeAudioContext({ state: "running", resume });

    expect(ready).toBe(true);
    expect(resume).not.toHaveBeenCalled();
  });

  it("reports success only after a suspended context resumes", async () => {
    const context = {
      state: "suspended" as AudioContextState,
      resume: vi.fn(async () => {
        context.state = "running";
      }),
    };

    await expect(tryResumeAudioContext(context)).resolves.toBe(true);
    expect(context.resume).toHaveBeenCalledOnce();
  });

  it("fails closed when the browser rejects the resume request", async () => {
    const context = {
      state: "suspended" as AudioContextState,
      resume: vi.fn(async () => {
        throw new DOMException("Not allowed", "NotAllowedError");
      }),
    };

    await expect(tryResumeAudioContext(context)).resolves.toBe(false);
    expect(context.resume).toHaveBeenCalledOnce();
  });

  it("does not claim an unavailable or closed context is playable", async () => {
    const resume = vi.fn<() => Promise<void>>();

    await expect(tryResumeAudioContext(null)).resolves.toBe(false);
    await expect(
      tryResumeAudioContext({ state: "closed", resume }),
    ).resolves.toBe(false);
    expect(resume).not.toHaveBeenCalled();
  });
});
