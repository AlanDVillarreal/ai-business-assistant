// generar-readme.js
// Lee readme-source.json y genera README.md sin copy-paste de Markdown.
import fs from 'fs';

const src = JSON.parse(fs.readFileSync('readme-source.json', 'utf-8'));

const lineas = [];

// Título + descripción + autor
lineas.push(`# ${src.titulo}`, '');
lineas.push(src.descripcion, '');
lineas.push(`**Autor:** ${src.autor}`, '');
lineas.push('---', '');

// Secciones
for (const sec of src.secciones) {
  lineas.push(`## ${sec.titulo}`, '');

  if (sec.tipo === 'tabla') {
    lineas.push(`| ${sec.headers.join(' | ')} |`);
    lineas.push(`|${sec.headers.map(() => '---').join('|')}|`);
    for (const fila of sec.filas) lineas.push(`| ${fila.join(' | ')} |`);
    lineas.push('');
  }

  if (sec.tipo === 'codigo') {
    lineas.push('```' + (sec.lenguaje || ''));
    lineas.push(sec.contenido);
    lineas.push('```', '');
  }

  if (sec.tipo === 'pasos') {
    for (const p of sec.pasos) {
      lineas.push(`### ${p.titulo}`, '');
      lineas.push('```' + (p.lenguaje || ''));
      lineas.push(p.codigo);
      lineas.push('```', '');
    }
  }

  if (sec.tipo === 'lista') {
    for (const item of sec.items) lineas.push(`- ${item}`);
    lineas.push('');
  }

  if (sec.tipo === 'lista_numerada') {
    sec.items.forEach((item, i) => {
      lineas.push(`${i + 1}. **${item.titulo}**`, '');
      lineas.push(item.contenido, '');
    });
  }

  if (sec.tipo === 'parrafo') {
    lineas.push(sec.contenido, '');
  }

  if (sec.tipo === 'mixto') {
    for (const sub of sec.subtitulos) {
      if (sub.titulo) lineas.push(`### ${sub.titulo}`, '');

      if (sub.tipo === 'tabla') {
        lineas.push(`| ${sub.headers.join(' | ')} |`);
        lineas.push(`|${sub.headers.map(() => '---').join('|')}|`);
        for (const fila of sub.filas) lineas.push(`| ${fila.join(' | ')} |`);
        lineas.push('');
      } else if (sub.tipo === 'parrafo') {
        lineas.push(sub.contenido, '');
      } else if (sub.tipo === 'lista') {
        for (const item of sub.items) lineas.push(`- ${item}`);
        lineas.push('');
      }
    }
  }

  lineas.push('---', '');
}

fs.writeFileSync('README.md', lineas.join('\n'), 'utf-8');
console.log('✅ README.md generado correctamente');