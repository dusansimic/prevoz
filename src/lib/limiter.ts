export interface LimiterOptions {
  /** Tasks that may run at the same time. */
  maxConcurrent: number;
  /** Minimum time between two starts. */
  minIntervalMs: number;
}

/**
 * Returns a function that runs tasks in call order, within the limits. It uses
 * timers only, so a changed system clock cannot stall the queue.
 */
export function createLimiter({ maxConcurrent, minIntervalMs }: LimiterOptions) {
  const queue: Array<() => void> = [];
  let running = 0;
  let coolingDown = false;

  function next(): void {
    if (coolingDown || running >= maxConcurrent) return;
    const start = queue.shift();
    if (!start) return;
    running += 1;
    coolingDown = true;
    setTimeout(() => {
      coolingDown = false;
      next();
    }, minIntervalMs);
    start();
  }

  return async function limit<T>(task: () => Promise<T>): Promise<T> {
    await new Promise<void>((resolve) => {
      queue.push(resolve);
      next();
    });
    try {
      return await task();
    } finally {
      running -= 1;
      next();
    }
  };
}
