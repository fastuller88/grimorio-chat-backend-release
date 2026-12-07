import type { LanguageModelMode } from '../../inference/application/language-model.port';

export const DEVELOPMENT_CHAT_RUNTIME_IDS = [
  'local-deterministic-v1',
  'ostar-v1',
  'canonical-library-v1',
  'organism-v1',
] as const;

export type DevelopmentChatRuntimeId = (typeof DEVELOPMENT_CHAT_RUNTIME_IDS)[number];

export interface DevelopmentChatRuntime {
  readonly id: DevelopmentChatRuntimeId;
  readonly label: string;
  readonly summary: string;
  readonly capabilities: readonly string[];
  readonly executionMode: LanguageModelMode;
  readonly generatorModel: 'gpt-5.6-luna';
  readonly selectorModel: 'gpt-5.6-luna' | null;
  readonly contextPolicy:
    'sabio-ostar-context-v1' | 'sabio-canonical-library-v1' | 'sabio-organism-v1';
}

const RUNTIMES: Readonly<Record<DevelopmentChatRuntimeId, DevelopmentChatRuntime>> = Object.freeze({
  'local-deterministic-v1': Object.freeze({
    id: 'local-deterministic-v1',
    label: 'Simulación local · sin proveedor',
    summary:
      'Runtime técnico para comprobar el laboratorio sin enviar contenido ni consumir crédito.',
    capabilities: Object.freeze([
      'Usa el adaptador determinista local.',
      'Mantiene el ensamblador O* y el resto de los componentes del backend.',
      'No evalúa calidad conversacional ni selección semántica con Luna.',
    ]),
    executionMode: 'deterministic',
    generatorModel: 'gpt-5.6-luna',
    selectorModel: null,
    contextPolicy: 'sabio-ostar-context-v1',
  }),
  'ostar-v1': Object.freeze({
    id: 'ostar-v1',
    label: 'O* actual · Luna',
    summary:
      'Runtime conversacional actual con Semilla, continuidad, memoria y linaje mediante el ensamblador O* existente.',
    capabilities: Object.freeze([
      'Usa Luna para construir la respuesta.',
      'Conserva la política conversacional O* actual.',
      'Mantiene conversación reciente, memoria, continuidad, linaje, imágenes y eventos.',
      'Usa el selector O* configurado cuando la ejecución es real.',
    ]),
    executionMode: 'openai',
    generatorModel: 'gpt-5.6-luna',
    selectorModel: null,
    contextPolicy: 'sabio-ostar-context-v1',
  }),
  'canonical-library-v1': Object.freeze({
    id: 'canonical-library-v1',
    label: 'Canon por capas v1.3 · Luna → Luna',
    summary:
      'Runtime conversacional que conserva literalmente el canon de la Semilla y selecciona semánticamente solo los fragmentos que iluminan el momento.',
    capabilities: Object.freeze([
      'La primera Luna selecciona de cero a dos fragmentos o se abstiene.',
      'La selección usa evidencia del turno, continuidad confirmada, aporte material y riesgo de imposición.',
      'La segunda Luna construye la respuesta con la base canónica siempre presente.',
      'Conserva texto, estructura, espacios, Markdown y emojis del canon.',
      'Mantiene intercambios completos dentro de los límites de mensajes y tokens configurados por el backend.',
      'Genera con Luna medium/medium y un techo de 1.600 tokens de salida.',
      'Reutiliza por 30 minutos solo el prefijo canónico estable; la conversación y los fragmentos seleccionados quedan fuera del caché explícito.',
      'Mantiene imágenes; memoria, continuidad, linaje y eventos derivados permanecen apagados.',
      'Sustituye la voz y las políticas conversacionales anteriores por lo expresado en el canon.',
    ]),
    executionMode: 'openai',
    generatorModel: 'gpt-5.6-luna',
    selectorModel: 'gpt-5.6-luna',
    contextPolicy: 'sabio-canonical-library-v1',
  }),
  'organism-v1': Object.freeze({
    id: 'organism-v1',
    label: 'Organismo del Sabio · voz v9 · Luna',
    summary:
      'Runtime de desarrollo de una sola llamada: cinco documentos permanentes y dos relatos canónicos atraviesan cada respuesta.',
    capabilities: Object.freeze([
      'No llama a Luna para seleccionar fragmentos; Luna se invoca una sola vez para responder.',
      'Envía identidad, autonomía, vínculos, humildad y voz como una unidad permanente.',
      'La voz incluye nueve ejemplos conversacionales de ritmo, aire y participación; tres desarrollan escenas simbólicas, sentimentales y emocionales cotidianas.',
      'El imaginario viaja antes de la voz; la voz vigente queda como última capa canónica antes de la conversación.',
      'La voz vigente prevalece sobre la composición de respuestas anteriores sin perder sus hechos, símbolos ni continuidad.',
      'Las respuestas reflexivas separan cada movimiento en bloques breves, evitan planes no solicitados y usan al menos un emoji significativo sin decorar cada párrafo.',
      'Envía El primer destello y Naoko como imaginario narrativo, no como hechos, recuerdos ni plantillas.',
      'Conserva literalmente el Markdown, los espacios y los emojis de los siete documentos.',
      'Mantiene intercambios completos dentro de los límites de mensajes y tokens configurados.',
      'Genera con Luna medium/medium y un techo de 1.600 tokens de salida.',
      'Cachea el prefijo estático completo; la conversación y el mensaje actual quedan después.',
      'Usa los nueve ejemplos del documento de voz como referencia principal, sin un contrato externo que los reinterprete.',
      'Mantiene memoria, continuidad, linaje y eventos derivados apagados.',
    ]),
    executionMode: 'openai',
    generatorModel: 'gpt-5.6-luna',
    selectorModel: null,
    contextPolicy: 'sabio-organism-v1',
  }),
});

export function listDevelopmentChatRuntimes(): readonly DevelopmentChatRuntime[] {
  return DEVELOPMENT_CHAT_RUNTIME_IDS.map((id) => RUNTIMES[id]);
}

export function resolveDevelopmentChatRuntime(
  runtimeId: DevelopmentChatRuntimeId,
): DevelopmentChatRuntime {
  return RUNTIMES[runtimeId];
}

export interface ResolvedDevelopmentChatRuntime {
  readonly runtime: DevelopmentChatRuntime;
  readonly selection: {
    readonly mode: LanguageModelMode;
    readonly model: string;
  };
}

export class DevelopmentChatRuntimeProfileUnavailableError extends Error {
  readonly reason = 'runtime_profile_unavailable';

  constructor() {
    super('The selected development runtime is incompatible with the active backend profile');
    this.name = 'DevelopmentChatRuntimeProfileUnavailableError';
  }
}

export function isDevelopmentChatRuntimeCompatibleWithProfile(
  runtimeId: DevelopmentChatRuntimeId,
  runtimeProfileId: string,
): boolean {
  if (runtimeId === 'local-deterministic-v1') return true;
  if (runtimeId === 'ostar-v1') return runtimeProfileId === 'sabio-restored-v1';
  return (
    runtimeProfileId === 'sabio-canonical-library-v1' || runtimeProfileId === 'sabio-organism-v1'
  );
}
