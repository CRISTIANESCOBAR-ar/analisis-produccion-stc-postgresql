import { calcularCortesKg, clasificarZonaCortes } from './estadistica.mjs';

const desplazar = (fecha, dias) => {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
};

export function ventanaSemanalOE(fechaFin, ahora = new Date()) {
  const hoy = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(ahora);
  const ayer = desplazar(hoy, -1);
  const fin = fechaFin && /^\d{4}-\d{2}-\d{2}$/.test(fechaFin) && fechaFin < ayer ? fechaFin : ayer;
  return { inicio: desplazar(fin, -6), fin };
}

export function construirQueryEvolucionOE(ventana) {
  // La importación conserva las fechas como texto: se aceptan los mismos formatos del explorador.
  const fecha = `CASE
    WHEN btrim(data_producao) ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}' THEN substring(btrim(data_producao) from 1 for 10)::date
    WHEN btrim(data_producao) ~ '^[0-9]{1,2}/[0-9]{1,2}/[0-9]{4}($| )' THEN to_date(split_part(btrim(data_producao), ' ', 1), 'DD/MM/YYYY')
    WHEN btrim(data_producao) ~ '^[0-9]{1,2}/[0-9]{1,2}/[0-9]{2}($| )' THEN to_date(split_part(btrim(data_producao), ' ', 1), 'DD/MM/YY')
    ELSE NULL END`;
  return {
    sql: `WITH registros AS (
      SELECT ${fecha} AS dia, maquina, lado, LTRIM(BTRIM("LOTE PRODUC"), '0') AS lote,
        CASE WHEN btrim("CORT NAT") ~ '^[0-9.,]+$' THEN REPLACE(REPLACE(btrim("CORT NAT"), '.', ''), ',', '.')::numeric END AS cortes,
        CASE WHEN btrim("PROD INFORMADA") ~ '^[0-9.,]+$' THEN REPLACE(REPLACE(btrim("PROD INFORMADA"), '.', ''), ',', '.')::numeric END AS kg
      FROM tb_produccion_oe
    )
    SELECT to_char(dia, 'YYYY-MM-DD') AS fecha, maquina, lado,
      string_agg(DISTINCT lote, ', ' ORDER BY lote) FILTER (WHERE lote <> '') AS lote,
      SUM(cortes) AS cortes_nat, SUM(kg) AS prod_kg
    FROM registros
    WHERE dia BETWEEN $1::date AND $2::date AND kg > 0 AND cortes IS NOT NULL
    GROUP BY dia, maquina, lado ORDER BY dia, maquina, lado`,
    values: [ventana.inicio, ventana.fin]
  };
}

export function analizarEvolucionOE(rows, ventana) {
  const grupos = new Map();
  for (const r of rows) {
    const valor = calcularCortesKg(r.cortes_nat, r.prod_kg);
    if (!r.fecha || r.fecha < ventana.inicio || r.fecha > ventana.fin || valor == null) continue;
    const maquina = String(r.maquina || '').replace(/\D/g, '').slice(-2).padStart(2, '0');
    const lado = String(r.lado || '').trim();
    const key = `${maquina}${lado}`;
    if (!grupos.has(key)) grupos.set(key, { key, maquina, lado, serie: [] });
    grupos.get(key).serie.push({ fecha: r.fecha, lote: r.lote || '',
      cortesNat: Number(r.cortes_nat), produccionKg: Number(r.prod_kg),
      cortesKg: Math.round(valor * 10000) / 10000, ...clasificarZonaCortes(valor) });
  }
  return [...grupos.values()].map(g => {
    const serie = g.serie.sort((a, b) => a.fecha.localeCompare(b.fecha));
    const ultimo = serie.at(-1);
    const anteriores = serie.slice(0, -1);
    const valores = anteriores.map(d => d.cortesKg).sort((a, b) => a - b);
    const mediana = valores.length ? (valores[Math.floor((valores.length - 1) / 2)] + valores[Math.floor(valores.length / 2)]) / 2 : null;
    const pico = anteriores.length >= 3 && ultimo.cortesKg >= mediana * 1.5 && ultimo.cortesKg - mediana >= 0.05;
    const ultimos = serie.slice(-3);
    const creciente = ultimos.length === 3 && ultimos.every((d, i) => !i ||
      (d.fecha === desplazar(ultimos[i - 1].fecha, 1) && d.cortesKg - ultimos[i - 1].cortesKg >= 0.02 - 1e-8)) &&
      ultimo.cortesKg - ultimos[0].cortesKg >= 0.08 - 1e-8;
    const diasAlerta = serie.filter(d => ['roja', 'amarilla'].includes(d.zona));
    let lectura;
    if (creciente) lectura = 'Tendencia creciente en los últimos 3 días consecutivos con producción.';
    else if (['roja', 'amarilla'].includes(ultimo.zona) || pico) {
      if (diasAlerta.length > 1) lectura = `Desvío repetido: cortes elevados en ${diasAlerta.length} de ${serie.length} días con producción.`;
      else if (anteriores.length >= 3) lectura = 'Evento aislado en la semana observada; primer desvío detectado en esta ventana.';
      else lectura = 'Historial insuficiente para distinguir un evento aislado de una tendencia.';
    } else if (diasAlerta.length) lectura = `El último registro volvió por debajo del umbral de alerta; hubo ${diasAlerta.length} días con cortes elevados en la semana.`;
    else lectura = anteriores.length < 3 ? 'Historial insuficiente para evaluar la evolución.' : 'Sin desvíos detectados en la semana observada.';
    if (ultimo.fecha !== ventana.fin) lectura += ` Falta producción informada del ${ventana.fin.split('-').reverse().join('/')}; último dato del ${ultimo.fecha.split('-').reverse().join('/')}.`;
    return { ...g, ...ultimo, serie, diasConDatos: serie.length, diasAlerta: diasAlerta.length,
      medianaPrevia: mediana, pico, creciente, relevante: diasAlerta.length > 0 || pico || creciente, lectura };
  }).sort((a, b) => Number(b.relevante) - Number(a.relevante) || b.cortesKg - a.cortesKg);
}
