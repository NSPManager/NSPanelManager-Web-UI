import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startHoldTimer } from "./holdTimer";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("startHoldTimer", () => {
  it("reports progress and completes once after the duration", () => {
    const onProgress = vi.fn();
    const onComplete = vi.fn();
    startHoldTimer({ durationMs: 3000, onProgress, onComplete });

    vi.advanceTimersByTime(1500);
    expect(onProgress.mock.lastCall![0]).toBeCloseTo(0.5, 1);
    expect(onComplete).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1500);
    expect(onProgress).toHaveBeenLastCalledWith(1);
    expect(onComplete).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(3000); // stopped: no more calls
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("never completes when cancelled early", () => {
    const onComplete = vi.fn();
    const cancel = startHoldTimer({
      durationMs: 3000,
      onProgress: () => {},
      onComplete,
    });
    vi.advanceTimersByTime(2900);
    cancel();
    vi.advanceTimersByTime(5000);
    expect(onComplete).not.toHaveBeenCalled();
  });
});
