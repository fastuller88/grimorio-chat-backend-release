import type { Connection, Model } from 'mongoose';

import {
  AssistantResponseDocument,
  ACTIVE_RESPONSE_INDEX_NAME,
  AssistantResponseSchema,
} from '../modules/conversations/infrastructure/persistence/assistant-response.schema';
import {
  ConversationDocument,
  CANONICAL_CONVERSATION_INDEX_NAME,
  ConversationSchema,
} from '../modules/conversations/infrastructure/persistence/conversation.schema';
import {
  TEMPORARY_MEDIA_EXPIRY_INDEX_NAME,
  TEMPORARY_MEDIA_IDEMPOTENCY_INDEX_NAME,
  TemporaryMediaRequestDocument,
  TemporaryMediaRequestSchema,
} from '../modules/temporary-media/infrastructure/persistence/temporary-media-request.schema';
import {
  IMAGE_ATTACHMENT_CONVERSATION_INDEX_NAME,
  IMAGE_ATTACHMENT_IDEMPOTENCY_INDEX_NAME,
  ImageAttachmentDocument,
  ImageAttachmentSchema,
} from '../modules/conversations/infrastructure/persistence/image-attachment.schema';
import {
  SAVED_RESPONSE_PAGINATION_INDEX_NAME,
  SAVED_RESPONSE_UNIQUENESS_INDEX_NAME,
  SavedResponseDocument,
  SavedResponseSchema,
} from '../modules/conversations/infrastructure/persistence/saved-response.schema';

export interface WebReadinessIndexReport {
  canonicalConflictGroupCount: number;
  activeResponseConflictGroupCount: number;
  activeResponsesNeedingBackfill: number;
  terminalResponsesHoldingLease: number;
  canonicalIndexPresent: boolean;
  activeResponseIndexPresent: boolean;
  temporaryMediaIdempotencyIndexPresent: boolean;
  temporaryMediaExpiryIndexPresent: boolean;
  imageAttachmentIdempotencyIndexPresent: boolean;
  imageAttachmentConversationIndexPresent: boolean;
  savedResponseConflictGroupCount: number;
  savedResponseUniquenessIndexPresent: boolean;
  savedResponsePaginationIndexPresent: boolean;
}

export class WebReadinessIndexConflictError extends Error {
  constructor(readonly report: WebReadinessIndexReport) {
    super('Existing data conflicts with web readiness uniqueness requirements');
    this.name = 'WebReadinessIndexConflictError';
  }
}

export async function inspectWebReadinessIndexes(
  connection: Connection,
): Promise<WebReadinessIndexReport> {
  const { conversations, responses, mediaRequests, imageAttachments, savedResponses } =
    models(connection);
  const [
    canonicalConflicts,
    activeResponseConflicts,
    savedResponseConflicts,
    activeBackfill,
    terminalLease,
    indexState,
  ] = await Promise.all([
    countConflictGroups(conversations, {
      match: { isCanonical: true, deletedAt: null },
      group: { ownerId: '$ownerId' },
    }),
    countConflictGroups(responses, {
      match: { status: { $in: ['pending', 'in_progress'] } },
      group: { ownerId: '$ownerId', conversationId: '$conversationId' },
    }),
    countConflictGroups(savedResponses, {
      match: {},
      group: { ownerId: '$ownerId', responseId: '$responseId' },
    }),
    responses.countDocuments({
      status: { $in: ['pending', 'in_progress'] },
      holdsActiveLease: { $ne: true },
    }),
    responses.countDocuments({
      status: { $in: ['completed', 'failed', 'cancelled'] },
      holdsActiveLease: true,
    }),
    readIndexState(conversations, responses, mediaRequests, imageAttachments, savedResponses),
  ]);
  return {
    canonicalConflictGroupCount: canonicalConflicts,
    activeResponseConflictGroupCount: activeResponseConflicts,
    savedResponseConflictGroupCount: savedResponseConflicts,
    activeResponsesNeedingBackfill: activeBackfill,
    terminalResponsesHoldingLease: terminalLease,
    ...indexState,
  };
}

export async function ensureWebReadinessIndexes(
  connection: Connection,
): Promise<WebReadinessIndexReport> {
  const before = await inspectWebReadinessIndexes(connection);
  if (
    before.canonicalConflictGroupCount > 0 ||
    before.activeResponseConflictGroupCount > 0 ||
    before.savedResponseConflictGroupCount > 0
  ) {
    throw new WebReadinessIndexConflictError(before);
  }

  const { conversations, responses, mediaRequests, imageAttachments, savedResponses } =
    models(connection);
  await responses.updateMany(
    { status: { $in: ['pending', 'in_progress'] } },
    { $set: { holdsActiveLease: true } },
  );
  await responses.updateMany(
    { status: { $in: ['completed', 'failed', 'cancelled'] }, holdsActiveLease: true },
    { $unset: { holdsActiveLease: '' } },
  );
  await conversations.createIndexes();
  await responses.createIndexes();
  await mediaRequests.createIndexes();
  await imageAttachments.createIndexes();
  await savedResponses.createIndexes();

  const after = await inspectWebReadinessIndexes(connection);
  if (
    after.activeResponsesNeedingBackfill > 0 ||
    after.terminalResponsesHoldingLease > 0 ||
    !after.canonicalIndexPresent ||
    !after.activeResponseIndexPresent ||
    !after.temporaryMediaIdempotencyIndexPresent ||
    !after.temporaryMediaExpiryIndexPresent ||
    !after.imageAttachmentIdempotencyIndexPresent ||
    !after.imageAttachmentConversationIndexPresent ||
    !after.savedResponseUniquenessIndexPresent ||
    !after.savedResponsePaginationIndexPresent
  ) {
    throw new Error('Web readiness index verification failed');
  }
  return after;
}

