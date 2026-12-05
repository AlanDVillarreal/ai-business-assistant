// src/index.js
import { cleanText, chunkText } from './preprocessor.js';

const sample = `
  Hola   mundo.\r\n\r\n\r\n
  Esto tiene   espacios raros.\u0007

  ${'Lorem ipsum dolor sit amet. '.repeat(200)}
`;

console.log('Original length:', sample.length);

const clean = cleanText(sample);
console.log('Clean length:', clean.length);
console.log('\n--- CLEAN PREVIEW (primeros 200 chars) ---');
console.log(clean.slice(0, 200) + '...');

const chunks = chunkText(sample, { targetChars: 400, overlapChars: 80 });
console.log(`\nChunks: ${chunks.length}`);
chunks.forEach((c, i) => {
  console.log(`\n[Chunk ${i}] len=${c.length}`);
  console.log(c.slice(0, 100) + '...');
});