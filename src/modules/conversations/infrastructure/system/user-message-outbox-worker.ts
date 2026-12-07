import { Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';

import type { ProcessUserMessageOutbox } from '../../application/process-user-message-outbox';

@Injectable()
export class UserMessageOutboxWorker implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setTimeout>;
  private stopping = false;
  private active: Promise<void> = Promise.resolve();
  private readonly inFlight = new Set<Promise<boolean>>();

  constructor(
    private readonly enabled: boolean,
    private readonly processor: ProcessUserMessageOutbox,
    private readonly concurrency: number,
    private readonly pollMs: number,
  ) {}

  onModuleInit(): void {
    if (this.enabled) this.schedule(0);
  }

  async onModuleDestroy(): Promise<void> {
    this.stopping = true;
    if (this.timer !== undefined) clearTimeout(this.timer);
    await this.active;
    await Promise.all(this.inFlight);
  }

  async runCycle(): Promise<number> {
    if (!this.enabled || this.stopping) return 0;
    const tasks = Array.from({ length: this.concurrency }, () => this.processor.processOne());
    for (const task of tasks) this.inFlight.add(task);
    try {
      const results = await Promise.all(tasks);
      return results.filter(Boolean).length;
    } finally {
      for (const task of tasks) this.inFlight.delete(task);
    }
  }

  private schedule(delay: number): void {
    if (this.stopping) return;
    this.timer = setTimeout(() => {
      this.active = this.runCycle()
        .then((processed) => {
          this.schedule(processed === 0 ? this.pollMs : 0);
        })
        .catch(() => {
          this.schedule(this.pollMs);
        });
    }, delay);
    this.timer.unref();
  }
}
