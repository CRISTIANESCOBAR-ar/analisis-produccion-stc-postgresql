import express from 'express';
import { createHash } from 'node:crypto';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { 
  construirQueryRevisores,
  construirQueryRankingMetros,
  procesarResultadosRanking,
  construirQueryIA,
  procesarResultadosIA
} from '../services/calibracionRevisoresService.js';

export default function(query) {
  const router = express.Router();
  const pendingAnalyses = new Map();

  /**
   * GET /api/produccion/calibracion-revisores/revisores
   */
  router.get('/calibracion-revisores/revisores', async (req, res) => {
    try {
      const { sql, values } = construirQueryRevisores();
      const result = await query(sql, values, 'lista-revisores');
      
      res.json({
        success: true,
        data: result.rows.map(r => r.revisor)
      });
    } catch (error) {
      console.error('Error en /api/produccion/calibracion-revisores/revisores:', error);
      res.status(500).json({
        success: false,
        error: error.message || 'Error interno'
      });
    }
  });

  /**
   * POST /api/produccion/calibracion-revisores/ranking
   */
  router.post('/calibracion-revisores/ranking', async (req, res) => {
    try {
      const { fecha, revisores = [] } = req.body;

      if (!fecha || revisores.length === 0) {
        return res.json({ success: true, data: { mes: [], dia: [] } });
      }

      // Query Mes
      const qMes = construirQueryRankingMetros({ fecha, tipo: 'mes' });
      const resMes = await query(qMes.sql, qMes.values, 'ranking-mes');
      const dataMes = procesarResultadosRanking(resMes.rows, revisores);

      // Query Dia
      const qDia = construirQueryRankingMetros({ fecha, tipo: 'dia' });
      const resDia = await query(qDia.sql, qDia.values, 'ranking-dia');
      const dataDia = procesarResultadosRanking(resDia.rows, revisores);

      res.json({
        success: true,
        data: {
          mes: dataMes,
          dia: dataDia
        }
      });
    } catch (error) {
      console.error('Error en /api/produccion/calibracion-revisores/ranking:', error);
      res.status(500).json({
        success: false,
        error: error.message || 'Error interno'
      });
    }
  });

  /**
   * POST /api/produccion/calibracion-revisores/revision-cq-ia
   */
  router.post('/calibracion-revisores/revision-cq-ia', async (req, res) => {
    try {
      const { rankingData, fecha, revisores = [], force = false, cacheOnly = false } = req.body;

      if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha || '') || !Array.isArray(revisores) || !revisores.length || revisores.some(r => typeof r !== 'string')) {
        return res.status(400).json({ success: false, error: 'Indique la fecha y los revisores de la consulta.' });
      }
      const origen = 'Calibración Revisores';
      const seleccion = [...new Set(revisores)].sort();
      const lotes = JSON.stringify(seleccion);
      const cacheKey = createHash('sha256').update(JSON.stringify({ origen, fecha, revisores: seleccion })).digest('hex');
      // Serializar solicitudes iguales en este servidor para evitar llamadas duplicadas.
      while (pendingAnalyses.has(cacheKey)) await pendingAnalyses.get(cacheKey);
      let release;
      const pending = new Promise(resolve => { release = resolve; });
      pendingAnalyses.set(cacheKey, pending);
      const unlock = () => { if (pendingAnalyses.get(cacheKey) === pending) pendingAnalyses.delete(cacheKey); release(); };
      res.once('finish', unlock);
      res.once('close', unlock);
      if (force !== true) {
        let cached;
        try {
          const hit = await query('SELECT narrativa, modelo_usado, token_info, created_at FROM tb_narrativa_cache WHERE cache_key = $1 AND origen = $2', [cacheKey, origen], 'revisores-ia-cache');
          cached = hit.rows[0];
        } catch {
          return res.status(503).json({ success: false, error: 'No se pudo consultar el análisis guardado. No se consumieron tokens; intente nuevamente.' });
        }
        if (cached?.narrativa) {
          try {
            await query('UPDATE tb_narrativa_cache SET hits = hits + 1, last_hit_at = NOW() WHERE cache_key = $1 AND origen = $2', [cacheKey, origen], 'revisores-ia-hit');
            await query(`INSERT INTO tb_narrativa_log (lotes, fecha_corte, formato, idioma, modelo, fuente, desde_cache, origen) VALUES ($1,$2,'markdown','es',$3,'cache',TRUE,$4)`, [lotes, fecha, cached.modelo_usado, origen], 'revisores-ia-log-cache');
          } catch (err) { console.warn('No se pudo registrar el uso del análisis guardado:', err.code); }
          return res.json({ success: true, insight: cached.narrativa, fuente: 'cache', modelo: cached.modelo_usado, generadoEn: cached.created_at, guardado: true });
        }
      }
      if (cacheOnly === true) return res.json({ success: true, insight: null, fuente: null });

      if (!rankingData || (!rankingData.mes?.length && !rankingData.dia?.length)) {
         return res.json({ success: true, insight: 'No hay datos en el periodo seleccionado para evaluar.' });
      }

      // 2. Invocar Gemini
      const apiKey = process.env.GOOGLE_API_KEY;
      if (!apiKey) {
        return res.status(503).json({ success: false, error: 'La Auditoría IA no está configurada en el servidor (GOOGLE_API_KEY).' });
      }

      const modelName = req.body.model || process.env.GEMINI_CALIBRACION_MODEL || 'gemini-2.5-flash';
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ model: modelName });

      const prompt = `Actúa como un supervisor de calidad textil. Analiza este JSON que contiene el "Ranking de Revisores" (desempeño de inspección de tela). 
El JSON incluye dos tablas: "mes" (acumulado mensual) y "dia" (desempeño del día actual seleccionado).

Métricas:
- metros_totales: cantidad de tela revisada.
- pts_100m: severidad/puntos marcados cada 100m2.
- pct_sin_defecto: porcentaje de piezas de 1ra calidad sin defectos.
- metros_repro: metros reprocesados.

Tu objetivo es escribir un comentario gerencial directo y conciso. Señala si algún revisor está fuera de parámetro HOY respecto a su propio promedio del MES (por ejemplo, si hoy está siendo muy laxo o muy estricto en comparación a su tendencia mensual). Si todos están alineados, indícalo.

Devuelve tu análisis en Markdown, pensado para leer en un celular y compartir por WhatsApp:
- Usa tres encabezados: "### 📌 Resumen", "### 🔎 Hallazgos" y "### ✅ Acciones".
- Escribe párrafos cortos y viñetas con guion, una idea por viñeta.
- Resalta con **negritas** los revisores, las métricas y las cifras importantes.
- Usa emojis con moderación: ⚠️ para desvíos que requieren revisar, ✅ para alineación.
- Máximo 220 palabras. No uses tablas, HTML ni bloques de código.
- Compara únicamente revisores con datos en ambos períodos. No inventes umbrales ni datos.
- Las diferencias pueden depender del tejido o de la producción: plantea la laxitud o severidad como hipótesis a verificar, no como una conclusión sobre el revisor.

DATOS:
${JSON.stringify(rankingData, null, 2)}`;

      const apiResult = await model.generateContent(prompt);
      const text = apiResult.response.text();
      if (!text.trim()) throw new Error('Análisis vacío');
      const usage = apiResult.response.usageMetadata || {};
      const tokenInfo = { tokensEntrada: usage.promptTokenCount || 0, tokensSalida: usage.candidatesTokenCount || 0, tokensTotal: usage.totalTokenCount || 0 };
      const generadoEn = new Date().toISOString();
      let guardado = false;
      try {
        await query(`INSERT INTO tb_narrativa_cache (cache_key,lotes,fecha,formato,modelo,data_hash,narrativa,json_analisis_ia,modelo_usado,token_info,origen)
          VALUES ($1,$2,$3,'markdown',$4,$5,$6,$7,$4,$8,$9)
          ON CONFLICT (cache_key) DO UPDATE SET narrativa=EXCLUDED.narrativa,json_analisis_ia=EXCLUDED.json_analisis_ia,modelo=EXCLUDED.modelo,modelo_usado=EXCLUDED.modelo_usado,data_hash=EXCLUDED.data_hash,token_info=EXCLUDED.token_info,created_at=NOW(),last_hit_at=NOW(),hits=0`,
          [cacheKey, lotes, fecha, modelName, createHash('sha256').update(JSON.stringify(rankingData)).digest('hex'), text, JSON.stringify({ fecha, revisores: seleccion, rankingData }), JSON.stringify(tokenInfo), origen], 'revisores-ia-guardar');
        guardado = true;
      } catch (err) { console.warn('No se pudo guardar el análisis de revisores:', err.code); }
      try {
        await query(`INSERT INTO tb_narrativa_log (lotes,fecha_corte,formato,idioma,modelo,tokens_entrada,tokens_salida,tokens_total,fuente,desde_cache,origen) VALUES ($1,$2,'markdown','es',$3,$4,$5,$6,'gemini',FALSE,$7)`, [lotes, fecha, modelName, tokenInfo.tokensEntrada, tokenInfo.tokensSalida, tokenInfo.tokensTotal, origen], 'revisores-ia-log');
      } catch (err) { console.warn('No se pudo registrar el consumo de IA:', err.code); }
      res.json({ success: true, insight: text, fuente: 'gemini', modelo: modelName, generadoEn, guardado, tokenInfo });
    } catch (error) {
      console.error('Error en /api/produccion/calibracion-revisores/revision-cq-ia:', error);
      const providerStatus = Number(error.status);
      const status = providerStatus === 429 ? 429 : 502;
      let message = 'No se pudo completar la Auditoría IA. Intente nuevamente.';
      if (providerStatus === 404) message = 'El modelo de Auditoría IA no está disponible. Revise GEMINI_CALIBRACION_MODEL en el servidor.';
      else if (providerStatus === 429) message = 'Se alcanzó el límite de solicitudes o la cuota de Auditoría IA. Intente más tarde.';
      else if (providerStatus === 400 || providerStatus === 401 || providerStatus === 403) message = 'El proveedor de IA rechazó la solicitud. Revise la clave y los permisos de Gemini en el servidor.';
      res.status(status).json({
        success: false,
        error: message
      });
    }
  });

  return router;
}
