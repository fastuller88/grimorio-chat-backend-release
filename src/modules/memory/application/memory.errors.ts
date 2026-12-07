export class MemoryNotFoundError extends Error {
  constructor() {
    super('Memory not found');
    this.name = 'MemoryNotFoundError';
  }
}

export class MemorySourceNotFoundError extends Error {
  constructor() {
    super('Memory source not found');
    this.name = 'MemorySourceNotFoundError';
  }
}

export class MemoryIdempotencyConflictError extends Error {
  constructor() {
    super('Client memory identifier has already been used with different input');
    this.name = 'MemoryIdempotencyConflictError';
  }
}

export class MemoryVersionConflictError extends Error {
  constructor() {
    super('Memory changed after the supplied version');
    this.name = 'MemoryVersionConflictError';
  }
}

export class MemoryExportTooLargeError extends Error {
  constructor() {
    super('Memory export exceeds the synchronous export limit');
    this.name = 'MemoryExportTooLargeError';
  }
}
