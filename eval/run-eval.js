import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { classify } from '../src/prompts/classify.prompt.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const datasetPath = path.join(__dirname, 'golden-dataset.json');
const casos = JSON.parse(fs.readFileSync(datasetPath, 'utf-8'));

async function runEval() {
  console.log(`\n========== EVAL: ${casos.length} CASOS ==========\n`);

  const resultados = [];
  let totalTokens = 0;
  const startAll = Date.now();

  for (const caso of casos) {
    process.stdout.write(`[${caso.id}] `);
    try {
      const r = await classify(caso.mensaje);
      const pred = r.data;
      const exp = caso.esperado;

      const matchCat = pred.categoria === exp.categoria;
      const matchUrg = pred.urgencia === exp.urgencia;
      const matchInt = pred.intencion === exp.intencion;

      resultados.push({
        id: caso.id,
        match: { categoria: matchCat, urgencia: matchUrg, intencion: matchInt },
        pred,
        exp,
        tokens: r.usage.total_tokens,
      });

      totalTokens += r.usage.total_tokens;

      const icono = matchCat && matchUrg && matchInt ? '✅' : '❌';
      console.log(`${icono} cat=${pred.categoria} urg=${pred.urgencia} int=${pred.intencion}`);
    } catch (err) {
      console.log(`💥 ERROR: ${err.message}`);
      resultados.push({ id: caso.id, error: err.message });
    }
  }

  const totalMs = Date.now() - startAll;

  // ---- Resumen ----
  console.log('\n========== RESUMEN ==========');

  const validos = resultados.filter(r => !r.error);
  const total = validos.length;

  const aciertos = {
    categoria: validos.filter(r => r.match.categoria).length,
    urgencia: validos.filter(r => r.match.urgencia).length,
    intencion: validos.filter(r => r.match.intencion).length,
    exacto: validos.filter(r => r.match.categoria && r.match.urgencia && r.match.intencion).length,
  };

  const pct = (n) => `${((n / total) * 100).toFixed(1)}%`;

  console.log(`\nAciertos sobre ${total} casos:`);
  console.log(`  Categoría:  ${aciertos.categoria}/${total}  (${pct(aciertos.categoria)})`);
  console.log(`  Urgencia:   ${aciertos.urgencia}/${total}  (${pct(aciertos.urgencia)})`);
  console.log(`  Intención:  ${aciertos.intencion}/${total}  (${pct(aciertos.intencion)})`);
  console.log(`  Exacto (3/3): ${aciertos.exacto}/${total}  (${pct(aciertos.exacto)})`);

  // ---- Errores detallados ----
  const fallos = validos.filter(r => !(r.match.categoria && r.match.urgencia && r.match.intencion));
  if (fallos.length > 0) {
    console.log('\n========== CASOS FALLIDOS ==========');
    for (const f of fallos) {
      console.log(`\n[${f.id}]`);
      if (!f.match.categoria) console.log(`  cat: esperaba "${f.exp.categoria}", obtuvo "${f.pred.categoria}"`);
      if (!f.match.urgencia) console.log(`  urg: esperaba "${f.exp.urgencia}", obtuvo "${f.pred.urgencia}"`);
      if (!f.match.intencion) console.log(`  int: esperaba "${f.exp.intencion}", obtuvo "${f.pred.intencion}"`);
    }
  }

  // ---- Costos ----
  console.log('\n========== MÉTRICAS DE COSTO ==========');
  console.log(`Tokens totales: ${totalTokens}`);
  console.log(`Tiempo total:   ${(totalMs / 1000).toFixed(1)} s`);
  console.log(`Latencia media: ${(totalMs / total).toFixed(0)} ms/caso`);
  console.log(`Costo aprox:    $${((totalTokens / 1_000_000) * 0.4).toFixed(6)} USD`);
}

runEval().catch(err => {
  console.error('\n❌ ERROR FATAL:', err.message);
  process.exit(1);
});