function models(connection: Connection): {
  conversations: Model<ConversationDocument>;
  responses: Model<AssistantResponseDocument>;
  mediaRequests: Model<TemporaryMediaRequestDocument>;
  imageAttachments: Model<ImageAttachmentDocument>;
  savedResponses: Model<SavedResponseDocument>;
} {
  const conversations =
    (connection.models[ConversationDocument.name] as Model<ConversationDocument> | undefined) ??
    connection.model(ConversationDocument.name, ConversationSchema);
  const responses =
    (connection.models[AssistantResponseDocument.name] as
      Model<AssistantResponseDocument> | undefined) ??
    connection.model(AssistantResponseDocument.name, AssistantResponseSchema);
  const mediaRequests =
    (connection.models[TemporaryMediaRequestDocument.name] as
      Model<TemporaryMediaRequestDocument> | undefined) ??
    connection.model(TemporaryMediaRequestDocument.name, TemporaryMediaRequestSchema);
  const imageAttachments =
    (connection.models[ImageAttachmentDocument.name] as
      Model<ImageAttachmentDocument> | undefined) ??
    connection.model(ImageAttachmentDocument.name, ImageAttachmentSchema);
  const savedResponses =
    (connection.models[SavedResponseDocument.name] as Model<SavedResponseDocument> | undefined) ??
    connection.model(SavedResponseDocument.name, SavedResponseSchema);
  return { conversations, responses, mediaRequests, imageAttachments, savedResponses };
}

async function countConflictGroups<T>(
  model: Model<T>,
  input: { match: Record<string, unknown>; group: Record<string, string> },
): Promise<number> {
  const result = await model
    .aggregate<{ count: number }>([
      { $match: input.match },
      { $group: { _id: input.group, count: { $sum: 1 } } },
      { $match: { count: { $gt: 1 } } },
      { $count: 'count' },
    ])
    .exec();
  return result[0]?.count ?? 0;
}

async function readIndexState(
  conversations: Model<ConversationDocument>,
  responses: Model<AssistantResponseDocument>,
  mediaRequests: Model<TemporaryMediaRequestDocument>,
  imageAttachments: Model<ImageAttachmentDocument>,
  savedResponses: Model<SavedResponseDocument>,
): Promise<{
  canonicalIndexPresent: boolean;
  activeResponseIndexPresent: boolean;
  temporaryMediaIdempotencyIndexPresent: boolean;
  temporaryMediaExpiryIndexPresent: boolean;
  imageAttachmentIdempotencyIndexPresent: boolean;
  imageAttachmentConversationIndexPresent: boolean;
  savedResponseUniquenessIndexPresent: boolean;
  savedResponsePaginationIndexPresent: boolean;
}> {
  const [
    conversationIndexes,
    responseIndexes,
    mediaIndexes,
    imageAttachmentIndexes,
    savedResponseIndexes,
  ] = await Promise.all([
    listIndexNames(conversations),
    listIndexNames(responses),
    listIndexNames(mediaRequests),
    listIndexNames(imageAttachments),
    listIndexNames(savedResponses),
  ]);
  return {
    canonicalIndexPresent: conversationIndexes.includes(CANONICAL_CONVERSATION_INDEX_NAME),
    activeResponseIndexPresent: responseIndexes.includes(ACTIVE_RESPONSE_INDEX_NAME),
    temporaryMediaIdempotencyIndexPresent: mediaIndexes.includes(
      TEMPORARY_MEDIA_IDEMPOTENCY_INDEX_NAME,
    ),
    temporaryMediaExpiryIndexPresent: mediaIndexes.includes(TEMPORARY_MEDIA_EXPIRY_INDEX_NAME),
    imageAttachmentIdempotencyIndexPresent: imageAttachmentIndexes.includes(
      IMAGE_ATTACHMENT_IDEMPOTENCY_INDEX_NAME,
    ),
    imageAttachmentConversationIndexPresent: imageAttachmentIndexes.includes(
      IMAGE_ATTACHMENT_CONVERSATION_INDEX_NAME,
    ),
    savedResponseUniquenessIndexPresent: savedResponseIndexes.includes(
      SAVED_RESPONSE_UNIQUENESS_INDEX_NAME,
    ),
    savedResponsePaginationIndexPresent: savedResponseIndexes.includes(
      SAVED_RESPONSE_PAGINATION_INDEX_NAME,
    ),
  };
}

async function listIndexNames<T>(model: Model<T>): Promise<string[]> {
  try {
    return (await model.collection.indexes()).flatMap(({ name }) =>
      name === undefined ? [] : [name],
    );
  } catch (error: unknown) {
    if (isNamespaceNotFound(error)) return [];
    throw error;
  }
}

function isNamespaceNotFound(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 26;
}
