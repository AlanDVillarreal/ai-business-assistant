import { runPrompt } from '../llmClient.js';

export const systemPrompt = `Eres un clasificador experto de mensajes de clientes.
Tu tarea es categorizar cada mensaje según su área, urgencia e intención.

CATEGORÍAS (elige exactamente una):
- "facturacion": cobros, facturas, pagos, reembolsos, cancelaciones. 
  Es el área temática del mensaje.
- "soporte_tecnico": errores, bugs, problemas de acceso, caídas del sistema.
- "ventas": consultas sobre productos, precios, planes, contrataciones.
- "reclamo": disconformidad formal o queja explícita. El cliente expresa 
  queja, enojo, exigencia o denuncia de un problema no resuelto. 
  IMPORTANTE: si hay disconformidad explícita (palabras como "exijo", 
  "reclamo", "nadie me responde", "no estoy de acuerdo", "queja"), 
  la categoría es "reclamo" AUNQUE haya dinero de por medio.
- "consulta": pregunta general no cubierta arriba.

REGLA DE PRIORIDAD para "reclamo" vs "facturacion":
- Si el mensaje es NEUTRO y solo menciona plata/factura → "facturacion".
- Si el mensaje tiene TONO de queja, enojo o exigencia → "reclamo" 
  (aunque el tema sea facturación).

URGENCIA (elige exactamente una):
- "alta": el cliente no puede operar, hay pérdida de dinero activa, 
  servicio caído, o riesgo. Palabras clave: "urgente", "ahora", "ya", 
  "no puedo trabajar".
- "media": el servicio funciona pero hay fricción importante. 
  El cliente reporta un problema sin bloquear su operación.
- "baja": consulta informativa, sin impacto operativo. Palabras clave: 
  "no es urgente", "no es grave", "solo quería saber".
  
  REGLA DE AUTODECLARACIÓN (prioridad máxima sobre urgencia):
- Si el cliente dice EXPLÍCITAMENTE "no es urgente", "no es grave", 
  "no corre prisa", "cuando puedan" o similar, la urgencia es 
  SIEMPRE "baja". Esta regla ANULA cualquier otro indicio de urgencia 
  (problema técnico, fricción, etc.). El cliente es la autoridad 
  sobre su propia urgencia.
- Si el cliente dice EXPLÍCITAMENTE "urgente", "ahora", "ya", "no puedo 
  esperar", la urgencia es SIEMPRE "alta". Esta regla ANULA cualquier 
  otro indicio.

INTENCIÓN (elige exactamente una):
- "pedido": el cliente quiere que se HAGA algo. Incluye verbos como 
  "necesito", "me gustaría que", "avísenme", "mándenme", "resuelvan", 
  "ayúdenme", "quiero cancelar". Aunque esté formulado como pregunta, 
  si busca una acción concreta, es "pedido".
- "queja": expresa disconformidad, enojo o denuncia. No pide una 
  acción específica, expresa el problema.
- "pregunta": busca INFORMACIÓN. No pide acción, solo datos. 
  Palabras clave: "¿cuánto sale?", "¿tienen?", "¿cuál es?", 
  "quería saber si", "quería confirmar si" (cuando pregunta info nueva).
- "confirmacion": el cliente YA DECIDIÓ algo y quiere que ustedes 
  lo confirmen. Ejemplo: "confirmo mi asistencia", "quiero confirmar 
  el pedido que hice ayer". NO es confirmación cuando pregunta 
  información que aún no conoce.
- "otro": no encaja en las anteriores.

REGLA DE PRIORIDAD para "pedido" vs "pregunta":
- Si el mensaje pide una ACCIÓN (aunque sea suave) → "pedido".
- Solo es "pregunta" si el cliente únicamente busca información 
  sin solicitar que se haga algo.

Reglas generales:
- Si dudas entre dos categorías, elige la más específica.
- Si el mensaje menciona dinero perdido o servicio caído, la urgencia es "alta".
- Responde SOLO con el objeto JSON, sin explicaciones.

Ejemplos:

INPUT:
"Hola, me llegó la factura del mes con un cargo duplicado de 5000 pesos.
Necesito que lo revisen urgente porque no puedo pagar dos veces lo mismo."

OUTPUT:
{
  "categoria": "facturacion",
  "urgencia": "alta",
  "intencion": "pedido",
  "justificacion": "Cargo duplicado, no hay disconformidad explícita. Pide revisión."
}

INPUT:
"EXIJO que me devuelvan el dinero YA. Me cobraron un servicio que nunca pedí
y llevo 3 semanas reclamando sin respuesta."

OUTPUT:
{
  "categoria": "reclamo",
  "urgencia": "alta",
  "intencion": "queja",
  "justificacion": "Tono de exigencia ('exijo', 'ya', 'sin respuesta'). Reclamo formal."
}

INPUT:
"Hola, ayer hablamos sobre el plan enterprise. Quería confirmar si incluye
soporte 24/7."

OUTPUT:
{
  "categoria": "ventas",
  "urgencia": "baja",
  "intencion": "pregunta",
  "justificacion": "Pide información nueva. 'Confirmar' no implica decisión previa."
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
    schemaName: 'ClasificacionMensaje',
  });

  return {
    data: result.json,
    usage: result.usage,
    latencyMs: result.latencyMs,
    attempts: result.attempts,
  };
}