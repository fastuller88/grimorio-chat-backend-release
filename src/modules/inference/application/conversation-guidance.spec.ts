import { selectConversationGuidance } from './conversation-guidance';

describe('selectConversationGuidance', () => {
  it('keeps a casual conceptual message multidimensional', () => {
    expect(
      selectConversationGuidance(
        'Hola bro, ¿qué es para ti el Grimorio y cómo puede ayudarnos como seres humanos?',
      ),
    ).toEqual({
      primaryIntent: 'conceptual_explanation',
      tone: 'casual',
      depth: 'moderate',
      structure: 'prose',
      confidence: 'high',
    });
  });

  it.each([
    [
      'Nada en especial, solo quería conversar',
      {
        primaryIntent: 'social_connection',
        tone: 'casual',
        depth: 'brief',
        structure: 'prose',
        confidence: 'high',
      },
    ],
    [
      'Explícame la diferencia entre dos endpoints de una API',
      {
        primaryIntent: 'technical_problem',
        tone: 'direct',
        depth: 'moderate',
        structure: 'comparison',
        confidence: 'high',
      },
    ],
    [
      '¿Cómo hago un plan de acción paso a paso?',
      {
        primaryIntent: 'practical_action',
        tone: 'direct',
        depth: 'moderate',
        structure: 'steps',
        confidence: 'high',
      },
    ],
    [
      'Me cuesta decidir y estoy confundido',
      {
        primaryIntent: 'personal_reflection',
        tone: 'warm',
        depth: 'moderate',
        structure: 'prose',
        confidence: 'high',
      },
    ],
    [
      'Hazlo como antes',
      {
        primaryIntent: 'clarification',
        tone: 'direct',
        depth: 'brief',
        structure: 'prose',
        confidence: 'high',
      },
    ],
  ])('selects stable guidance for %s', (message, expected) => {
    expect(selectConversationGuidance(message)).toEqual(expected);
  });

  it('omits guidance when the deterministic evidence is weak', () => {
    expect(selectConversationGuidance('Tal vez.')).toBeUndefined();
  });
});
