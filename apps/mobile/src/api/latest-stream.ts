export class LatestStream<T> implements AsyncIterable<T> {
  private pending?: { value: T };
  private terminal?: { value: T };
  private wake?: () => void;
  private closed = false;
  constructor(private readonly first: T) {}
  offer(value: T) {
    if (!this.closed && !this.terminal) {
      this.pending = { value };
      this.wake?.();
    }
  }
  endWith(value: T) {
    if (!this.closed && !this.terminal) {
      this.pending = undefined;
      this.terminal = { value };
      this.wake?.();
    }
  }
  close() {
    this.closed = true;
    this.pending = undefined;
    this.terminal = undefined;
    this.wake?.();
    this.wake = undefined;
  }
  async *[Symbol.asyncIterator]() {
    try {
      if (this.closed) return;
      yield this.first;
      while (!this.closed) {
        if (this.terminal) {
          yield this.terminal.value;
          return;
        }
        if (this.pending) {
          const { value } = this.pending;
          this.pending = undefined;
          yield value;
        } else {
          await new Promise<void>((resolve) => {
            this.wake = resolve;
          });
          this.wake = undefined;
        }
      }
    } finally {
      this.close();
    }
  }
}
