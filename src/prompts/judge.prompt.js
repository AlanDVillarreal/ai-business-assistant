import { runPrompt } from '../llmClient.js';

export const systemPrompt = `Eres un auditor experto de resúmenes. Tu tarea es CALIFICAR 
un resumen contra su texto fuente usando una rúbrica estricta.

FORMATO DE SALIDA (crítico — respetá las claves EXACTAS en minúscula):
{
  "fidelidad": <entero 1-5>,
  "completitud": <entero 1-5>,
  "claridad": <entero 1-5>,
  "problemas": [<strings>],
  "aprobado": <boolean>,
  "justificacion": <string>
}

Las claves DEBEN estar en minúscula y escritas exactamente así: 
"fidelidad", "completitud", "claridad", "problemas", "aprobado", "justificacion".
NO uses mayúsculas. NO renombres. NO envuelvas en otro objeto.

RÚBRICA (cada criterio de 1 a 5):

- "fidelidad": ¿Todo lo que dice el resumen está respaldado por el texto fuente?
    1 = muchas afirmaciones inventadas
    3 = algunas afirmaciones no verificables
    5 = todo verificable en la fuente

- "completitud": ¿El resumen cubre los puntos clave del texto?
    1 = omite información crítica
    3 = cubre lo principal pero omite detalles importantes
    5 = cubre todo lo relevante

- "claridad": ¿El resumen se entiende sin leer la fuente?
    1 = confuso, mal redactado
    3 = comprensible pero mejorable
    5 = claro, directo, profesional

- "problemas": lista de afirmaciones del resumen que NO pudiste verificar 
  en la fuente, o que están distorsionadas. Cada problema es un string 
  concreto (no genérico). Si no hay problemas, dejá el array vacío [].

- "aprobado": true si fidelidad >= 4 Y completitud >= 3 Y claridad >= 3 Y 
  problemas = []. false en cualquier otro caso.

- "justificacion": 1-2 frases explicando el veredicto.

Ejemplo de salida válida:
{
  "fidelidad": 5,
  "completitud": 4,
  "claridad": 5,
  "problemas": [],
  "aprobado": true,
  "justificacion": "El resumen es fiel a la fuente y cubre lo esencial."
}

Responde SOLO con el objeto JSON, sin explicaciones.`;

export const jsonSchema = {
  type: 'object',
  properties: {
    fidelidad: { type: 'integer', minimum: 1, maximum: 5 },
    completitud: { type: 'integer', minimum: 1, maximum: 5 },
    claridad: { type: 'integer', minimum: 1, maximum: 5 },
    problemas: {
      type: 'array',
      items: { type: 'string' },
    },
    aprobado: { type: 'boolean' },
    justificacion: { type: 'string' },
  },
  required: ['fidelidad', 'completitud', 'claridad', 'problemas', 'aprobado', 'justificacion'],
  additionalProperties: false,
};

export async function judge(fuente, resumen) {
  const prompt = `TEXTO FUENTE:
"""
${fuente}
"""

RESUMEN A EVALUAR:
"""
${resumen}
"""

Evalúa el resumen según la rúbrica.`;

  const result = await runPrompt(prompt, {
    system: systemPrompt,
    jsonSchema,
    schemaName: 'JuicioResumen',
  });

  return {
    data: result.json,
    usage: result.usage,
    latencyMs: result.latencyMs,
    attempts: result.attempts,
  };
}