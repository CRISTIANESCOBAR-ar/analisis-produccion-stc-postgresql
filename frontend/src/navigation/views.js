// Catálogo del menú compartido con el buscador de vistas.
export const navigationGroups = [
  {
    id: 'planta',
    label: 'Informe de Planta',
    links: [{ to: '/parte-planta', label: 'Parte diario de planta' }, { to: '/informe-planta', label: 'Fibra y Blendomat' }],
  },
  {
    id: 'lab',
    label: 'Laboratorio Hilandería',
    links: [
      { to: '/resumen', label: 'Resumen Ensayos' },
      { to: '/resumen-cardas', label: 'Resumen Cardas' },
      { to: '/matriz-control-uster', label: 'Matriz de Control Uster' },
      { to: '/resumen-semanal-hilanderia', label: 'Resumen Semanal' },
      { to: '/analisis-calidad-fibra', label: 'Análisis Calidad Fibra' },
      { to: '/golden-batch', label: 'Golden Batch (OEE)' },
      { to: '/informe-auditoria-lote', label: 'Informe Auditoría Lote' },
      { to: '/resumen-diario', label: 'Resumen Diario' },
      { to: '/stats', label: 'Gráficos' },
      // Benninger moved to INDIGO group
    ],
  },
  {
    id: 'produccion',
    label: 'Producción',
    links: [
      { to: '/articulos-desarrollos', label: 'Artículos y desarrollos' },
      { to: '/trazabilidad-causa-raiz', label: 'Trazabilidad Causa Raíz' },
      { to: '/partidas-por-telar', label: 'Partidas por telar' },
      { to: '/telares-a-revisar', label: 'Telares a revisar' },
      { to: '/caida-telares', label: 'Caída de Telares' },
      { to: '/hilanderia-a-revisar', label: 'Hilandería a revisar' },
      { to: '/informe-diario', label: 'Informe STC Diario' },
      { to: '/velocidad-maquina', label: 'Velocidad Máquina' },
      { to: '/balance-trazabilidad', label: 'Balance Trazabilidad' },
    ],
  },
  // Inventarios oculto — Materia Prima será mostrada desde otra App
  { sep: 'sep1' },
  {
    id: 'calidad',
    label: 'Control de Calidad',
    links: [
      { to: '/stock-piezas', label: 'Stock · Cabina de tonos' },
      { to: '/calibracion-revisores', label: 'Calibración Revisores' },
      { to: '/spot-check', label: 'Spot Check' },
      { to: '/revision-cq', label: 'Metros por Revisor' },
      { to: '/informe-gerencial-revision', label: 'Informe gerencial de Revisión' },
      { to: '/meta-por-revisor', label: 'Meta por Revisor' },
      { to: '/desempeno-revisores', label: 'Desempeño Revisores' },
      { to: '/analisis-mesa-test', label: 'Mesa de Test' },
      { to: '/calidad-sectores', label: 'Metros por Sector' },
      { to: '/consulta-calidad-partida', label: 'Consulta Partida' },
      { to: '/partida-tejeduria', label: 'Partida en Producción' },
      { to: '/pts-tejeduria', label: 'Pts por Partida' },
      { to: '/defecto-tejeduria', label: 'Defecto → Partidas' },
      { to: '/pontos-por-rolada', label: 'PONTOS por Rolada' },
      { to: '/heatmap-tejeduria', label: 'Mapa Calor Telares' },
      { to: '/performance-revisores', label: 'Performance Mensual' },
      { to: '/analisis-eficiencia-calidad', label: 'Eficiencia vs Calidad' },
      { to: '/analisis-patrones-teje', label: 'Análisis Patrones (IA)' },
      { to: '/relato-ia-teje', label: 'Relato IA (Tejeduría)' },
    ],
  },
  {
    id: 'indigo',
    label: 'ÍNDIGO',
    links: [
      { to: '/residuos-indigo-tejeduria', label: 'Residuos INDIGO y TEJEDURIA' },
      { to: '/analisis-residuos-indigo', label: 'Análisis Residuos Índigo' },
      { to: '/consulta-rolada-indigo', label: 'Consulta ROLADA ÍNDIGO' },
      { to: '/informe-produccion-indigo', label: 'ROLADAS del Mes' },
      { to: '/verificacion-partidas-rolada', label: 'Verificación Partidas Rolada' },
      { to: '/auditoria-rtf-secuencia', label: 'Auditoría RTF Secuencia' },
      { to: '/benninger-rtf', label: 'Benninger RTF' },
      { to: '/benninger-impacto', label: 'Benninger Impacto Hilo' },
      { to: '/seguimiento-roladas', label: 'Seguimiento de Roladas' },
      { to: '/seguimiento-roladas-fibra', label: 'Seguimiento Roladas + Fibra' },
      { to: '/grafico-metricas-diarias', label: 'Gráfico Métricas Diarias' },
    ],
  },
  { sep: 'sep2' },
  {
    id: 'config',
    label: 'Configuración',
    links: [
      { to: '/import-control', label: 'Importar Datos' },
      { to: '/database-explorer', label: 'Explorador DB' },
    ],
  },
]

// Los enlaces planos siguen siendo el catálogo de rutas para búsqueda y títulos.
// El menú presenta los mismos enlaces agrupados por tarea.
const qualitySections = [
  ['Revisión', ['/informe-gerencial-revision', '/revision-cq', '/desempeno-revisores', '/meta-por-revisor', '/performance-revisores']],
  ['Auditoría', ['/spot-check', '/calibracion-revisores']],
  ['Mesa de Test', ['/analisis-mesa-test']],
  ['Calidad por sector', ['/calidad-sectores']],
  ['Partidas', ['/consulta-calidad-partida', '/partida-tejeduria']],
  ['Defectos', ['/pts-tejeduria', '/defecto-tejeduria', '/pontos-por-rolada', '/heatmap-tejeduria']],
  ['Análisis de Tejeduría', ['/analisis-eficiencia-calidad', '/analisis-patrones-teje', '/relato-ia-teje']],
  ['Stock', ['/stock-piezas']],
]

export function menuEntries(group) {
  const links = group.links || []
  if (group.id === 'calidad') {
    return qualitySections.map(([label, paths]) => ({
      label,
      children: paths.map(path => links.find(link => link.to === path)).filter(Boolean),
    }))
  }
  if (group.id === 'produccion') {
    const telares = links.filter(link => ['/telares-a-revisar', '/caida-telares'].includes(link.to))
    return links.filter(link => link.to !== '/caida-telares').map(link =>
      link.to === '/telares-a-revisar' ? { label: link.label, children: telares } : link)
  }
  return links
}

