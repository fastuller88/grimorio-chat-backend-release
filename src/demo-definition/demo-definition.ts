import {
  DefinitionError,
  type AssistantDefinition,
} from '../definition-contract/assistant-definition';
import type { RequestBinding } from '../definition-contract/request-boundary';

export interface DemoOptions {
  readonly model: string;
}

export interface DemoProfile {
  readonly id: 'neutral-demo';
  readonly model: string;
}

export interface DemoInput {
  readonly messages: readonly {
    readonly role: 'user' | 'assistant';
    readonly text: string;
  }[];
}

export interface DemoRequest {
  readonly model: string;
  readonly instructions: string;
  readonly input: readonly {
    readonly role: 'user' | 'assistant';
    readonly content: string;
  }[];
  readonly store: false;
}

export interface DemoBindings {
  readonly generation: RequestBinding<DemoInput, DemoRequest, undefined>;
}

/** Synthetic example only. No private identity, memory rules, selectors, or auxiliary calls. */
export const demoDefinition: AssistantDefinition<DemoOptions, DemoProfile, DemoBindings> = {
  manifest: {
    contractVersion: 1,
    packageId: 'neutral-chat-demo',
    packageVersion: '1.0.0',
    kind: 'demo',
  },
  resolve(selection) {
    if (selection.profileId !== 'neutral-demo') {
      throw new DefinitionError('definition_profile_unknown');
    }
    const model = selection.options.model;
    if (model.trim().length === 0) throw new Error('demo_model_required');
    return {
      profile: { id: 'neutral-demo', model },
      bindings: {
        generation: {
          prepare(input) {
            return {
              request: {
                model,
                instructions: 'You are a neutral demonstration assistant.',
                input: input.messages.map((message) => ({
                  role: message.role,
                  content: message.text,
                })),
                store: false,
              },
              options: undefined,
            };
          },
        },
      },
    };
  },
};
