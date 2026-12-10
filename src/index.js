// src/index.js
import { cleanText, chunkText } from './preprocessor.js';
import { runPrompt } from './llmClient.js';
import { extract } from './prompts/extract.prompt.js';
import { classify } from './prompts/classify.prompt.js';
import { analyzeDocument } from './documentAnalyzer.js';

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

async function testAnalyzeDocument() {
  console.log('\n========== TEST 5: ANALYZE DOCUMENT ==========\n');

  const documento = `
    El proyecto Phoenix arrancó oficialmente el 15 de febrero de 2025 con un presupuesto inicial 
    de 120 mil dólares. El objetivo principal es desarrollar una plataforma de gestión de inventario 
    para el sector retail.

    El equipo está formado por 5 personas: Carolina Méndez como Project Manager, Diego Ferrer en 
    el rol de arquitecto de software, Lucía Sosa como desarrolladora frontend, Marcos Rivas como 
    desarrollador backend, y Paula Ortiz como QA. Todos tienen al menos 3 años de experiencia 
    en sus respectivas áreas.

    Durante las primeras dos semanas se completó la fase de descubrimiento. Se realizaron 8 
    entrevistas con clientes potenciales y se identificaron 3 problemas principales: falta de 
    integración con sistemas legacy, procesos manuales de inventario, y reportes poco claros 
    para la toma de decisiones.

    El primer hito está pactado para el 30 de abril de 2025: entrega del MVP con funcionalidad 
    básica de gestión de stock y reportes de inventario en tiempo real. El cliente principal, 
    la cadena RetailMax, ya confirmó su interés en implementar la solución en 12 sucursales 
    durante el segundo semestre del año.

    El presupuesto se distribuye de la siguiente manera: 60 mil dólares en desarrollo, 30 mil 
    en infraestructura cloud, 15 mil en diseño UX/UI, y 15 mil en testing y QA. El equipo 
    tiene previsto entregar la primera versión interna el 15 de abril.
  `;

  const resultado = await analyzeDocument(documento);

  console.log('📄 RESUMEN EJECUTIVO:\n');
  console.log(resultado.resumenEjecutivo);

  console.log('\n📊 CITAS POR CHUNK:\n');
  resultado.resumenesPorChunk.forEach((r, i) => {
    console.log(`[Chunk ${i + 1}] Citas válidas: ${r.citasValidas}/${r.citas.length}`);
    if (r.citasInvalidas.length > 0) {
      console.log(`  ⚠️ INVÁLIDAS: ${r.citasInvalidas.join(' | ')}`);
    }
  });

  console.log('\n⚖️ JUICIO DEL LLM-AS-A-JUDGE:\n');
  console.log(`Fidelidad:    ${resultado.juicio.fidelidad}/5`);
  console.log(`Completitud:  ${resultado.juicio.completitud}/5`);
  console.log(`Claridad:     ${resultado.juicio.claridad}/5`);
  console.log(`Aprobado:     ${resultado.juicio.aprobado ? '✅ SÍ' : '❌ NO'}`);
  console.log(`Justificación: ${resultado.juicio.justificacion}`);
  if (resultado.juicio.problemas.length > 0) {
    console.log('\nProblemas detectados:');
    resultado.juicio.problemas.forEach(p => console.log(`  - ${p}`));
  }

  console.log('\n📈 MÉTRICAS:\n');
  console.log(`Chunks: ${resultado.metricas.chunks}`);
  console.log(`Llamadas de resumen: ${resultado.metricas.llamadasResumen}`);
  console.log(`Citas válidas: ${resultado.metricas.citasValidas}`);
  console.log(`Citas inválidas: ${resultado.metricas.citasInvalidas}`);
  console.log(`Tokens totales: ${resultado.metricas.tokensTotal}`);
  console.log(`Latencia total: ${resultado.metricas.latenciaTotalMs} ms`);
}

// ============================================================
// Ejecutar
// ============================================================
// testPreprocessor();
// testLlm();
// testExtract();
// testClassify();
testAnalyzeDocument().catch((err) => {
  console.error('\n❌ ERROR:', err.message);
  process.exit(1);
});