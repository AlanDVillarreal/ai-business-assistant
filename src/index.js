// src/index.js
import { cleanText, chunkText } from './preprocessor.js';
import { runPrompt } from './llmClient.js';
import { extract } from './prompts/extract.prompt.js';
import { classify } from './prompts/classify.prompt.js';

// ============================================================
// PARTE 1: Test local del preprocessor (sin tokens)
// ============================================================
function testPreprocessor() {
  console.log('========== PREPROCESSOR ==========\n');
  const sample = `
    Hola   mundo.\r\n\r\n\r\n
    Esto tiene   espacios raros.\u0007

    ${'Lorem ipsum dolor sit amet. '.repeat(200)}
  `;

  const clean = cleanText(sample);
  console.log(`Original: ${sample.length} chars → Clean: ${clean.length} chars`);

  const chunks = chunkText(sample, { targetChars: 400, overlapChars: 80 });
  console.log(`Chunks: ${chunks.length}`);
  chunks.forEach((c, i) => console.log(`  [${i}] len=${c.length}`));
}

// ============================================================
// PARTE 2: Test de runPrompt contra OpenAI (consume tokens)
// ============================================================
async function testLlm() {
  console.log('\n========== TEST 1: TEXTO LIBRE ==========\n');

  const r1 = await runPrompt(
    'Responde en una sola frase: ¿cuál es la capital de Francia?',
    { system: 'Eres un asistente conciso. Respondes en español.' }
  );

  console.log('Respuesta:', r1.text);
  console.log('Tokens:', r1.usage.total_tokens);
  console.log('Latencia:', r1.latencyMs, 'ms');
  console.log('Intentos:', r1.attempts);

  console.log('\n========== TEST 2: JSON VALIDADO ==========\n');

  const schema = {
    type: 'object',
    properties: {
      nombre: { type: 'string' },
      edad: { type: 'integer', minimum: 0 },
      ciudad: { type: 'string' },
    },
    required: ['nombre', 'edad', 'ciudad'],
    additionalProperties: false,
  };

  const r2 = await runPrompt(
    'Extrae los datos de esta persona: "Juan Pérez tiene 35 años y vive en Buenos Aires."',
    {
      system: 'Extraes datos personales a JSON estructurado.',
      jsonSchema: schema,
      schemaName: 'Persona',
    }
  );

  console.log('JSON validado:', JSON.stringify(r2.json, null, 2));
  console.log('Tokens:', r2.usage.total_tokens);
  console.log('Latencia:', r2.latencyMs, 'ms');
  console.log('Intentos:', r2.attempts);
}

// ============================================================
// PARTE 3: Test de extract (minuta → JSON)
// ============================================================
async function testExtract() {
  console.log('\n========== TEST 3: EXTRACT ==========\n');

  const minuta = `
    Che, ayer nos juntamos con Laura y Martín para revisar el tema del presupuesto Q1.
    Quedamos en que Laura manda los números actualizados el viernes 15.
    Martín se encarga de hablar con el proveedor antes del lunes.
    Hay que definir también si contratamos a alguien más para el equipo de datos — lo vemos la próxima.
  `;

  const r = await extract(minuta);
  console.log('Datos extraídos:');
  console.log(JSON.stringify(r.data, null, 2));
  console.log('\nTokens:', r.usage.total_tokens);
  console.log('Latencia:', r.latencyMs, 'ms');
  console.log('Intentos:', r.attempts);
}

// ============================================================
// PARTE 4: Test de classify (mensaje → categoría)
// ============================================================
async function testClassify() {
  console.log('\n========== TEST 4: CLASSIFY ==========\n');

  const mensajes = [
    "Hola, ayer intenté entrar al sistema y me dice 'usuario bloqueado'. Llevo 2 días sin poder trabajar. ¿Me pueden ayudar?",
    "Buenas, quería saber si tienen plan enterprise y cuánto sale por mes para 50 usuarios.",
    "Me llegó la factura con un cargo que no reconozco. Necesito una explicación antes de pagar.",
  ];

  for (let i = 0; i < mensajes.length; i++) {
    const msg = mensajes[i];
    console.log(`\n--- Mensaje ${i + 1}: "${msg.slice(0, 60)}..." ---`);
    const r = await classify(msg);
    console.log('Resultado:', JSON.stringify(r.data, null, 2));
    console.log(`[${r.attempts} intento(s) | ${r.latencyMs}ms | ${r.usage.total_tokens} tokens]`);
  }
}

// ============================================================
// Ejecutar
// ============================================================
// testPreprocessor();
// testLlm();
// testExtract();
testClassify().catch((err) => {
  console.error('\n❌ ERROR:', err.message);
  process.exit(1);
});