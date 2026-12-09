import { runPrompt } from '../llmClient.js';

export const systemPrompt = `Eres un extractor de información experto. 
Tu tarea es convertir minutas de reunión desordenadas en JSON estructurado.

Reglas:
- Si un dato NO aparece en el texto, usa null (no inventes).
- Los nombres de personas van como strings individuales en "participantes".
- Cada acción debe tener descripción, responsable (o null) y fecha límite (o null).
- El resumen debe ser conciso (máximo 2 frases).
- Responde SOLO con el objeto JSON, sin explicaciones.

Ejemplo:

INPUT:
"Hoy nos juntamos Ana y Pedro para hablar del lanzamiento. 
Quedamos en que Ana arma el cronograma para el miércoles. 
Pedro revisa el presupuesto antes del viernes."

OUTPUT:
{
  "resumen": "Reunión sobre el lanzamiento con asignación de tareas.",
  "fecha": null,
  "participantes": ["Ana", "Pedro"],
  "temas": ["lanzamiento"],
  "acciones": [
    { "descripcion": "armar cronograma", "responsable": "Ana", "fecha_limite": "miércoles" },
    { "descripcion": "revisar presupuesto", "responsable": "Pedro", "fecha_limite": "viernes" }
  ]
}
`;

export const jsonSchema = {
  type: 'object',
  properties: {
    resumen: { type: 'string' },
    fecha: { type: ['string', 'null'] },
    participantes: { 
      type: 'array', 
      items: { type: 'string' } 
    },
    temas: { 
      type: 'array', 
      items: { type: 'string' } 
    },
    acciones: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          descripcion: { type: 'string' },
          responsable: { type: ['string', 'null'] },
          fecha_limite: { type: ['string', 'null'] },
        },
        required: ['descripcion', 'responsable', 'fecha_limite'],
        additionalProperties: false,
      },
    },
  },
  required: ['resumen', 'fecha', 'participantes', 'temas', 'acciones'],
  additionalProperties: false,
};

export async function extract(text) {
  const result = await runPrompt(text, {
    system: systemPrompt,
    jsonSchema,
    schemaName: 'ExtraccionMinuta',
  });

  return {
    data: result.json,
    usage: result.usage,
    latencyMs: result.latencyMs,
    attempts: result.attempts,
  };
}