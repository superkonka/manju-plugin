/**
 * 并发限速与任务队列
 * 支持：并发上限、速率限制、失败重试、失败分类回调
 */
export class TaskQueue {
  constructor({ concurrency = 2, intervalMs = 0, maxRetries = 2, onRetry = null } = {}) {
    this.concurrency = Math.max(1, Number(concurrency) || 1);
    this.intervalMs = Math.max(0, Number(intervalMs) || 0);
    this.maxRetries = Math.max(0, Number(maxRetries) || 0);
    this.onRetry = onRetry;
    this.pending = [];
    this.active = 0;
    this.lastStart = 0;
  }

  push(task, meta = {}) {
    return new Promise((resolve, reject) => {
      this.pending.push({ task, meta, resolve, reject });
      this.#drain();
    });
  }

  async #drain() {
    while (this.active < this.concurrency && this.pending.length > 0) {
      const item = this.pending.shift();
      this.active++;
      this.#runItem(item).finally(() => {
        this.active--;
        this.#drain();
      });
    }
  }

  async #runItem({ task, meta, resolve, reject }) {
    if (this.intervalMs > 0) {
      const now = Date.now();
      const wait = Math.max(0, this.lastStart + this.intervalMs - now);
      if (wait > 0) await new Promise(r => setTimeout(r, wait));
      this.lastStart = Date.now();
    }

    let attempt = 0;
    while (attempt <= this.maxRetries) {
      try {
        const result = await task(meta, attempt);
        resolve({ ok: true, result, meta, attempt });
        return;
      } catch (err) {
        attempt++;
        const canRetry = attempt <= this.maxRetries;
        if (this.onRetry) {
          try { this.onRetry({ err, meta, attempt, canRetry }); } catch {}
        }
        if (!canRetry) {
          reject({ ok: false, error: err, meta, attempt: attempt - 1 });
          return;
        }
      }
    }
  }
}
