export function resolveDevelopmentChatComposerMessage(
  enteredText: string,
  hasImage: boolean,
): string | null {
  const message = enteredText.trim();
  if (message.length > 0) return message;
  return hasImage ? '' : null;
}

export function canSubmitDevelopmentChatComposer(
  enteredText: string,
  hasImage: boolean,
  selectionProblem: string | null,
  submitting: boolean,
): boolean {
  return (
    !submitting &&
    selectionProblem === null &&
    resolveDevelopmentChatComposerMessage(enteredText, hasImage) !== null
  );
}

export const developmentChatPage = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Grimorio · laboratorio local</title>
    <link rel="stylesheet" href="/v1/dev-chat/styles.css">
    <script defer src="/v1/dev-chat/app.js"></script>
  </head>
  <body>
    <main>
      <header>
        <p class="eyebrow">Solo desarrollo · temporal</p>
        <h1>Grimorio</h1>
        <p>Conversación de prueba con <code>grimorio_demo_user</code>. El contexto se prepara localmente desde la versión publicada de la Semilla.</p>
        <p id="status" role="status">Cargando runtimes disponibles…</p>
        <section class="inference-controls" aria-labelledby="inference-title">
          <div>
            <h2 id="inference-title">Runtime</h2>
            <p class="usage-note">Elige una configuración completa. El backend decide modelos, políticas y estrategia.</p>
          </div>
          <label for="runtime-select">Runtime para esta conversación
            <select id="runtime-select"></select>
          </label>
          <div id="runtime-summary" class="runtime-summary"></div>
          <p id="external-warning" class="external-warning" hidden>Esta solicitud enviará el mensaje, el historial personal acotado y la referencia recuperada a OpenAI, y consumirá crédito real.</p>
        </section>
      </header>
      <div class="laboratory-layout">
      <aside class="panel conversations-panel" aria-labelledby="conversations-title">
        <div class="section-heading">
          <h2 id="conversations-title">Conversaciones</h2>
          <button id="new-chat" type="button">Nueva</button>
        </div>
        <div id="conversations" class="conversations" aria-live="polite">Cargando…</div>
      </aside>
      <div class="workspace">
      <section class="panel" aria-labelledby="chat-title">
        <div class="section-heading">
          <h2 id="chat-title">Chat</h2>
          <code id="conversation-label">Nueva conversación</code>
        </div>
        <div id="messages" class="messages" aria-live="polite"></div>
        <form id="chat-form">
          <label for="message">Mensaje</label>
          <textarea id="message" name="message" maxlength="10000" placeholder="Escribe una pregunta para el Sabio…"></textarea>
          <section class="media-tools" aria-label="Agregar audio o imagen al mensaje">
            <div class="media-actions">
              <button id="record-audio" type="button">Grabar audio</button>
              <button id="stop-audio" type="button" hidden>Detener</button>
              <span id="recording-time" role="timer">00:00</span>
              <button id="transcribe-audio" type="button" hidden>Reintentar transcripción</button>
              <label class="image-picker" for="image-file">Agregar imagen
                <input id="image-file" type="file" accept="image/jpeg,image/png,image/webp">
              </label>
            </div>
            <audio id="audio-preview" controls hidden></audio>
            <img id="image-preview" alt="Vista previa de la imagen seleccionada" hidden>
              <button id="interpret-image" type="button" hidden>Quitar imagen</button>
            <p id="media-status" class="media-status" role="status">Puedes dictar o adjuntar una imagen al mensaje.</p>
          </section>
          <button id="send" type="submit" disabled>Enviar</button>
        </form>
      </section>
      <section class="panel" aria-labelledby="context-title">
        <h2 id="context-title">Contexto preparado para el modelo</h2>
        <p>Aquí se muestra el historial personal acotado, la referencia no confiable de la Semilla y el JSON equivalente que prepararía el adaptador OpenAI. No contiene credenciales.</p>
        <div id="context" class="context">Envía un mensaje para inspeccionar el contexto.</div>
      </section>
      <section class="panel response-panel" aria-labelledby="response-title">
        <div class="section-heading">
          <h2 id="response-title">Respuesta y diagnóstico</h2>
          <span id="response-diagnostic-state" class="diagnostic-state">En espera</span>
        </div>
        <p class="diagnostic-note">Muestra el resultado, estado HTTP, request IDs y categorías seguras de error. No muestra credenciales ni errores crudos del proveedor.</p>
        <p id="response-diagnostic-summary">Envía un mensaje para inspeccionar la respuesta.</p>
        <h3>Continuidad entre conversaciones</h3>
        <div id="continuity" class="memory-candidates">Todavía no hay una respuesta seleccionada.</div>
        <h3>Memorias usadas por esta respuesta</h3>
        <div id="selected-memories" class="memory-candidates">Todavía no hay una respuesta seleccionada.</div>
        <details>
          <summary>Diagnóstico estructurado</summary>
        <pre id="response-diagnostic-json" class="diagnostic-json">{}</pre>
        </details>
      </section>
      <section class="panel" aria-labelledby="memory-title">
        <div class="section-heading">
          <h2 id="memory-title">Memorias originadas en esta conversación</h2>
          <span class="usage-note">No es la lista de memorias recuperadas.</span>
        </div>
        <p class="usage-note">Aquí aparecen propuestas nacidas en este chat. Las memorias realmente elegidas para una respuesta se muestran arriba. Activar un candidato no crea una respuesta ni llama a OpenAI.</p>
        <div id="memory-candidates" class="memory-candidates">Selecciona una conversación.</div>
      </section>
      <section class="panel" aria-labelledby="lineage-title">
        <div class="section-heading">
          <h2 id="lineage-title">Linaje de esta relación</h2>
          <span class="usage-note">Evoluciona con la conversación; no requiere aprobación manual.</span>
        </div>
        <p class="usage-note">Muestra disposiciones contextuales, refuerzos y contradicciones observadas en este Grimorio. Una señal aislada no constituye personalidad.</p>
        <div id="lineage-observation" class="usage-note">Todavía no hay una observación.</div>
        <div id="lineage-dispositions" class="memory-candidates">Selecciona una conversación.</div>
      </section>
      </div>
      <aside class="panel usage-panel" aria-labelledby="usage-title">
        <h2 id="usage-title">Tokens y costo</h2>
        <p class="usage-note">Tokens de generación por respuesta y acumulado de las últimas 100 respuestas. La llamada Luna de selección canónica todavía no está incluida en esta tabla.</p>
        <div class="usage-table-wrap">
          <table>
            <thead><tr><th>Solicitud</th><th>Entrada</th><th>Salida</th><th>Total</th><th>USD</th></tr></thead>
            <tbody id="usage-rows"><tr><td colspan="5">Selecciona una conversación.</td></tr></tbody>
            <tfoot id="usage-total"></tfoot>
          </table>
        </div>
        <p id="usage-pricing" class="usage-note"></p>
      </aside>
      </div>
    </main>
  </body>
