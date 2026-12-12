// Canvas 2D evita capturas SVG/foreignObject vacías en ciertos navegadores.
export async function renderizarInformeRevisores(root, { fecha, revisores }) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('El navegador no pudo crear la imagen.');
  const width = 1200;
  const commands = [];
  const font = (bold = false, size = 13) => `${bold ? '600' : '400'} ${size}px Arial, "Segoe UI Emoji", sans-serif`;
  function wrap(value, available, bold = false, size = 13) {
    ctx.font = font(bold, size);
    const lines = [];
    let line = '';
    for (const word of String(value || '').split(/\s+/)) {
      if (line && ctx.measureText(`${line} ${word}`).width > available) { lines.push(line); line = ''; }
      // Cortar identificadores largos para que ninguna columna tape a otra.
      for (const char of `${line ? ' ' : ''}${word}`) {
        if (line && ctx.measureText(line + char).width > available) { lines.push(line); line = ''; }
        line += char;
      }
    }
    if (line) lines.push(line);
    return lines.length ? lines : [''];
  }
  const rect = (x, y, w, h, color) => commands.push({ type: 'rect', x, y, w, h, color });
  const text = (value, x, y, bold = false, size = 13, color = '#334155', align = 'left') => commands.push({ type: 'text', value, x, y, bold, size, color, align });
  rect(16, 16, 1168, 76, '#ffffff');
  text('Ranking de Revisores', 32, 44, true, 20, '#1e293b');
  text(`Fecha: ${fecha.split('-').reverse().join('/')}`, 32, 67);
  let y = 92;
  for (const line of wrap(`Revisores: ${revisores.join(', ')}`, 1136)) { text(line, 32, y - 4); y += 18; }
  y += 12;
  const kpis = root.querySelector('.tabular-nums:not(table)');
  if (kpis) {
    const values = [...kpis.querySelectorAll('.items-baseline')].map(el => el.textContent.trim().replace(/\s+/g, ' '));
    const lines = wrap(values.join('     ·     '), 1136, true);
    rect(16, y, 1168, lines.length * 20 + 16, '#ffffff');
    lines.forEach((line, i) => text(line, 32, y + 24 + i * 20, true));
    y += lines.length * 20 + 28;
  }
  const top = y;
  const ends = [...root.querySelectorAll('.ranking-table')].map((table, tableIndex) => {
    const x = 16 + tableIndex * 590;
    const tableWidth = 578;
    let rowY = top;
    rect(x, rowY, tableWidth, 34, '#ffffff');
    text(tableIndex === 0 ? 'Mes' : 'Día', x + 12, rowY + 23, true, 14);
    rowY += 34;
    const widths = [34, 123, 91, 91, 87, 84, 68];
    for (const row of table.rows) {
      const header = row.parentElement.tagName === 'THEAD';
      const total = row.cells[0]?.colSpan === 2;
      let column = 0;
      const cells = [...row.cells].map(cell => {
        const col = column;
        const cellWidth = widths.slice(column, column + cell.colSpan).reduce((a, b) => a + b, 0);
        column += cell.colSpan;
        const bold = header || total || col === 1 || col === 3;
        return { col, width: cellWidth, bold, lines: wrap(cell.textContent.trim(), cellWidth - 14, bold, header ? 11 : 13), warning: !!cell.querySelector('.bg-yellow-100') };
      });
      const height = Math.max(...cells.map(cell => cell.lines.length), 1) * 18 + 12;
      rect(x, rowY, tableWidth, height, header || total ? '#f8fafc' : '#ffffff');
      rect(x, rowY + height - 1, tableWidth, 1, '#e2e8f0');
      let cellX = x;
      for (const cell of cells) {
        const right = cell.col >= 2 || total;
        if (cell.warning) rect(cellX + 3, rowY + 4, cell.width - 6, height - 8, '#fef9c3');
        cell.lines.forEach((line, i) => text(line, right ? cellX + cell.width - 7 : cellX + 7, rowY + 20 + i * 18, cell.bold, header ? 11 : 13, cell.warning ? '#a16207' : '#334155', right ? 'right' : 'left'));
        cellX += cell.width;
      }
      rowY += height;
    }
    return rowY;
  });
  y = Math.max(top, ...ends) + 16;
  const analysis = root.querySelector('.ia-comment');
  if (analysis) {
    const start = y;
    const contentCommands = commands.length;
    text('📋 Análisis de revisores', 32, y + 24, true, 16);
    y += 42;
    const blocks = analysis.querySelectorAll('h1,h2,h3,h4,p,li');
    for (const block of blocks) {
      if (block.tagName === 'P' && block.closest('li')) continue;
      const heading = /^H[1-4]$/.test(block.tagName);
      const runs = [];
      function visit(node, bold = heading) {
        if (node.nodeType === 3) runs.push({ value: node.textContent, bold });
        else if (node.nodeType === 1) [...node.childNodes].forEach(child => visit(child, bold || ['STRONG', 'B'].includes(node.tagName)));
      }
      if (block.tagName === 'LI') runs.push({ value: '• ', bold: false });
      visit(block);
      let px = 32;
      y += heading ? 10 : 4;
      for (const run of runs) {
        ctx.font = font(run.bold, heading ? 15 : 14);
        for (const word of run.value.split(/(\s+)/).filter(Boolean)) {
          const measured = ctx.measureText(word).width;
          if (px + measured > 1160) { y += 22; px = 32; }
          text(word, px, y + 16, run.bold, heading ? 15 : 14);
          px += measured;
        }
      }
      y += 28;
    }
    if (!blocks.length) for (const line of wrap(analysis.textContent, 1136)) { text(line, 32, y + 16); y += 22; }
    commands.splice(contentCommands, 0, { type: 'rect', x: 16, y: start, w: 1168, h: y - start + 12, color: '#ffffff' });
    y += 12;
  }
  const scale = Math.min(2, 16000 / (y + 16));
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil((y + 16) * scale);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, width, y + 16);
  for (const command of commands) {
    ctx.fillStyle = command.color;
    if (command.type === 'rect') ctx.fillRect(command.x, command.y, command.w, command.h);
    else { ctx.font = font(command.bold, command.size); ctx.textAlign = command.align; ctx.fillText(command.value, command.x, command.y); }
  }
  // Comprobar píxeles del título, no solamente que el archivo tenga bytes.
  const pixels = ctx.getImageData(0, 0, canvas.width, Math.ceil(90 * scale)).data;
  let ink = false;
  for (let i = 0; i < pixels.length; i += 4) if (pixels[i] < 120 && pixels[i + 1] < 120 && pixels[i + 2] < 120 && pixels[i + 3] > 0) { ink = true; break; }
  if (!ink) throw new Error('La imagen está vacía. No se copió al portapapeles.');
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob?.size ? resolve(blob) : reject(new Error('No se pudo generar el PNG.')), 'image/png'));
}
