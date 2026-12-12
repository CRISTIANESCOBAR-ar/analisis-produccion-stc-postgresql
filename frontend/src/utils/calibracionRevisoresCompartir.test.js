import { describe, it, expect } from 'vitest';
import { analisisParaWhatsApp } from './calibracionRevisoresCompartir.js';

describe('Análisis de revisores para WhatsApp', () => {
  it('conserva emojis, convierte negritas y separa viñetas para el celular', () => {
    const text = analisisParaWhatsApp('### 📌 Resumen\n\n- **Ana**: 8 puntos.\n- ✅ Alineada.\n\n### ✅ Acciones\n\n1. Revisar **lotes**.', '2026-10-08');
    expect(text).toContain('📅 08/10/2026');
    expect(text).toContain('*📌 Resumen*');
    expect(text).toContain('• *Ana*: 8 puntos.\n• ✅ Alineada.');
    expect(text).toContain('1. Revisar *lotes*.');
    expect(text).not.toContain('**');
    expect(text).not.toContain('###');
  });

  it('mantiene los datos al convertir tablas y omite etiquetas HTML', () => {
    const text = analisisParaWhatsApp('| Revisor | Puntos |\n| --- | --- |\n| Ana | 8 |\n\nTexto <b>importante</b> &amp; claro.', '');
    expect(text).toContain('Ana · 8');
    expect(text).toContain('Texto importante & claro.');
    expect(text).not.toContain('<b>');
  });
});
