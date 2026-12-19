interface HoldTimerOptions {
  durationMs: number;
  //Called about every stepMs with the progress from 0 to 1.
  onProgress: (progress: number) => void;
  //Called once when the hold has lasted durationMs.
  onComplete: () => void;
  stepMs?: number;
}

//Counts a hold from 0 to 1 over durationMs. Returns a function that cancels
//it. Plain timers (no React) so it can be tested with fake timers.
export function startHoldTimer({
  durationMs,
  onProgress,
  onComplete,
  stepMs = 30,
}: HoldTimerOptions): () => void {
  const start = Date.now();
  const id = setInterval(() => {
    const progress = Math.min(1, (Date.now() - start) / durationMs);
    onProgress(progress);
    if (progress >= 1) {
      clearInterval(id);
      onComplete();
    }
  }, stepMs);
  return () => clearInterval(id);
}
