import {
  ASSISTANT_DEFINITION_PACKAGE,
  type AssistantDefinitionPackage,
} from '../../shared/application/assistant-definition-package';
import { bundledAssistantDefinition } from '../../shared/infrastructure/bundled-assistant-definition';
import { ConfigService } from '@nestjs/config';
import { resolvePrivateDefinitionAssets } from '../../shared/infrastructure/private-definition-assets';
import { randomUUID } from 'node:crypto';

import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { LexicalGrimorioRetrieval } from './application/lexical-grimorio-retrieval';
import { GrimorioService } from './application/grimorio.service';
import {
  GRIMORIO_REPOSITORY,
  type GrimorioRepository,
} from './application/ports/grimorio-repository';
import { GRIMORIO_RETRIEVAL_PORT } from './application/ports/grimorio-retrieval.port';
import {
  APPROVED_GRIMORIO_CONTEXT_PORT,
  type ApprovedGrimorioContextPort,
} from './application/ports/approved-grimorio-context.port';
import { RepositoryApprovedGrimorioContext } from './application/repository-approved-grimorio-context';
import {
  CANONICAL_SABIO_LIBRARY,
  type CanonicalSabioLibraryPort,
} from './application/ports/canonical-sabio-library.port';
import {
  GrimorioReleaseRecord,
  GrimorioReleaseSchema,
  GrimorioStateRecord,
  GrimorioStateSchema,
  KnowledgeDocumentRecord,
  KnowledgeDocumentSchema,
  KnowledgeDocumentVersionRecord,
  KnowledgeDocumentVersionSchema,
} from './infrastructure/persistence/grimorio.schemas';
import { MongooseGrimorioRepository } from './infrastructure/persistence/mongoose-grimorio.repository';
import { RepositoryCanonicalSabioLibrary } from './infrastructure/repository-canonical-sabio-library';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: KnowledgeDocumentRecord.name, schema: KnowledgeDocumentSchema },
      { name: KnowledgeDocumentVersionRecord.name, schema: KnowledgeDocumentVersionSchema },
      { name: GrimorioReleaseRecord.name, schema: GrimorioReleaseSchema },
      { name: GrimorioStateRecord.name, schema: GrimorioStateSchema },
    ]),
  ],
  providers: [
    { provide: ASSISTANT_DEFINITION_PACKAGE, useValue: bundledAssistantDefinition },
    { provide: GRIMORIO_REPOSITORY, useClass: MongooseGrimorioRepository },
    {
      provide: GrimorioService,
      inject: [GRIMORIO_REPOSITORY],
      useFactory: (repository: GrimorioRepository) =>
        new GrimorioService(
          repository,
          { generate: () => randomUUID() },
          { now: () => new Date() },
        ),
    },
    {
      provide: GRIMORIO_RETRIEVAL_PORT,
      inject: [GRIMORIO_REPOSITORY],
      useFactory: (repository: GrimorioRepository) => new LexicalGrimorioRetrieval(repository),
    },
    {
      provide: APPROVED_GRIMORIO_CONTEXT_PORT,
      inject: [GRIMORIO_REPOSITORY],
      useFactory: (repository: GrimorioRepository): ApprovedGrimorioContextPort =>
        new RepositoryApprovedGrimorioContext(repository),
    },
    {
      provide: CANONICAL_SABIO_LIBRARY,
      inject: [ASSISTANT_DEFINITION_PACKAGE, ConfigService],
      useFactory: (
        definition: AssistantDefinitionPackage,
        config: ConfigService,
      ): CanonicalSabioLibraryPort =>
        definition.bindLibrary(
          new RepositoryCanonicalSabioLibrary(
            resolvePrivateDefinitionAssets(
              config.get<string>('ASSISTANT_DEFINITION_ASSETS_PATH'),
              config.get<string>('ASSISTANT_DEFINITION_ASSETS_SHA256'),
            ),
          ),
        ),
    },
  ],
  exports: [GRIMORIO_RETRIEVAL_PORT, APPROVED_GRIMORIO_CONTEXT_PORT, CANONICAL_SABIO_LIBRARY],
})
export class GrimorioModule {}
