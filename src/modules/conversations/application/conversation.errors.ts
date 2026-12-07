export class ConversationNotFoundError extends Error {
  constructor() {
    super('Conversation not found');
    this.name = 'ConversationNotFoundError';
  }
}

export class IdempotencyConflictError extends Error {
  constructor() {
    super('Client message identifier has already been used with different input');
    this.name = 'IdempotencyConflictError';
  }
}

export class AssistantResponseNotFoundError extends Error {
  constructor() {
    super('Assistant response not found');
    this.name = 'AssistantResponseNotFoundError';
  }
}

export class AssistantResponseNotCompletedError extends Error {
  constructor() {
    super('Assistant response is not completed');
    this.name = 'AssistantResponseNotCompletedError';
  }
}

export class AssistantResponseSourceMessageNotFoundError extends Error {
  constructor() {
    super('Assistant response source message not found');
    this.name = 'AssistantResponseSourceMessageNotFoundError';
  }
}

export class AssistantResponseIdempotencyConflictError extends Error {
  constructor() {
    super('Client response identifier has already been used with different input');
    this.name = 'AssistantResponseIdempotencyConflictError';
  }
}

export class AssistantResponseStreamActiveError extends Error {
  constructor() {
    super('Assistant response already has an active stream');
    this.name = 'AssistantResponseStreamActiveError';
  }
}

export class AssistantResponseAlreadyActiveError extends Error {
  constructor() {
    super('Conversation already has an active assistant response');
    this.name = 'AssistantResponseAlreadyActiveError';
  }
}
