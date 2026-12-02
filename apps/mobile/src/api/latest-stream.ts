export class LatestStream<T> implements AsyncIterable<T> {
  private pending?: T;
  private terminal?: T;
  private wake?: () => void;
  private closed = false;
  constructor(private readonly first: T) {}
  offer(value: T) {
    if (!this.closed && !this.terminal) {
      this.pending = value;
      this.wake?.();
    }
  }
  endWith(value: T) {
    if (!this.closed && !this.terminal) {
      this.pending = undefined;
      this.terminal = value;
      this.wake?.();
    }
  }
  close() {
    this.closed = true;
    this.pending = undefined;
    this.wake?.();
  }
  async *[Symbol.asyncIterator]() {
    try {
      if (this.closed) return;
      yield this.first;
      while (!this.closed) {
        if (this.terminal) {
          yield this.terminal;
          return;
        }
        if (this.pending) {
          const value = this.pending;
          this.pending = undefined;
          yield value;
        } else
          await new Promise<void>((resolve) => {
            this.wake = resolve;
          });
      }
    } finally {
      this.close();
    }
  }
}
