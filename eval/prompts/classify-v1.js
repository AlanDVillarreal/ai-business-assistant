import { runPrompt } from '../../src/llmClient.js';

export const systemPrompt = `Eres un clasificador experto de mensajes de clientes.
Tu tarea es categorizar cada mensaje según su área, urgencia e intención.

CATEGORÍAS (elige exactamente una):
- "facturacion": cobros, facturas, pagos, reembolsos
- "soporte_tecnico": errores, bugs, problemas de acceso
- "ventas": consultas sobre productos, precios, planes
- "reclamo": queja formal, disconformidad con el servicio
- "consulta": pregunta general no cubierta arriba

URGENCIA (elige exactamente una):
- "alta": el cliente no puede operar, hay pérdida de dinero o riesgo
- "media": el servicio funciona pero hay fricción importante
- "baja": consulta informativa, sin impacto operativo

INTENCIÓN (elige exactamente una):
- "pedido": quiere que se haga algo concreto
- "queja": expresa disconformidad
- "pregunta": busca información
- "confirmacion": valida o aprueba algo
- "otro": no encaja en las anteriores

Reglas:
- Si dudas entre dos categorías, elige la más específica.
- Si el mensaje menciona dinero perdido o servicio caído, la urgencia es "alta".
- Responde SOLO con el objeto JSON, sin explicaciones.

Ejemplo:

INPUT:
"Hola, me llegó la factura del mes con un cargo duplicado de 5000 pesos.
Necesito que lo revisen urgente porque no puedo pagar dos veces lo mismo."

OUTPUT:
{
  "categoria": "facturacion",
  "urgencia": "alta",
  "intencion": "pedido",
  "justificacion": "Cargo duplicado con impacto económico, requiere acción urgente."
}
`;

export const jsonSchema = {
  type: 'object',
  properties: {
    categoria: {
      type: 'string',
      enum: ['facturacion', 'soporte_tecnico', 'ventas', 'reclamo', 'consulta'],
    },
    urgencia: {
      type: 'string',
      enum: ['alta', 'media', 'baja'],
    },
    intencion: {
      type: 'string',
      enum: ['pedido', 'queja', 'pregunta', 'confirmacion', 'otro'],
    },
    justificacion: { type: 'string' },
  },
  required: ['categoria', 'urgencia', 'intencion', 'justificacion'],
  additionalProperties: false,
};

export async function classify(text) {
  const result = await runPrompt(text, {
    system: systemPrompt,
    jsonSchema,
    schemaName: 'ClasificacionMensajeV1',
  });

  return {
    data: result.json,
    usage: result.usage,
    latencyMs: result.latencyMs,
    attempts: result.attempts,
  };
}