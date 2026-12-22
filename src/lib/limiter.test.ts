import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createLimiter } from "./limiter";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

describe("createLimiter", () => {
  it("starts the first task at once and spaces the next ones, in order", async () => {
    const limit = createLimiter({ maxConcurrent: 10, minIntervalMs: 100 });
    const started: number[] = [];
    for (const n of [1, 2, 3]) void limit(async () => started.push(n));

    await vi.advanceTimersByTimeAsync(0);
    expect(started).toEqual([1]);
    await vi.advanceTimersByTimeAsync(99);
    expect(started).toEqual([1]);
    await vi.advanceTimersByTimeAsync(1);
    expect(started).toEqual([1, 2]);
    await vi.advanceTimersByTimeAsync(100);
    expect(started).toEqual([1, 2, 3]);
  });

  it("never runs more tasks than allowed", async () => {
    const limit = createLimiter({ maxConcurrent: 2, minIntervalMs: 1 });
    let running = 0;
    let peak = 0;
    const all = Promise.all(
      Array.from({ length: 6 }, () =>
        limit(async () => {
          running += 1;
          peak = Math.max(peak, running);
          await sleep(50);
          running -= 1;
        }),
      ),
    );
    await vi.runAllTimersAsync();
    await all;
    expect(peak).toBe(2);
    expect(running).toBe(0);
  });

  it("returns the result, passes the error on and frees the slot", async () => {
    const limit = createLimiter({ maxConcurrent: 1, minIntervalMs: 0 });
    const failed = expect(
      limit(async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    const passed = expect(limit(async () => "ok")).resolves.toBe("ok");
    await vi.runAllTimersAsync();
    await Promise.all([failed, passed]);
  });
});
