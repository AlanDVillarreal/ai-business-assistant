/**
 * Limpia y normaliza un texto para reducir tokens y mejorar la señal.
 * - Normaliza CRLF -> LF
 * - Elimina caracteres de control
 * - Colapsa espacios/tabs repetidos
 * - Reduce 3+ saltos de línea a 2
 * - Recorta extremos
 */
export function cleanText(raw) {
  if (typeof raw !== 'string') {
    throw new TypeError('cleanText: se esperaba un string');
  }
  return raw
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Parte un párrafo que excede maxLen por oraciones.
 * Si una oración sola sigue excediendo, la corta a lo bruto.
 */
function splitLongParagraph(paragraph, maxLen) {
  const sentences = paragraph.split(/(?<=[.!?])\s+/);
  const pieces = [];
  let buf = '';

  for (const s of sentences) {
    if (s.length > maxLen) {
      if (buf) { pieces.push(buf); buf = ''; }
      for (let i = 0; i < s.length; i += maxLen) {
        pieces.push(s.slice(i, i + maxLen));
      }
    } else {
      const candidate = buf ? buf + ' ' + s : s;
      if (candidate.length > maxLen) {
        pieces.push(buf);
        buf = s;
      } else {
        buf = candidate;
      }
    }
  }
  if (buf) pieces.push(buf);
  return pieces;
}

/**
 * Divide un texto en chunks con solapamiento.
 * Agrupa párrafos hasta `targetChars` y agrega
 * `overlapChars` del chunk anterior al inicio del siguiente.
 * Párrafos que solos exceden `targetChars` se subdividen por oraciones.
 */
export function chunkText(text, { targetChars = 1200, overlapChars = 200 } = {}) {
  if (overlapChars >= targetChars) {
    throw new Error('overlapChars debe ser menor que targetChars');
  }

  const clean = cleanText(text);
  if (clean.length <= targetChars) return [clean];

  const paragraphs = clean.split(/\n\n+/);
  const chunks = [];
  let buffer = '';

  const flush = () => {
    if (buffer) chunks.push(buffer.trim());
    buffer = '';
  };

  for (const p of paragraphs) {
    const subs = p.length > targetChars ? splitLongParagraph(p, targetChars) : [p];
    for (const sub of subs) {
      const candidate = buffer ? buffer + '\n\n' + sub : sub;
      if (candidate.length > targetChars) {
        flush();
        buffer = sub;
      } else {
        buffer = candidate;
      }
    }
  }
  flush();

  if (overlapChars > 0) {
    const original = [...chunks];
    for (let i = 1; i < chunks.length; i++) {
      const tail = original[i - 1].slice(-overlapChars);
      chunks[i] = tail + '\n' + chunks[i];
    }
  }

  return chunks;
}