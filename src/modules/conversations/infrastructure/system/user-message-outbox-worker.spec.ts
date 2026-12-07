import type { ProcessUserMessageOutbox } from '../../application/process-user-message-outbox';
import { UserMessageOutboxWorker } from './user-message-outbox-worker';

describe('UserMessageOutboxWorker', () => {
  it('does not claim when delivery is disabled', async () => {
    const processOne = jest.fn().mockResolvedValue(true);
    const worker = new UserMessageOutboxWorker(
      false,
      { processOne } as unknown as ProcessUserMessageOutbox,
      1,
      1_000,
    );
    worker.onModuleInit();
    await expect(worker.runCycle()).resolves.toBe(0);
    expect(processOne).not.toHaveBeenCalled();
    await worker.onModuleDestroy();
  });

  it('bounds each cycle by configured concurrency', async () => {
    const processOne = jest.fn().mockResolvedValue(true);
    const worker = new UserMessageOutboxWorker(
      true,
      { processOne } as unknown as ProcessUserMessageOutbox,
      2,
      1_000,
    );
    await expect(worker.runCycle()).resolves.toBe(2);
    expect(processOne).toHaveBeenCalledTimes(2);
    await worker.onModuleDestroy();
  });

  it('waits for in-flight work during graceful shutdown', async () => {
    let release!: () => void;
    const processOne = jest.fn(
      () => new Promise<boolean>((resolve) => (release = () => resolve(true))),
    );
    const worker = new UserMessageOutboxWorker(
      true,
      { processOne } as unknown as ProcessUserMessageOutbox,
      1,
      1_000,
    );
    const cycle = worker.runCycle();
    const shutdown = worker.onModuleDestroy();
    let stopped = false;
    void shutdown.then(() => (stopped = true));
    await Promise.resolve();
    expect(stopped).toBe(false);
    release();
    await cycle;
    await shutdown;
    expect(stopped).toBe(true);
    await expect(worker.runCycle()).resolves.toBe(0);
  });
});
