import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { classify as classifyV1 } from './prompts/classify-v1.js';
import { classify as classifyV3 } from '../src/prompts/classify.prompt.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const casos = JSON.parse(fs.readFileSync(path.join(__dirname, 'golden-dataset.json'), 'utf-8'));

async function evaluarVersion(nombre, classifyFn) {
  const start = Date.now();
  const resultados = [];
  let totalTokens = 0;

  for (const caso of casos) {
    const r = await classifyFn(caso.mensaje);
    const exp = caso.esperado;
    const pred = r.data;

    const matchCat = pred.categoria === exp.categoria;
    const matchUrg = pred.urgencia === exp.urgencia;
    const matchInt = pred.intencion === exp.intencion;

    resultados.push({
      id: caso.id,
      matchCat,
      matchUrg,
      matchInt,
      exacto: matchCat && matchUrg && matchInt,
      pred,
      exp,
    });

    totalTokens += r.usage.total_tokens;
  }

  const totalMs = Date.now() - start;
  const total = resultados.length;

  return {
    nombre,
    exacto: resultados.filter(r => r.exacto).length,
    cat: resultados.filter(r => r.matchCat).length,
    urg: resultados.filter(r => r.matchUrg).length,
    int: resultados.filter(r => r.matchInt).length,
    total,
    tokensTotal: totalTokens,
    tokensPromedio: Math.round(totalTokens / total),
    latenciaPromedio: Math.round(totalMs / total),
    costoAprox: (totalTokens / 1_000_000) * 0.4,
    resultados,
  };
}

async function main() {
  console.log(`\n========== A/B TEST: v1 vs v3 ==========`);
  console.log(`Golden dataset: ${casos.length} casos\n`);

  process.stdout.write('Corriendo v1... ');
  const r1 = await evaluarVersion('v1', classifyV1);
  console.log('✓');

  process.stdout.write('Corriendo v3... ');
  const r3 = await evaluarVersion('v3', classifyV3);
  console.log('✓');

  const pct = (n, t) => `${((n / t) * 100).toFixed(1)}%`;
  const deltaPct = (a, b) => {
    const d = ((b / b) * 100) - ((a / a) * 100);
    return `${d >= 0 ? '+' : ''}${d.toFixed(1)}pp`;
  };
 const deltaNum = (a, b) => {
    const d = b - a;
    const rounded = Math.round(d * 10) / 10;
    return `${rounded >= 0 ? '+' : ''}${rounded}`;
    };

  const t = r1.total;

  console.log('\n========== TABLA COMPARATIVA ==========\n');
  console.log('Métrica            | v1          | v3          | Delta');
  console.log('-------------------|-------------|-------------|----------');
  console.log(`Exacto (3/3)       | ${pct(r1.exacto, t).padEnd(11)} | ${pct(r3.exacto, t).padEnd(11)} | ${deltaNum((r1.exacto/t)*100, (r3.exacto/t)*100)}pp`);
  console.log(`Categoría          | ${pct(r1.cat, t).padEnd(11)} | ${pct(r3.cat, t).padEnd(11)} | ${deltaNum((r1.cat/t)*100, (r3.cat/t)*100)}pp`);
  console.log(`Urgencia           | ${pct(r1.urg, t).padEnd(11)} | ${pct(r3.urg, t).padEnd(11)} | ${deltaNum((r1.urg/t)*100, (r3.urg/t)*100)}pp`);
  console.log(`Intención          | ${pct(r1.int, t).padEnd(11)} | ${pct(r3.int, t).padEnd(11)} | ${deltaNum((r1.int/t)*100, (r3.int/t)*100)}pp`);
  console.log('-------------------|-------------|-------------|----------');
  console.log(`Tokens promedio    | ${String(r1.tokensPromedio).padEnd(11)} | ${String(r3.tokensPromedio).padEnd(11)} | ${deltaNum(r1.tokensPromedio, r3.tokensPromedio)}`);
  console.log(`Latencia promedio  | ${(r1.latenciaPromedio + 'ms').padEnd(11)} | ${(r3.latenciaPromedio + 'ms').padEnd(11)} | ${deltaNum(r1.latenciaPromedio, r3.latenciaPromedio)}ms`);
  const deltaCosto = r3.costoAprox - r1.costoAprox;
const signo = deltaCosto >= 0 ? '+' : '-';
const costoAbs = Math.abs(deltaCosto).toFixed(4);
console.log(`Costo por corrida  | $${r1.costoAprox.toFixed(4).padEnd(10)} | $${r3.costoAprox.toFixed(4).padEnd(10)} | ${signo}$${costoAbs}`);

  console.log('\n========== CASOS CON DIFERENCIA ==========\n');
  for (let i = 0; i < casos.length; i++) {
    const a = r1.resultados[i];
    const b = r3.resultados[i];
    if (a.exacto !== b.exacto) {
      const mejoro = b.exacto && !a.exacto;
      const empeoro = !b.exacto && a.exacto;
      const marca = mejoro ? '📈 MEJORÓ' : empeoro ? '📉 EMPEORÓ' : '=';
      console.log(`[${a.id}] ${marca}`);
      console.log(`      v1: cat=${a.pred.categoria} urg=${a.pred.urgencia} int=${a.pred.intencion}`);
      console.log(`      v3: cat=${b.pred.categoria} urg=${b.pred.urgencia} int=${b.pred.intencion}`);
    }
  }
}

main().catch(err => {
  console.error('\n❌ ERROR FATAL:', err.message);
  process.exit(1);
});