export class TimerManager {
  private timers = new Map<string, NodeJS.Timeout>();
  private intervals = new Map<string, NodeJS.Timeout>();

  clear(key: string): void {
    const timeout = this.timers.get(key);
    if (timeout) clearTimeout(timeout);
    const interval = this.intervals.get(key);
    if (interval) clearInterval(interval);
    this.timers.delete(key);
    this.intervals.delete(key);
  }

  start(
    key: string,
    seconds: number,
    onTick: (secondsLeft: number) => void,
    onFinish: () => void
  ): void {
    this.clear(key);
    let left = seconds;
    onTick(left);
    const interval = setInterval(() => {
      left -= 1;
      onTick(left);
      if (left <= 0) {
        this.clear(key);
        onFinish();
      }
    }, 1000);
    this.intervals.set(key, interval);
  }
}