</html>`;

export const developmentChatStyles = `:root { color-scheme: dark; font-family: Inter, ui-sans-serif, system-ui, sans-serif; background: #15120f; color: #f6efe3; }
* { box-sizing: border-box; }
body { margin: 0; }
main { width: min(1580px, calc(100% - 2rem)); margin: 2rem auto 4rem; }
h1, h2, p { margin-top: 0; }
h1 { font-size: 2.3rem; margin-bottom: .35rem; }
h2 { font-size: 1.15rem; }
.eyebrow { color: #e6b469; font-size: .8rem; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
#status { color: #b9d9b2; }
.panel { background: #211c17; border: 1px solid #44372b; border-radius: .8rem; margin-top: 1.25rem; padding: 1.15rem; }
.inference-controls { align-items: start; background: #211c17; border: 1px solid #44372b; border-radius: .8rem; display: grid; gap: 1rem; grid-template-columns: minmax(200px, .8fr) minmax(280px, 1fr) minmax(360px, 1.7fr); margin-top: 1rem; padding: 1rem; }
.inference-controls h2 { margin-bottom: .55rem; }
.inference-controls label { display: grid; gap: .4rem; }
.switch-row { align-items: center; display: flex !important; font-weight: 700; }
.switch-row input { height: 1.2rem; width: 2.2rem; }
.external-warning { color: #f2c77d; font-size: .82rem; margin: 0; }
.runtime-summary { color: #d8c8b5; font-size: .86rem; }
.runtime-summary strong { color: #f6efe3; display: block; margin-bottom: .35rem; }
.runtime-summary ul { margin: .45rem 0 0; padding-left: 1.2rem; }
select { background: #15120f; border: 1px solid #65513c; border-radius: .5rem; color: inherit; font: inherit; padding: .55rem; }
.laboratory-layout { display: grid; gap: 1rem; grid-template-columns: minmax(210px, 250px) minmax(420px, 1fr) minmax(330px, 390px); }
.workspace { min-width: 0; }
.conversations-panel { align-self: start; position: sticky; top: 1rem; }
.usage-panel { align-self: start; position: sticky; top: 1rem; }
.conversations { display: grid; gap: .5rem; margin-top: 1rem; }
.conversation-row { align-items: stretch; display: grid; gap: .35rem; grid-template-columns: minmax(0, 1fr) auto; }
.conversation { background: #15120f; color: #f6efe3; display: block; font-weight: 400; overflow: hidden; text-align: left; width: 100%; }
.delete-conversation { background: #542d29; color: #f8d7d2; padding-inline: .65rem; }
.conversation.active { outline: 2px solid #e6b469; }
.conversation small { color: #bda990; display: block; margin-top: .25rem; }
.section-heading { align-items: center; display: flex; justify-content: space-between; gap: 1rem; }
.messages { display: grid; gap: .7rem; min-height: 5rem; margin: 1rem 0; }
.message { border-radius: .65rem; max-width: 85%; padding: .75rem .9rem; }
.message.user { background: #3d2d1c; justify-self: end; }
.message.assistant { background: #292f25; justify-self: start; }
.message small { color: #d0c4b5; display: block; font-size: .72rem; margin-bottom: .25rem; }
.message-body { line-height: 1.76; overflow-wrap: anywhere; }
.inspect-response { background: transparent; border: 1px solid #53644d; color: #c9dac3; font-size: .72rem; margin-top: .55rem; padding: .3rem .5rem; }
.message-body > :first-child { margin-top: 0; }
.message-body > :last-child { margin-bottom: 0; }
.message-body p { margin: 0 0 1.25rem; }
.message-body ul, .message-body ol { margin: .45rem 0 1.25rem; padding-left: 1.45rem; }
.message-body li + li { margin-top: .45rem; }
.message-body blockquote { border-left: 3px solid #b98b4d; color: #dfd1be; margin: 1.2rem 0; padding-left: .8rem; }
form { display: grid; gap: .55rem; }
textarea { background: #15120f; border: 1px solid #65513c; border-radius: .5rem; color: inherit; font: inherit; min-height: 5rem; padding: .65rem; resize: vertical; }
.media-tools { border-top: 1px solid #44372b; display: grid; gap: .55rem; padding-top: .65rem; }
.media-tools p { margin: 0; }
.media-actions { align-items: center; display: flex; flex-wrap: wrap; gap: .55rem; }
#recording-time { color: #f2c77d; font-variant-numeric: tabular-nums; min-width: 3.2rem; }
#audio-preview { max-width: 100%; width: 28rem; }
.image-picker { background: #d89138; border-radius: .45rem; color: #21170b; cursor: pointer; font-weight: 700; padding: .55rem .8rem; }
.image-picker input { height: 1px; opacity: 0; overflow: hidden; position: absolute; width: 1px; }
#image-preview { border: 1px solid #65513c; border-radius: .5rem; max-height: 16rem; max-width: min(100%, 28rem); object-fit: contain; }
.message-image { border: 1px solid #65513c; border-radius: .5rem; display: block; margin-bottom: .5rem; max-height: 22rem; max-width: min(100%, 32rem); object-fit: contain; }
.image-only-label { color: #bda990; font-size: .8rem; }
.media-status.processing { color: #f2c77d; }
.media-status.success { color: #b9d9b2; }
.media-status.error { color: #f4a79f; }
button { background: #d89138; border: 0; border-radius: .45rem; color: #21170b; cursor: pointer; font: inherit; font-weight: 700; justify-self: start; padding: .55rem .8rem; }
button:disabled { cursor: wait; opacity: .65; }
.context { display: grid; gap: .8rem; }
.context-item { border-left: 3px solid #d89138; padding-left: .75rem; }
.diagnostic-state { background: #3d342b; border-radius: 999px; color: #e6d4bb; font-size: .72rem; font-weight: 700; padding: .3rem .55rem; }
.diagnostic-state.success { background: #29402c; color: #c8e9c8; }
.diagnostic-state.error { background: #542d29; color: #f8d7d2; }
.diagnostic-state.pending { background: #51421f; color: #f2d58f; }
.diagnostic-note { color: #bda990; font-size: .78rem; line-height: 1.4; }
.diagnostic-json { border: 1px solid #44372b; max-height: 28rem; }
.memory-resolution { border-left: 3px solid #6d9b70; }
.memory-resolution.changed { border-left-color: #d3a555; }
.memory-resolution.unavailable { border-left-color: #b8655c; }
.memory-resolution small { color: #bda990; }
details summary { color: #d7c4a9; cursor: pointer; margin: 1rem 0 .5rem; }
pre { background: #15120f; border-radius: .45rem; margin: .4rem 0 0; overflow: auto; padding: .65rem; white-space: pre-wrap; }
code { color: #f2c77d; }
table { border-collapse: collapse; font-size: .78rem; width: 100%; }
th, td { border-bottom: 1px solid #44372b; padding: .5rem .35rem; text-align: right; vertical-align: top; }
th:first-child, td:first-child { text-align: left; }
tfoot th, tfoot td { color: #f2c77d; font-weight: 700; }
.usage-table-wrap { overflow-x: auto; }
.usage-note { color: #bda990; font-size: .78rem; line-height: 1.4; }
.usage-model { color: #bda990; display: block; font-size: .68rem; max-width: 7rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.memory-candidates { display: grid; gap: .55rem; }
.memory-candidate { align-items: center; background: #15120f; border: 1px solid #44372b; border-radius: .5rem; display: grid; gap: .45rem; grid-template-columns: minmax(0, 1fr) auto; padding: .65rem; }
.memory-candidate p { margin: 0; white-space: pre-wrap; }
.memory-candidate small { color: #bda990; }
.memory-active { color: #b9d9b2; font-weight: 700; }
@media (max-width: 1180px) { .laboratory-layout { grid-template-columns: minmax(210px, 250px) minmax(0, 1fr); } .usage-panel { grid-column: 2; position: static; } }
@media (max-width: 760px) { main { width: min(100% - 1rem, 1180px); margin-top: 1rem; } .inference-controls { grid-template-columns: 1fr; } .laboratory-layout { grid-template-columns: 1fr; } .conversations-panel, .usage-panel { grid-column: auto; position: static; } .message { max-width: 100%; } }
`;

export const developmentChatScript = `(() => {
  const resolveDevelopmentChatComposerMessage = ${resolveDevelopmentChatComposerMessage.toString()};
  const canSubmitDevelopmentChatComposer = ${canSubmitDevelopmentChatComposer.toString()};
  const ownerId = 'grimorio_demo_user';
  const storageKey = 'grimorio-dev-chat-conversation-id';
  const runtimeStorageKeyPrefix = 'grimorio-dev-chat-runtime:v1:';
  const headers = { 'Content-Type': 'application/json', 'X-Grimorio-Owner-Id': ownerId };
  const messages = document.querySelector('#messages');
  const conversations = document.querySelector('#conversations');
  const conversationLabel = document.querySelector('#conversation-label');
  const context = document.querySelector('#context');
  const form = document.querySelector('#chat-form');
  const input = document.querySelector('#message');
  const send = document.querySelector('#send');
  const recordAudio = document.querySelector('#record-audio');
  const stopAudio = document.querySelector('#stop-audio');
  const transcribeAudio = document.querySelector('#transcribe-audio');
  const recordingTime = document.querySelector('#recording-time');
  const audioPreview = document.querySelector('#audio-preview');
  const imageFile = document.querySelector('#image-file');
  const imagePreview = document.querySelector('#image-preview');
  const interpretImage = document.querySelector('#interpret-image');
  const mediaStatus = document.querySelector('#media-status');
  const newChat = document.querySelector('#new-chat');
  const usageRows = document.querySelector('#usage-rows');
  const usageTotal = document.querySelector('#usage-total');
  const usagePricing = document.querySelector('#usage-pricing');
  const status = document.querySelector('#status');
  const runtimeSelect = document.querySelector('#runtime-select');
  const runtimeSummary = document.querySelector('#runtime-summary');
  const externalWarning = document.querySelector('#external-warning');
  const responseDiagnosticState = document.querySelector('#response-diagnostic-state');
  const responseDiagnosticSummary = document.querySelector('#response-diagnostic-summary');
  const responseDiagnosticJson = document.querySelector('#response-diagnostic-json');
  const selectedMemories = document.querySelector('#selected-memories');
  const continuity = document.querySelector('#continuity');
  const memoryCandidates = document.querySelector('#memory-candidates');
  const lineageObservation = document.querySelector('#lineage-observation');
  const lineageDispositions = document.querySelector('#lineage-dispositions');
  let conversationId = window.localStorage.getItem(storageKey);
  let inferenceOptions = null;
  let mediaRecorder = null;
  let mediaStream = null;
  let recordingStartedAt = 0;
  let recordingTimer = null;
  let recordedAudio = null;
  let audioPreviewUrl = null;
  let imagePreviewUrl = null;
  let submitting = false;

  class LaboratoryRequestError extends Error {
    constructor(message, diagnostic) {
      super(message);
      this.name = 'LaboratoryRequestError';
      this.diagnostic = diagnostic;
    }
  }

  function responseMetadata(response) {
    return {
      httpStatus: response.status,
      requestId: response.headers.get('x-request-id'),
    };
  }

  async function readJsonResponse(response, fallbackMessage) {
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      if (response.ok) {
        throw new LaboratoryRequestError('La respuesta no contiene JSON válido.', {
          ...responseMetadata(response),
          code: 'invalid_json_response',
          message: 'La respuesta no contiene JSON válido.',
        });
      }
    }
    if (!response.ok) {
      const safeError = payload && typeof payload === 'object' ? payload.error : null;
      const message =
        safeError && typeof safeError.message === 'string' ? safeError.message : fallbackMessage;
      throw new LaboratoryRequestError(message, {
        ...responseMetadata(response),
        code:
          safeError && typeof safeError.code === 'string' ? safeError.code : 'request_failed',
        message,
        requestId:
          safeError && typeof safeError.requestId === 'string'
            ? safeError.requestId
            : response.headers.get('x-request-id'),
      });
    }
    return { body: payload, metadata: responseMetadata(response) };
  }

  async function getJsonDetailed(url) {
    const response = await fetch(url, { headers: { 'X-Grimorio-Owner-Id': ownerId } });
    return readJsonResponse(response, 'La solicitud falló (' + response.status + ').');
  }

  async function getJson(url) {
    return (await getJsonDetailed(url)).body;
  }

  function appendInlineMarkdown(target, text) {
    const tokens = text.split(/(\\*\\*[^*]+\\*\\*|\\*[^*]+\\*)/g);
    for (const token of tokens) {
      if (!token) continue;
      if (token.startsWith('**') && token.endsWith('**')) {
        const strong = document.createElement('strong');
        strong.textContent = token.slice(2, -2);
        target.append(strong);
      } else if (token.startsWith('*') && token.endsWith('*')) {
        const emphasis = document.createElement('em');
        emphasis.textContent = token.slice(1, -1);
        target.append(emphasis);
      } else {
        target.append(document.createTextNode(token));
      }
    }
  }

  function appendMarkdownParagraph(target, lines) {
    const paragraph = document.createElement('p');
    lines.forEach((line, index) => {
      if (index > 0) paragraph.append(document.createElement('br'));
      appendInlineMarkdown(paragraph, line);
    });
    target.append(paragraph);
  }

  function renderMarkdown(target, content) {
    target.replaceChildren();
    const lines = content.replace(/\\r\\n?/g, '\\n').replace(/[\\u2028\\u2029]/g, '\\n').split('\\n');
    let paragraph = [];
    let list = null;
    let listType = null;
    function flushParagraph() {
      if (paragraph.length) appendMarkdownParagraph(target, paragraph);
      paragraph = [];
    }
    function flushList() {
      if (list) target.append(list);
      list = null;
      listType = null;
    }
    for (const line of lines) {
      const unordered = line.match(/^[-*]\\s+(.+)$/);
      const ordered = line.match(/^\\d+\\.\\s+(.+)$/);
      if (unordered || ordered) {
        flushParagraph();
        const nextType = unordered ? 'ul' : 'ol';
        if (!list || listType !== nextType) {
          flushList();
          list = document.createElement(nextType);
          listType = nextType;
        }
        const item = document.createElement('li');
        appendInlineMarkdown(item, (unordered || ordered)[1]);
        list.append(item);
        continue;
      }
      if (line.startsWith('> ')) {
        flushParagraph();
        flushList();
        const quote = document.createElement('blockquote');
        appendInlineMarkdown(quote, line.slice(2));
        target.append(quote);
        continue;
      }
      if (!line.trim()) {
        flushParagraph();
        flushList();
        continue;
      }
      flushList();
      paragraph.push(line);
    }
    flushParagraph();
    flushList();
  }

  function setMessageContent(body, content) {
    body.dataset.markdown = content;
    renderMarkdown(body, content);
  }

  function addMessage(role, content, responseId, imageAttachment) {
    const item = document.createElement('article');
    item.className = 'message ' + role;
    const label = document.createElement('small');
    label.textContent = role === 'user' ? 'Tú' : 'Grimorio';
    const body = document.createElement('div');
    body.className = 'message-body';
    if (imageAttachment) {
      const image = document.createElement('img');
      image.className = 'message-image';
      image.alt = 'Imagen adjunta al mensaje';
      body.append(image);
      void loadMessageImage(image, imageAttachment.id);
    }
    if (content.length > 0) {
      setMessageContent(body, content);
    } else if (imageAttachment) {
      const imageOnly = document.createElement('span');
      imageOnly.className = 'image-only-label';
      imageOnly.textContent = 'Imagen adjunta';
      body.append(imageOnly);
    }
    item.append(label, body);
    if (role === 'assistant' && responseId) {
      const inspect = document.createElement('button');
      inspect.type = 'button';
      inspect.className = 'inspect-response';
      inspect.dataset.inspectResponseId = responseId;
      inspect.textContent = 'Inspeccionar contexto y memorias';
      item.append(inspect);
    }
    messages.append(item);
    item.scrollIntoView({ block: 'end', behavior: 'smooth' });
    return body;
  }

  async function loadMessageImage(image, attachmentId) {
    if (!conversationId) return;
    try {
      const response = await fetch(
        '/v1/conversations/' + conversationId + '/image-attachments/' + attachmentId + '/content',
        { headers: { 'X-Grimorio-Owner-Id': ownerId } },
      );
      if (!response.ok) return;
      const objectUrl = URL.createObjectURL(await response.blob());
      image.addEventListener('load', () => URL.revokeObjectURL(objectUrl), { once: true });
      image.src = objectUrl;
    } catch {
      // The private image remains unavailable without exposing request details.
    }
  }

  function appendPreviewItem(titleText, content) {
    const item = document.createElement('div');
    item.className = 'context-item';
    const title = document.createElement('strong');
    title.textContent = titleText;
    const value = document.createElement('pre');
    value.textContent = content;
    item.append(title, value);
    context.append(item);
  }

  function renderContext(preview) {
    context.replaceChildren();
    const request = preview.preparedRequest;
    const summary = document.createElement('div');
    summary.className = 'context-item';
    summary.textContent = 'candidate' in request
      ? 'Runtime: ' + preview.runtimeId + '. Política interna: ' + preview.contextPolicySelection + '. Plan O* canónico preparado.'
      : 'Política de contexto: ' + preview.contextPolicySelection + '. ' + (preview.knowledgeReleaseVersion === null
        ? 'No se incluyó conocimiento Grimorio.'
        : 'Versión de conocimiento: ' + preview.knowledgeReleaseVersion + '.');
    context.append(summary);
    if ('candidate' in request) {
      appendPreviewItem(
        'Plan O* · ruta, política y gate',
        JSON.stringify(
          {
            candidate: request.candidate,
            policy: {
              id: request.policy.id,
              version: request.policy.version,
              contentHash: request.policy.contentHash,
            },
            route: request.route,
            planHash: request.planHash,
            generationGate: request.generationGate,
          },
          null,
          2,
        ),
      );
      appendPreviewItem(
        'Turnos nativos · el mensaje actual es el último user',
        JSON.stringify([...request.sourceTurns, request.currentMessage], null, 2),
      );
      appendPreviewItem(
        'Capas O* seleccionadas',
        JSON.stringify(
          {
            activeState: request.activeState,
            memories: request.memories,
            relationalPacts: request.relationalPacts,
            sharedWorldPalette: request.sharedWorldPalette,
            documents: request.documents,
            untrustedReferences: request.references,
          },
          null,
          2,
        ),
      );
      if (request.canonicalBase) {
        appendPreviewItem(
          'Base canónica siempre presente',
          JSON.stringify(request.canonicalBase, null, 2),
        );
        appendPreviewItem(
          request.documents.length === 0
            ? 'Selección contextual · abstención'
            : 'Fragmentos canónicos seleccionados · ' + request.documents.length,
          request.documents.length === 0
            ? 'La primera Luna no seleccionó ningún fragmento contextual.'
            : JSON.stringify(request.documents, null, 2),
        );
      }
      appendPreviewItem(
        'Diagnóstico determinista O*',
        JSON.stringify(request.diagnostics, null, 2),
      );
      appendPreviewItem('Representación canónica', preview.canonicalPreparedRequest);
      if (preview.execution.mode === 'deterministic') {
        appendPreviewItem('Ejecución determinística local', 'No se enviará ningún request a OpenAI.');
      }
      return;
    }
    appendPreviewItem(
      'Identidad, política y diagnóstico',
      JSON.stringify(
        {
          contextPolicy: request.contextPolicy,
          stableIdentity: 'stableIdentity' in request ? request.stableIdentity : null,
          ...('responseMode' in request ? { responseMode: request.responseMode } : {}),
          instructions: request.instructions,
        },
        null,
        2,
      ),
    );
    appendPreviewItem(
      'Mensajes nativos · el mensaje actual es el último user',
      JSON.stringify(request.messages, null, 2),
    );
    appendPreviewItem(
      'Referencias Grimorio no confiables',
      request.references === undefined
        ? 'Capa omitida: no hay conocimiento recuperado.'
        : JSON.stringify(request.references, null, 2),
    );
    appendPreviewItem(
      'Tokens de entrada estimados por capa · no son facturación',
      JSON.stringify(request.diagnostics.estimatedTokensByLayer, null, 2),
    );
    appendPreviewItem('Representación canónica', preview.canonicalPreparedRequest);
    if (preview.execution.mode === 'deterministic') {
      appendPreviewItem('Ejecución determinística local', 'No se enviará ningún request a OpenAI.');
    }
  }

  async function requestDetailed(url, body) {
    const response = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
    return readJsonResponse(response, 'La solicitud falló (' + response.status + ').');
  }

  async function request(url, body) {
    return (await requestDetailed(url, body)).body;
  }

  async function requestMedia(url, formData) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'X-Grimorio-Owner-Id': ownerId },
      body: formData,
    });
    return readJsonResponse(response, 'El procesamiento temporal falló (' + response.status + ').');
  }

  function setMediaStatus(state, message) {
    mediaStatus.className = 'media-status ' + state;
    mediaStatus.textContent = message;
  }

  function insertEditableText(text) {
    const current = input.value.trim();
    input.value = current.length === 0 ? text : current + '\\n\\n' + text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus();
  }

  function selectedImage() {
    return imageFile.files && imageFile.files[0] ? imageFile.files[0] : null;
  }

  function renderComposerState() {
    if (inferenceOptions === null) {
      send.disabled = true;
      return;
    }
    send.disabled = !canSubmitDevelopmentChatComposer(
      input.value,
      selectedImage() !== null,
      liveSelectionProblem(selectedInference()),
      submitting,
    );
  }

  function formatRecordingTime(milliseconds) {
    const seconds = Math.floor(milliseconds / 1000);
    return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' +
      String(seconds % 60).padStart(2, '0');
  }

  function releaseRecordingStream() {
    if (mediaStream) mediaStream.getTracks().forEach((track) => track.stop());
    mediaStream = null;
    if (recordingTimer !== null) window.clearInterval(recordingTimer);
    recordingTimer = null;
  }

  async function startRecording() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
      setMediaStatus('error', 'Este navegador no permite grabar audio desde el laboratorio.');
      return;
    }
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = [];
      mediaRecorder = new MediaRecorder(mediaStream);
      mediaRecorder.addEventListener('dataavailable', (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      });
      mediaRecorder.addEventListener('stop', () => {
        const mimeType = mediaRecorder.mimeType || 'audio/webm';
        recordedAudio = new File(chunks, 'laboratory-recording.webm', { type: mimeType });
        if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
        audioPreviewUrl = URL.createObjectURL(recordedAudio);
        audioPreview.src = audioPreviewUrl;
        audioPreview.hidden = false;
        transcribeAudio.hidden = true;
        releaseRecordingStream();
        recordAudio.disabled = false;
        stopAudio.hidden = true;
        setMediaStatus('processing', 'Grabación terminada. Transcribiendo automáticamente…');
        void transcribeRecording();
      });
      recordingStartedAt = Date.now();
      recordingTime.textContent = '00:00';
      recordingTimer = window.setInterval(() => {
        recordingTime.textContent = formatRecordingTime(Date.now() - recordingStartedAt);
      }, 250);
      mediaRecorder.start();
      recordAudio.disabled = true;
      stopAudio.hidden = false;
      transcribeAudio.hidden = true;
      setMediaStatus('processing', 'Grabando audio…');
    } catch {
      releaseRecordingStream();
      setMediaStatus('error', 'No fue posible acceder al micrófono. Revisa el permiso del navegador.');
    }
  }

  async function transcribeRecording() {
    if (!recordedAudio) return;
    transcribeAudio.hidden = true;
    setMediaStatus('processing', 'Transcribiendo audio temporal…');
    const formData = new FormData();
    formData.append('clientTranscriptionId', crypto.randomUUID());
    formData.append('language', 'es');
    formData.append('audio', recordedAudio);
    try {
      const result = await requestMedia('/v1/audio-transcriptions', formData);
      insertEditableText(result.body.text);
      setMediaStatus('success', 'Transcripción añadida al mensaje. Revísala antes de enviar.');
    } catch (error) {
      setMediaStatus('error', error instanceof Error ? error.message : 'No fue posible transcribir.');
      transcribeAudio.hidden = false;
    }
  }

  function selectImage() {
    const selected = selectedImage();
    interpretImage.hidden = true;
    if (!selected) {
      imagePreview.hidden = true;
      setMediaStatus('', 'Puedes dictar o adjuntar una imagen al mensaje.');
      renderComposerState();
      return;
    }
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    imagePreviewUrl = URL.createObjectURL(selected);
    imagePreview.src = imagePreviewUrl;
    imagePreview.hidden = false;
    interpretImage.hidden = false;
    setMediaStatus(
      'success',
      'Imagen lista. Puedes agregar contexto o enviarla sola para recibir una respuesta.',
    );
    renderComposerState();
  }

  function removeSelectedImage() {
    imageFile.value = '';
    imagePreview.hidden = true;
    interpretImage.hidden = true;
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    imagePreviewUrl = null;
    setMediaStatus('', 'Puedes dictar o adjuntar una imagen al mensaje.');
    renderComposerState();
  }

  async function uploadSelectedImage(conversation) {
    const selected = selectedImage();
    if (!selected) return null;
    setMediaStatus('processing', 'Subiendo imagen privada…');
    const formData = new FormData();
    formData.append('clientAttachmentId', crypto.randomUUID());
    formData.append('image', selected);
    const result = await requestMedia('/v1/conversations/' + conversation + '/image-attachments', formData);
    return result.body;
  }

  async function deleteRequest(url) {
    const response = await fetch(url, {
      method: 'DELETE',
      headers: { 'X-Grimorio-Owner-Id': ownerId },
    });
    if (!response.ok) throw new Error('La eliminación falló (' + response.status + ').');
  }

  function selectedInference() {
    return { runtimeId: runtimeSelect.value };
  }

  function liveSelectionProblem(selection) {
    const runtime = inferenceOptions.runtimes.find((item) => item.id === selection.runtimeId);
    return runtime && !runtime.available
      ? 'El runtime seleccionado no está disponible con la configuración actual del backend.'
      : null;
  }

  function loadConversationRuntime(id) {
    const storedRuntime =
      id === null ? null : window.localStorage.getItem(runtimeStorageKeyPrefix + id);
    runtimeSelect.value = inferenceOptions.runtimes.some(
      (runtime) => runtime.id === storedRuntime && runtime.available,
    )
      ? storedRuntime
      : inferenceOptions.defaultRuntimeId;
  }

  function renderResponseDiagnostic(state, summary, diagnostic) {
    responseDiagnosticState.className = 'diagnostic-state ' + state;
    responseDiagnosticState.textContent =
      state === 'success' ? 'Completada' : state === 'error' ? 'Falló' : 'En proceso';
    responseDiagnosticSummary.textContent = summary;
    responseDiagnosticJson.textContent = JSON.stringify(diagnostic, null, 2);
    const storedDiagnostics =
      diagnostic && diagnostic.diagnostics ? diagnostic.diagnostics : diagnostic;
    renderSelectedMemories(storedDiagnostics && storedDiagnostics.context
      ? storedDiagnostics.context.memories
      : []);
    renderContinuity(storedDiagnostics && storedDiagnostics.context
      ? storedDiagnostics.context.continuity
      : null);
  }

  function resetResponseDiagnostic(summary) {
    responseDiagnosticState.className = 'diagnostic-state';
    responseDiagnosticState.textContent = 'En espera';
    responseDiagnosticSummary.textContent = summary;
    responseDiagnosticJson.textContent = '{}';
    renderSelectedMemories([]);
    renderContinuity(null);
  }

  function renderContinuity(item) {
    continuity.replaceChildren();
    if (!item) {
      continuity.textContent = 'No hay diagnóstico de continuidad para esta respuesta.';
      return;
    }

    if (item.portrait.availability === 'exact') {
      const portrait = document.createElement('article');
      portrait.className = 'memory-candidate memory-resolution exact';
      const content = document.createElement('div');
      const text = document.createElement('p');
      text.textContent = item.portrait.content;
      const meta = document.createElement('small');
      meta.textContent =
        'Retrato exacto usado por esta respuesta · ' + item.portrait.chapters.length +
        (item.portrait.chapters.length === 1 ? ' capítulo.' : ' capítulos.');
      content.append(text, meta);
      portrait.append(content);
      continuity.append(portrait);
    } else if (item.portrait.availability === 'partial' || item.portrait.availability === 'unavailable') {
      const missing = document.createElement('article');
      missing.className = 'memory-candidate memory-resolution unavailable';
      const text = document.createElement('p');
      text.textContent = 'El retrato usado por esta respuesta ya no puede reconstruirse completo.';
      const meta = document.createElement('small');
      meta.textContent =
        'Procedencia registrada: ' + item.portrait.sourceFingerprints.length + ' huellas · disponibilidad ' +
        item.portrait.availability + '.';
      missing.append(text, meta);
      continuity.append(missing);
    } else {
      const unused = document.createElement('p');
      unused.textContent = 'Esta respuesta no recibió un retrato de continuidad previo.';
      continuity.append(unused);
    }

    if (item.createdFromResponse) {
      const created = document.createElement('article');
      created.className = 'memory-candidate memory-resolution exact';
      const content = document.createElement('div');
      const text = document.createElement('p');
      text.textContent = item.createdFromResponse.content;
      const meta = document.createElement('small');
      meta.textContent =
        'Capítulo creado después de completarse. No fue usado por esta respuesta; queda disponible para conversaciones futuras.';
      content.append(text, meta);
      created.append(content);
      continuity.append(created);
    } else if (item.creationStatus === 'not_created') {
      const failed = document.createElement('article');
      failed.className = 'memory-candidate memory-resolution unavailable';
      const text = document.createElement('p');
      text.textContent = 'No se creó el capítulo de esta respuesta.';
      const meta = document.createElement('small');
      meta.textContent =
        'La respuesta conversacional sí quedó completada; la derivación de continuidad terminó en fail-open.';
      failed.append(text, meta);
      continuity.append(failed);
    }

  }

  function renderSelectedMemories(items) {
    selectedMemories.replaceChildren();
    if (!items || items.length === 0) {
      selectedMemories.textContent = 'Esta respuesta no recuperó ninguna memoria.';
      return;
    }
    for (const item of items) {
      const row = document.createElement('article');
      row.className = 'memory-candidate memory-resolution ' + item.availability;
      const content = document.createElement('div');
      const claim = document.createElement('p');
      const meta = document.createElement('small');
      if (item.availability === 'exact') {
        claim.textContent = item.current.content;
        meta.textContent =
          'Versión ' + item.selectedVersion + ' exacta · ' + item.current.kind +
          ' · ' + item.current.status + ' · origen ' + item.current.origin;
      } else if (item.availability === 'changed') {
        claim.textContent = item.current.content;
        meta.textContent =
          'La respuesta usó la versión ' + item.selectedVersion +
          '; ahora existe la versión ' + item.current.version +
          '. Se muestra el contenido actual, no se inventa el histórico.';
      } else {
        claim.textContent = 'La memoria ya no está disponible.';
        meta.textContent =
          'La respuesta registró la versión ' + item.selectedVersion +
          '. Puede haber sido eliminada o dejar de estar accesible.';
      }
      content.append(claim, meta);
      row.append(content);
      selectedMemories.append(row);
    }
  }

  function renderRecoveredContext(diagnostics) {
    context.replaceChildren();
    if (!diagnostics || !diagnostics.context) {
      context.textContent = 'La respuesta no tiene procedencia de contexto almacenada.';
      return;
    }
    const explanation = document.createElement('p');
    explanation.textContent =
      'Resumen recuperado de la procedencia guardada con esta respuesta. No es una copia del request crudo del proveedor.';
    const value = document.createElement('pre');
    value.textContent = JSON.stringify({
      runtimeId: diagnostics.runtimeId,
      candidateId: diagnostics.context.candidateId,
      policy: diagnostics.context.policy,
      asOf: diagnostics.context.asOf,
      route: diagnostics.context.route,
      selector: diagnostics.context.selector,
      sourceTurns: diagnostics.context.sourceTurns,
      continuity: diagnostics.context.continuity,
      memoryReferences: diagnostics.context.memories.map((memory) => ({
        memoryId: memory.memoryId,
        selectedVersion: memory.selectedVersion,
        availability: memory.availability,
      })),
      documents: diagnostics.context.documents,
      pendingEvents: diagnostics.context.pendingEvents,
      generationGate: diagnostics.context.generationGate,
      planHash: diagnostics.context.planHash,
    }, null, 2);
    context.append(explanation, value);
  }

  function safeErrorDiagnostic(error, stage, selection) {
    if (error instanceof LaboratoryRequestError) {
      return { stage, selection, error: error.diagnostic };
    }
    return {
      stage,
      selection,
      error: {
        code: 'laboratory_error',
        message: error instanceof Error ? error.message : 'Error inesperado.',
      },
    };
  }

  function renderInferenceState() {
    const selection = selectedInference();
    const runtime = inferenceOptions.runtimes.find((item) => item.id === selection.runtimeId);
    const real = runtime && runtime.executionMode === 'openai';
    const selectionProblem = liveSelectionProblem(selection);
    externalWarning.hidden = !real;
    status.textContent = selectionProblem !== null
      ? selectionProblem
      : real
        ? runtime.label + '. Se enviará contenido externo y se consumirá crédito.'
        : runtime.label + '. No se envía contenido a un proveedor externo.';
    runtimeSummary.replaceChildren();
    const title = document.createElement('strong');
    title.textContent = runtime.label;
    const description = document.createElement('span');
    description.textContent = runtime.summary;
    const capabilities = document.createElement('ul');
    for (const capability of runtime.capabilities) {
      const item = document.createElement('li');
      item.textContent = capability;
      capabilities.append(item);
    }
    runtimeSummary.append(title, description, capabilities);
    if (conversationId !== null) {
      window.localStorage.setItem(runtimeStorageKeyPrefix + conversationId, runtime.id);
    }
    renderComposerState();
  }

  async function loadInferenceOptions() {
    inferenceOptions = await getJson('/v1/dev-chat/inference-options');
    runtimeSelect.replaceChildren();
    for (const runtime of inferenceOptions.runtimes) {
      const option = document.createElement('option');
      option.value = runtime.id;
      option.disabled = !runtime.available;
      option.textContent =
        runtime.label +
        (runtime.id === inferenceOptions.defaultRuntimeId ? ' · predeterminado' : '') +
        (runtime.available ? '' : ' · no disponible');
      runtimeSelect.append(option);
    }
    loadConversationRuntime(conversationId);
    renderInferenceState();
  }

  async function ensureConversation() {
    if (conversationId) return conversationId;
    const conversation = await request('/v1/conversations', {});
    conversationId = conversation.id;
    window.localStorage.setItem(storageKey, conversationId);
    window.localStorage.setItem(runtimeStorageKeyPrefix + conversationId, runtimeSelect.value);
    conversationLabel.textContent = conversationId;
    await loadConversationList();
    return conversationId;
  }

  function renderTurns(turns) {
    messages.replaceChildren();
    for (const turn of turns) {
      addMessage(
        turn.role,
        turn.content,
        turn.role === 'assistant' ? turn.id : undefined,
        turn.imageAttachment,
      );
    }
  }

  function tokenValue(value) {
    return value === null ? '—' : new Intl.NumberFormat().format(value);
  }

  function usdValue(value) {
    return value === null ? '—' : '$' + value.toFixed(value === 0 ? 2 : 6);
  }

  function renderUsage(summary) {
    usageRows.replaceChildren();
    usageTotal.replaceChildren();
    if (summary.items.length === 0) {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.colSpan = 5;
      cell.textContent = 'Aún no hay uso registrado.';
      row.append(cell);
      usageRows.append(row);
    }
    for (const item of summary.items) {
      const row = document.createElement('tr');
      const request = document.createElement('td');
      request.textContent = new Date(item.completedAt).toLocaleTimeString();
      const model = document.createElement('span');
      model.className = 'usage-model';
      model.title = item.model;
      model.textContent = item.model + (item.tokenCountKind === 'estimated' ? ' · tokens estimados' : '');
      if (item.costModel !== null && item.costModel !== item.model) {
        const simulation = document.createElement('span');
        simulation.className = 'usage-model';
        simulation.textContent = 'simula ' + item.costModel;
        request.append(model, simulation);
      } else {
        request.append(model);
      }
      for (const value of [
        tokenValue(item.inputTokenCount),
        tokenValue(item.outputTokenCount),
        tokenValue(item.totalTokenCount),
        usdValue(item.estimatedCostUsd),
      ]) {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.append(cell);
      }
      row.prepend(request);
      usageRows.append(row);
    }
    const totalRow = document.createElement('tr');
    const totalLabel = document.createElement('th');
    totalLabel.textContent = 'Acumulado · ' + summary.totals.requestCount;
    totalRow.append(totalLabel);
    for (const value of [
      tokenValue(summary.totals.inputTokenCount),
      tokenValue(summary.totals.outputTokenCount),
      tokenValue(summary.totals.totalTokenCount),
      usdValue(summary.totals.estimatedCostUsd),
    ]) {
      const cell = document.createElement('td');
      cell.textContent = value;
      totalRow.append(cell);
    }
    usageTotal.append(totalRow);
    usagePricing.textContent =
      'Tarifa estándar sin caché · USD · versión ' + summary.pricing.version +
      (summary.totals.unpricedRequestCount === 0
        ? ''
        : ' · ' + summary.totals.unpricedRequestCount + ' solicitud(es) sin precio conocido');
  }

  function resetUsage(message) {
    usageRows.replaceChildren();
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 5;
    cell.textContent = message;
    row.append(cell);
    usageRows.append(row);
    usageTotal.replaceChildren();
    usagePricing.textContent = '';
  }

  async function loadConversationUsage(id) {
    renderUsage(await getJson('/v1/dev-chat/conversations/' + id + '/usage'));
  }

  function renderMemoryCandidates(items) {
    memoryCandidates.replaceChildren();
    if (!items || items.length === 0) {
      memoryCandidates.textContent = conversationId ? 'Aún no hay memorias candidatas o activas.' : 'Selecciona una conversación.';
      return;
    }
    for (const item of items) {
      const row = document.createElement('article');
      row.className = 'memory-candidate';
      const content = document.createElement('div');
      const claim = document.createElement('p');
      claim.textContent = item.claim;
      const meta = document.createElement('small');
      const livingKind = item.livingMemory ? ' · memoria viva: ' + item.livingMemory.originalKind : '';
      meta.textContent = item.kind + livingKind + ' · ' + new Date(item.createdAt).toLocaleString();
      content.append(claim, meta);
      if (item.livingMemory && Array.isArray(item.livingMemory.facets)) {
        const facets = document.createElement('ul');
        for (const facet of item.livingMemory.facets) {
          const entry = document.createElement('li');
          entry.textContent = facet.kind + ': ' + facet.content;
          facets.append(entry);
        }
        content.append(facets);
      }
      row.append(content);
      if (item.status === 'active') {
        const state = document.createElement('span');
        state.className = 'memory-active';
        state.textContent = 'Activa';
        row.append(state);
      } else if (item.activationEligible) {
        const activate = document.createElement('button');
        activate.type = 'button';
        activate.dataset.activateMemoryCandidateId = item.id;
        activate.textContent = 'Activar';
        row.append(activate);
      } else {
        const state = document.createElement('span');
        state.className = 'memory-candidate-blocked';
        state.textContent = item.activationBlockReason || 'Requiere revisión';
        row.append(state);
      }
      memoryCandidates.append(row);
    }
  }

  async function loadMemoryCandidates(id) {
    if (!id) {
      renderMemoryCandidates([]);
      return;
    }
    renderMemoryCandidates(await getJson('/v1/dev-chat/conversations/' + id + '/memory-candidates'));
  }

  function renderLineage(snapshot) {
    lineageDispositions.replaceChildren();
    if (!snapshot || !Array.isArray(snapshot.dispositions) || snapshot.dispositions.length === 0) {
      lineageDispositions.textContent = conversationId ? 'Aún no hay disposiciones de linaje.' : 'Selecciona una conversación.';
    } else {
      for (const item of snapshot.dispositions) {
        const row = document.createElement('article');
        row.className = 'memory-candidate';
        const content = document.createElement('div');
        const orientation = document.createElement('p');
        orientation.textContent = item.orientation;
        const meta = document.createElement('small');
        meta.textContent = item.state + ' · refuerzos ' + item.reinforcementCount + ' · contradicciones ' + item.contradictionCount + ' · debilitamientos ' + item.weakeningCount + ' · ' + new Date(item.lastEvolvedAt).toLocaleString();
        content.append(orientation, meta);
        if (Array.isArray(item.contexts) && item.contexts.length > 0) {
          const contexts = document.createElement('small');
          contexts.textContent = 'Contextos: ' + item.contexts.join(', ');
          content.append(contexts);
        }
        const state = document.createElement('span');
        state.className = item.state === 'mature' ? 'memory-active' : 'memory-candidate-blocked';
        state.textContent = item.state;
        row.append(content, state);
        lineageDispositions.append(row);
      }
    }
    if (snapshot && snapshot.lastObservation) {
      lineageObservation.textContent = 'Última observación: ' + snapshot.lastObservation.outcome + ' · ' + new Date(snapshot.lastObservation.observedAt).toLocaleString();
    } else {
      lineageObservation.textContent = 'Todavía no hay una observación posterior a una respuesta completada.';
    }
  }

  async function loadLineage(id) {
    if (!id) {
      renderLineage(null);
      return;
    }
    renderLineage(await getJson('/v1/dev-chat/conversations/' + id + '/lineage'));
  }

  async function loadConversation(id) {
    const timeline = await getJson('/v1/dev-chat/conversations/' + id);
    conversationId = id;
    window.localStorage.setItem(storageKey, id);
    loadConversationRuntime(id);
    renderInferenceState();
    conversationLabel.textContent = id;
    renderTurns(timeline.turns);
    const latestAssistantTurn = [...timeline.turns].reverse().find((turn) => turn.role === 'assistant');
    if (latestAssistantTurn) {
      await loadResponseInspection(id, latestAssistantTurn.id);
    } else {
      context.textContent = 'Conversación recuperada. Envía un mensaje para inspeccionar el próximo request.';
      resetResponseDiagnostic('La conversación todavía no tiene respuestas.');
    }
    await Promise.all([loadConversationList(), loadConversationUsage(id), loadMemoryCandidates(id), loadLineage(id)]);
  }

  async function loadResponseInspection(id, responseId) {
    const diagnostics = await getJson(
      '/v1/dev-chat/conversations/' + id + '/responses/' + responseId + '/diagnostics',
    );
    const mode = diagnostics.execution ? diagnostics.execution.mode : 'desconocido';
    const state =
      diagnostics.status === 'completed'
        ? 'success'
        : diagnostics.status === 'failed' || diagnostics.status === 'cancelled'
          ? 'error'
          : 'pending';
    renderResponseDiagnostic(
      state,
      'Respuesta recuperada desde MongoDB · ejecución ' + mode + ' · estado ' + diagnostics.status + '.',
      { stage: 'recovered', diagnostics },
    );
    renderRecoveredContext(diagnostics);
  }

  async function loadConversationList() {
    const items = await getJson('/v1/dev-chat/conversations');
    conversations.replaceChildren();
    if (items.length === 0) {
      conversations.textContent = 'Todavía no hay conversaciones.';
      return;
    }
    for (const item of items) {
      const row = document.createElement('div');
      row.className = 'conversation-row';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'conversation' + (item.id === conversationId ? ' active' : '');
      button.dataset.conversationId = item.id;
      const preview = document.createElement('span');
      preview.textContent = item.preview || 'Conversación sin mensajes';
      const date = document.createElement('small');
      date.textContent = new Date(item.createdAt).toLocaleString();
      button.append(preview, date);
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'delete-conversation';
      remove.dataset.deleteConversationId = item.id;
      remove.setAttribute('aria-label', 'Eliminar conversación ' + item.id);
      remove.title = 'Eliminar permanentemente';
      remove.textContent = '×';
      row.append(button, remove);
      conversations.append(row);
    }
  }

  async function streamResponse(conversation, response, output) {
    const stream = await fetch('/v1/conversations/' + conversation + '/responses/' + response + '/events', { headers: { 'X-Grimorio-Owner-Id': ownerId } });
    if (!stream.ok) {
      await readJsonResponse(stream, 'No fue posible abrir la respuesta en tiempo real.');
    }
    if (!stream.body) {
      throw new LaboratoryRequestError('La respuesta en tiempo real no contiene un stream.', {
        ...responseMetadata(stream),
        code: 'missing_response_stream',
        message: 'La respuesta en tiempo real no contiene un stream.',
      });
    }
    const reader = stream.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let terminalEvent = null;
    while (true) {
      const next = await reader.read();
      if (next.done) break;
      buffer += decoder.decode(next.value, { stream: true });
      const frames = buffer.split('\\n\\n');
      buffer = frames.pop() || '';
      for (const frame of frames) {
        const line = frame.split('\\n').find((value) => value.startsWith('data:'));
        if (!line) continue;
        const event = JSON.parse(line.slice(5).trim());
        if (event.type === 'response.delta') {
          setMessageContent(output, (output.dataset.markdown || '') + event.delta);
        }
        if (event.type === 'response.completed') setMessageContent(output, event.content);
        if (['response.completed', 'response.failed', 'response.cancelled'].includes(event.type)) {
          terminalEvent = event;
        }
      }
    }
    if (terminalEvent === null) {
      throw new LaboratoryRequestError('El stream terminó sin un evento final.', {
        ...responseMetadata(stream),
        code: 'missing_terminal_event',
        message: 'El stream terminó sin un evento final.',
      });
    }
    return { event: terminalEvent, metadata: responseMetadata(stream) };
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const message = resolveDevelopmentChatComposerMessage(
      input.value,
      selectedImage() !== null,
    );
    if (message === null) {
      renderComposerState();
      return;
    }
    const selection = selectedInference();
    const selectionProblem = liveSelectionProblem(selection);
    if (selectionProblem !== null) {
      renderResponseDiagnostic('error', selectionProblem, {
        stage: 'selection_validation',
        selection,
        error: { code: 'live_selector_unavailable', message: selectionProblem },
      });
      return;
    }
    submitting = true;
    renderComposerState();
    input.disabled = true;
    let stage = 'context_preview';
    renderResponseDiagnostic('pending', 'Preparando el contexto y la solicitud.', {
      stage,
      selection,
    });
    try {
      const conversation = await ensureConversation();
      stage = 'image_attachment';
      const imageAttachment = await uploadSelectedImage(conversation);
      stage = 'user_message';
      const userMessage = await request('/v1/conversations/' + conversation + '/messages', {
        clientMessageId: crypto.randomUUID(),
        ...(message.length === 0 ? {} : { content: message }),
        ...(imageAttachment === null ? {} : { imageAttachmentId: imageAttachment.id }),
      });
      addMessage('user', message, undefined, imageAttachment);
      input.value = '';
      if (imageAttachment !== null) removeSelectedImage();
      stage = 'context_preview';
      if (selection.runtimeId === 'canonical-library-v1') {
        context.textContent =
          'La selección canónica se ejecutará una sola vez dentro de la respuesta. Al completar, se mostrará aquí la procedencia real guardada.';
      } else {
        const preview = await request('/v1/dev-chat/context', {
          conversationId: conversation,
          sourceMessageId: userMessage.id,
          ...(message.length === 0 ? {} : { message }),
          ...selection,
        });
        renderContext(preview, message);
      }
      stage = 'response_creation';
      const responseResult = await requestDetailed('/v1/dev-chat/conversations/' + conversation + '/responses', {
        clientResponseId: crypto.randomUUID(),
        sourceMessageId: userMessage.id,
        ...selection,
      });
      const response = responseResult.body;
      const output = addMessage('assistant', '', response.id);
      stage = 'response_stream';
      const streamResult = await streamResponse(conversation, response.id, output);
      stage = 'response_diagnostics';
      const diagnosticsResult = await getJsonDetailed(
        '/v1/dev-chat/conversations/' + conversation + '/responses/' + response.id + '/diagnostics',
      );
      const diagnostic = {
        stage: 'terminal',
        selection,
        create: responseResult.metadata,
        stream: streamResult.metadata,
        response: streamResult.event,
        diagnostics: diagnosticsResult.body,
        diagnosticsRequest: diagnosticsResult.metadata,
      };
      if (selection.runtimeId === 'canonical-library-v1') {
        renderRecoveredContext(diagnosticsResult.body);
      }
      if (streamResult.event.type === 'response.failed') {
        const summary = diagnosticsResult.body.failure
          ? diagnosticsResult.body.failure.summary + ' ' + diagnosticsResult.body.failure.suggestedAction
          : 'La generación falló sin una categoría adicional.';
        setMessageContent(output, summary);
        renderResponseDiagnostic('error', summary, diagnostic);
      } else if (streamResult.event.type === 'response.cancelled') {
        renderResponseDiagnostic('error', 'La generación fue cancelada.', diagnostic);
      } else {
        renderResponseDiagnostic(
          'success',
          selection.runtimeId !== 'local-deterministic-v1'
            ? 'OpenAI completó la respuesta.'
            : 'El modelo local completó la respuesta.',
          diagnostic,
        );
      }
      await Promise.all([loadConversationList(), loadConversationUsage(conversation), loadMemoryCandidates(conversation), loadLineage(conversation)]);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Error inesperado.';
      addMessage('assistant', message);
      renderResponseDiagnostic('error', message, safeErrorDiagnostic(error, stage, selection));
    } finally {
      submitting = false;
      input.disabled = false;
      renderInferenceState();
      input.focus();
    }
  });

  newChat.addEventListener('click', () => {
    conversationId = null;
    window.localStorage.removeItem(storageKey);
    loadConversationRuntime(null);
    messages.replaceChildren();
    conversationLabel.textContent = 'Nueva conversación';
    void loadConversationList();
    context.textContent = 'Nueva conversación preparada. Envía un mensaje para inspeccionar el contexto.';
    resetUsage('Envía el primer mensaje.');
    renderMemoryCandidates([]);
    renderLineage(null);
    resetResponseDiagnostic('Envía un mensaje para inspeccionar la respuesta.');
    input.focus();
  });

  recordAudio.addEventListener('click', () => { void startRecording(); });
  stopAudio.addEventListener('click', () => {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') mediaRecorder.stop();
  });
  transcribeAudio.addEventListener('click', () => { void transcribeRecording(); });
  imageFile.addEventListener('change', selectImage);
  interpretImage.addEventListener('click', removeSelectedImage);
  input.addEventListener('input', renderComposerState);
  window.addEventListener('beforeunload', releaseRecordingStream);

  conversations.addEventListener('click', (event) => {
    const remove = event.target.closest('button[data-delete-conversation-id]');
    if (remove) {
      const id = remove.dataset.deleteConversationId;
      if (!window.confirm('¿Eliminar permanentemente esta conversación y sus mensajes?')) return;
      remove.disabled = true;
      void deleteRequest('/v1/dev-chat/conversations/' + id)
        .then(async () => {
          if (conversationId === id) {
            conversationId = null;
            window.localStorage.removeItem(storageKey);
            messages.replaceChildren();
            conversationLabel.textContent = 'Nueva conversación';
            context.textContent = 'Conversación eliminada. Puedes iniciar una nueva.';
            resetUsage('Envía el primer mensaje.');
            resetResponseDiagnostic('La conversación fue eliminada.');
          }
          window.localStorage.removeItem(runtimeStorageKeyPrefix + id);
          await loadConversationList();
        })
        .catch((error) => addMessage('assistant', error.message));
      return;
    }
    const button = event.target.closest('button[data-conversation-id]');
    if (!button) return;
    void loadConversation(button.dataset.conversationId).catch((error) => {
      addMessage(
        'assistant',
        error instanceof Error ? error.message : 'No fue posible cargar la conversación.',
      );
    });
  });

  messages.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-inspect-response-id]');
    if (!button || !conversationId) return;
    button.disabled = true;
    void loadResponseInspection(conversationId, button.dataset.inspectResponseId)
      .catch((error) => {
        renderResponseDiagnostic(
          'error',
          error instanceof Error ? error.message : 'No fue posible inspeccionar la respuesta.',
          safeErrorDiagnostic(error, 'response_diagnostics', selectedInference()),
        );
      })
      .finally(() => {
        button.disabled = false;
      });
  });

  memoryCandidates.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-activate-memory-candidate-id]');
    if (!button || !conversationId) return;
    button.disabled = true;
    request('/v1/dev-chat/conversations/' + conversationId + '/memory-candidates/' + button.dataset.activateMemoryCandidateId + '/activate', {})
      .then(() => loadMemoryCandidates(conversationId))
      .catch((error) => addMessage('assistant', error.message))
      .finally(() => { button.disabled = false; });
  });

  runtimeSelect.addEventListener('change', renderInferenceState);

  void Promise.all([loadInferenceOptions(), loadConversationList()])
    .then(async () => {
      if (conversationId !== null) await loadConversation(conversationId);
    })
    .catch(() => {
      conversationId = null;
      window.localStorage.removeItem(storageKey);
      conversationLabel.textContent = 'Nueva conversación';
    });
})();`;
