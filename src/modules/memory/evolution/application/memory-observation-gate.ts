export type MemoryGateSignal =
  | 'secret'
  | 'trivial'
  | 'narrative_reminder'
  | 'explicit_remember'
  | 'explicit_forget'
  | 'explicit_correction'
  | 'conversation_convention'
  | 'stable_preference'
  | 'project_state'
  | 'symbol';
export interface MemoryGateDecision {
  readonly outcome: 'skip' | 'analyze';
  readonly reasonCode: string;
  readonly detectedSignals: readonly MemoryGateSignal[];
  readonly estimatedInputTokens: number;
}

const secret = /\b(password|contrase(?:ñ|n)a|token|api[ _-]?key|private key|clave privada)\b/iu;
const trivial = /^(hola|hello|hi|gracias|thanks|adiós|adios|bye)[!. ]*$/iu;
const rememberCommand =
  /^(?:por favor[, ]+)?(?:recuerda(?: que)?|guarda|ten en cuenta en el futuro|remember(?: that)?|save this)\b/iu;
const narrativeReminder = /\b(?:me recuerda(?: a| al)?|reminds me of)\b/iu;
const forget = /\b(olvida|borra|no (?:lo )?recuerdes|forget)\b/iu;
const convention = /\b(llámame|puedes llamarte|háblame|tratame|trátame|call me)\b/iu;
const preference = /\b(prefiero|siempre quiero|me gusta que|i prefer)\b/iu;
const correction = /\b(en realidad|corrijo|ya no|eso no es correcto|actually)\b/iu;
const project = /\b(proyecto|decidimos|vigente|hasta que|deadline|project)\b/iu;
const symbol = /\b(símbolo|simbolo|symbol)\b/iu;

export function evaluateMemoryGate(content: string): MemoryGateDecision {
  const estimatedInputTokens = Math.max(1, Math.ceil(content.length / 4));
  if (secret.test(content))
    return {
      outcome: 'skip',
      reasonCode: 'secret_detected',
      detectedSignals: ['secret'],
      estimatedInputTokens,
    };
  if (trivial.test(content.trim()))
    return {
      outcome: 'skip',
      reasonCode: 'trivial_turn',
      detectedSignals: ['trivial'],
      estimatedInputTokens,
    };
  if (narrativeReminder.test(content) && !rememberCommand.test(content.trim()))
    return {
      outcome: 'skip',
      reasonCode: 'isolated_metaphor',
      detectedSignals: ['narrative_reminder'],
      estimatedInputTokens,
    };
  const signals = [
    [rememberCommand, 'explicit_remember'],
    [forget, 'explicit_forget'],
    [correction, 'explicit_correction'],
    [convention, 'conversation_convention'],
    [preference, 'stable_preference'],
    [project, 'project_state'],
    [symbol, 'symbol'],
  ] as const;
  const detectedSignals = signals
    .filter(([pattern]) => pattern.test(content))
    .map(([, signal]) => signal);
  if (detectedSignals.length === 0)
    return {
      outcome: 'skip',
      reasonCode: 'no_durable_signal',
      detectedSignals,
      estimatedInputTokens,
    };
  return {
    outcome: 'analyze',
    reasonCode: 'durable_signal_detected',
    detectedSignals,
    estimatedInputTokens,
  };
}
