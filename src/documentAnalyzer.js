import { chunkText } from './preprocessor.js';
import { summarizeChunk } from './prompts/summarize.prompt.js';
import { judge } from './prompts/judge.prompt.js';
import { runPrompt } from './llmClient.js';

/**
 * Verifica que cada cita esté LITERALMENTE en el texto fuente.
 * Devuelve las citas válidas y las inválidas.
 */
function normalizeForMatch(s) {
  return s
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function verificarCitas(textoFuente, citas) {
  const fuenteNorm = normalizeForMatch(textoFuente);
  const validas = [];
  const invalidas = [];

  for (const cita of citas) {
    const citaNorm = normalizeForMatch(cita);
    if (fuenteNorm.includes(citaNorm)) {
      validas.push(cita);
    } else {
      invalidas.push(cita);
    }
  }

  return { validas, invalidas };
}

async function combinarResumenes(resumenes) {
  const texto = resumenes
    .map((r, i) => `[Parte ${i + 1}]\n${r.resumen}`)
    .join('\n\n');

  const system = `Eres un editor experto. Tu tarea es combinar varios resúmenes 
parciales en un único resumen ejecutivo coherente.

REGLAS:
- No agregues información que no esté en los resúmenes parciales.
- Eliminá repeticiones entre partes.
- Mantené orden lógico (no mezcles temas).
- Máximo 5 oraciones.
- Responde SOLO con el objeto JSON.`;

  const schema = {
    type: 'object',
    properties: {
      resumen_ejecutivo: { type: 'string' },
    },
    required: ['resumen_ejecutivo'],
    additionalProperties: false,
  };

  const result = await runPrompt(texto, {
    system,
    jsonSchema: schema,
    schemaName: 'ResumenEjecutivo',
  });

  return result.json.resumen_ejecutivo;
}

export async function analyzeDocument(textoFuente, opciones = {}) {
  const {
    targetChars = 1500,
    overlapChars = 150,
  } = opciones;

  const startAll = Date.now();
  const metricas = {
    chunks: 0,
    llamadasResumen: 0,
    citasValidas: 0,
    citasInvalidas: 0,
    citasInvalidasLista: [],
    tokensTotal: 0,
  };

  // ---- 1. Chunkear ----
  const chunks = chunkText(textoFuente, { targetChars, overlapChars });
  metricas.chunks = chunks.length;

  // ---- 2. Resumir cada chunk ----
  const resumenesPorChunk = [];
  for (const chunk of chunks) {
    const r = await summarizeChunk(chunk);
    metricas.llamadasResumen++;
    metricas.tokensTotal += r.usage.total_tokens;

    const verificacion = verificarCitas(textoFuente, r.data.citas);
    metricas.citasValidas += verificacion.validas.length;
    metricas.citasInvalidas += verificacion.invalidas.length;
    if (verificacion.invalidas.length > 0) {
      metricas.citasInvalidasLista.push(...verificacion.invalidas);
    }

    resumenesPorChunk.push({
      resumen: r.data.resumen,
      citas: r.data.citas,
      citasValidas: verificacion.validas.length,
      citasInvalidas: verificacion.invalidas,
    });
  }

  // ---- 3. Combinar en resumen ejecutivo ----
  const resumenEjecutivo = await combinarResumenes(resumenesPorChunk);

  // ---- 4. Juzgar ----
  const juicio = await judge(textoFuente, resumenEjecutivo);
  metricas.tokensTotal += juicio.usage.total_tokens;

  const latenciaTotalMs = Date.now() - startAll;

  return {
    resumenEjecutivo,
    resumenesPorChunk,
    juicio: juicio.data,
    metricas: {
      ...metricas,
      latenciaTotalMs,
    },
  };
}