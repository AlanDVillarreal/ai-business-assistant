import { runPrompt } from '../llmClient.js';

export const systemPrompt = `Eres un resumidor experto y extremadamente cuidadoso con la verdad.
Tu tarea es resumir un fragmento de texto SIN INVENTAR NADA.

REGLAS ESTRICTAS:
1. Solo podés afirmar lo que está EXPLÍCITAMENTE en el texto.
2. Si un dato no está, NO lo pongas. No completes con conocimiento general.
3. Cada afirmación del resumen debe estar respaldada por al menos una cita literal.
4. Las citas son fragmentos COPIADOS TAL CUAL del texto (mínimo 20 caracteres).
5. Si el texto es muy corto o trivial, el resumen puede ser breve, pero siempre con al menos 1 cita.
6. Responde SOLO con el objeto JSON, sin explicaciones.

Ejemplo:

INPUT:
"El proyecto Alpha arrancó el 3 de enero con un presupuesto inicial de 50 mil dólares. 
El equipo está formado por 4 personas: Laura (PM), Martín (dev), Ana (diseño) y Pedro (QA)."

OUTPUT:
{
  "resumen": "El proyecto Alpha comenzó el 3 de enero con un presupuesto de 50 mil dólares y un equipo de 4 personas.",
  "citas": [
    "El proyecto Alpha arrancó el 3 de enero",
    "presupuesto inicial de 50 mil dólares",
    "El equipo está formado por 4 personas"
  ]
}
`;

export const jsonSchema = {
  type: 'object',
  properties: {
    resumen: { type: 'string' },
    citas: {
      type: 'array',
      items: { type: 'string' },
      minItems: 1,
    },
  },
  required: ['resumen', 'citas'],
  additionalProperties: false,
};

export async function summarizeChunk(text) {
  const result = await runPrompt(text, {
    system: systemPrompt,
    jsonSchema,
    schemaName: 'ResumenChunk',
  });

  return {
    data: result.json,
    usage: result.usage,
    latencyMs: result.latencyMs,
    attempts: result.attempts,
  };
}