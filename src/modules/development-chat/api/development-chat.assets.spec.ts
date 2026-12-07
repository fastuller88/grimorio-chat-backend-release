import { Script } from 'node:vm';

import {
  canSubmitDevelopmentChatComposer,
  developmentChatPage,
  developmentChatScript,
  resolveDevelopmentChatComposerMessage,
} from './development-chat.assets';
import { DEVELOPMENT_CHAT_CONTENT_SECURITY_POLICY } from './development-chat-page.controller';

describe('development chat memory controls', () => {
  it('does not add a sensitivity-specific confirmation before activation', () => {
    expect(developmentChatScript).not.toContain('Esta memoria contiene información sensible');
    expect(developmentChatScript).not.toContain('activationConfirmationRequired');
    expect(developmentChatScript).toContain("activate.textContent = 'Activar'");
  });

  it('distinguishes the portrait used by a response from the chapter created afterwards', () => {
    expect(developmentChatScript).toContain('renderContinuity');
    expect(developmentChatScript).toContain('Retrato exacto usado por esta respuesta');
    expect(developmentChatScript).toContain(
      'Capítulo creado después de completarse. No fue usado por esta respuesta',
    );
    expect(developmentChatScript).toContain('No se creó el capítulo de esta respuesta.');
  });

  it('renders organic lineage without approve or reject controls', () => {
    expect(developmentChatScript).toContain('renderLineage');
    expect(developmentChatScript).toContain("'/lineage'");
    expect(developmentChatPage).toContain('Una señal aislada no constituye personalidad');
    expect(developmentChatScript).not.toContain('approveLineage');
    expect(developmentChatScript).not.toContain('rejectLineage');
  });
});

describe('development chat temporary media controls', () => {
  it('offers recording and image controls inside the message composer', () => {
    expect(developmentChatPage).toContain('id="record-audio"');
    expect(developmentChatPage).toContain('id="stop-audio"');
    expect(developmentChatPage).toContain('id="audio-preview"');
    expect(developmentChatPage).toContain('id="image-file"');
    expect(developmentChatPage).toContain('id="image-preview"');
    expect(developmentChatPage).toContain('Agregar audio o imagen al mensaje');
  });

  it('calls the public temporary endpoints and inserts only editable text', () => {
    expect(developmentChatScript).toContain("requestMedia('/v1/audio-transcriptions'");
    expect(developmentChatScript).toContain("'/image-attachments'");
    expect(developmentChatScript).toContain('insertEditableText(result.body.text)');
    expect(developmentChatScript).not.toContain("formData.append('conversationId'");
    expect(developmentChatScript).toContain('void transcribeRecording();');
    expect(developmentChatScript).toContain('imageAttachmentId: imageAttachment.id');
  });

  it('enables submission for text or an image without inventing image-only text', () => {
    expect(canSubmitDevelopmentChatComposer('', false, null, false)).toBe(false);
    expect(canSubmitDevelopmentChatComposer('Texto', false, null, false)).toBe(true);
    expect(canSubmitDevelopmentChatComposer('', true, null, false)).toBe(true);
    expect(canSubmitDevelopmentChatComposer('', true, 'selection unavailable', false)).toBe(false);
    expect(canSubmitDevelopmentChatComposer('', true, null, true)).toBe(false);
    expect(resolveDevelopmentChatComposerMessage('', true)).toBe('');
    expect(developmentChatScript).not.toContain('Observa esta imagen');
    expect(developmentChatScript).toContain(
      '...(message.length === 0 ? {} : { content: message })',
    );
    expect(developmentChatScript).toContain('...(message.length === 0 ? {} : { message })');
    expect(developmentChatPage).not.toContain('maxlength="10000" required');
    expect(developmentChatScript).toContain("input.addEventListener('input', renderComposerState)");
    expect(developmentChatScript).toContain('renderComposerState();');
  });

  it('allows local image and audio previews without widening external media sources', () => {
    expect(DEVELOPMENT_CHAT_CONTENT_SECURITY_POLICY).toContain("img-src 'self' data: blob:");
    expect(DEVELOPMENT_CHAT_CONTENT_SECURITY_POLICY).toContain("media-src 'self' blob:");
    expect(DEVELOPMENT_CHAT_CONTENT_SECURITY_POLICY).not.toContain('https:');
  });

  it('keeps media submission connected to the assistant response stream', () => {
    const upload = developmentChatScript.indexOf('await uploadSelectedImage(conversation)');
    const message = developmentChatScript.indexOf("stage = 'user_message'", upload);
    const response = developmentChatScript.indexOf("stage = 'response_creation'", message);
    const stream = developmentChatScript.indexOf('await streamResponse(', response);

    expect(upload).toBeGreaterThan(-1);
    expect(message).toBeGreaterThan(upload);
    expect(response).toBeGreaterThan(message);
    expect(stream).toBeGreaterThan(response);
  });

  it('serves syntactically valid browser JavaScript', () => {
    expect(() => new Script(developmentChatScript)).not.toThrow();
  });
});

describe('development chat inference controls', () => {
  it('keeps the fixed synthetic development owner', () => {
    expect(developmentChatPage).toContain('<code>grimorio_demo_user</code>');
    expect(developmentChatScript).toContain("const ownerId = 'grimorio_demo_user';");
    expect(developmentChatPage).not.toContain('grimorio_voice_v14_clean_user');
  });

  it('selects one complete runtime and explains what it contains', () => {
    expect(developmentChatPage).toContain('id="runtime-select"');
    expect(developmentChatPage).toContain('id="runtime-summary"');
    expect(developmentChatPage).not.toContain('id="model-select"');
    expect(developmentChatPage).not.toContain('id="context-policy-select"');
    expect(developmentChatScript).toContain('inferenceOptions.defaultRuntimeId');
    expect(developmentChatScript).toContain('inferenceOptions.runtimes');
    expect(developmentChatScript).toContain('runtime.capabilities');
    expect(developmentChatScript).toContain('grimorio-dev-chat-runtime:v1:');
  });

  it('blocks an unavailable runtime before the message is submitted', () => {
    expect(developmentChatScript).toContain('runtime && !runtime.available');
    expect(developmentChatScript).toContain('liveSelectionProblem(selectedInference())');
    expect(canSubmitDevelopmentChatComposer('Mensaje', false, 'selection unavailable', false)).toBe(
      false,
    );
    expect(
      developmentChatScript.indexOf('const selectionProblem = liveSelectionProblem(selection)'),
    ).toBeLessThan(developmentChatScript.indexOf("stage = 'user_message'"));
  });

  it('does not duplicate the canonical Luna selector through a live preview', () => {
    expect(developmentChatScript).toContain("if (selection.runtimeId === 'canonical-library-v1')");
    expect(developmentChatScript).toContain(
      'La selección canónica se ejecutará una sola vez dentro de la respuesta.',
    );
    expect(developmentChatScript).toContain('renderRecoveredContext(diagnosticsResult.body)');
  });
});
