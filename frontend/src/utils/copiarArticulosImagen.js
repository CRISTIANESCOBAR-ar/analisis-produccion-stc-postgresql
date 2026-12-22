import { copyImageBlob } from './shareTableImage.js'

// Dibujar directamente evita capturas vacías de elementos fuera de pantalla.
export function imagenArticulos({ fecha, filas, total }) {
  const columnas = [
    ['Artículo', 122], ['Color', 70], ['Nombre', 180], ['Trama', 135],
    ['Total', 90], ['Primera', 90], ['1era %', 75], ['Pts/100 m²', 100], ['Observaciones', 190],
  ]
  const ancho = columnas.reduce((sum, [, width]) => sum + width, 0)
  const altoCabecera = 36, altoFila = 30, alto = altoCabecera + altoFila * (1 + filas.length + (total ? 1 : 0))
  const canvas = document.createElement('canvas')
  canvas.width = ancho * 2; canvas.height = alto * 2
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('No se pudo crear la imagen de artículos.')
  ctx.scale(2, 2); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, ancho, alto)
  ctx.fillStyle = '#e2e8f0'; ctx.fillRect(0, 0, ancho, altoCabecera)
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.font = '600 15px Segoe UI, sans-serif'; ctx.fillStyle = '#1e293b'
  ctx.fillText(`Artículos revisados · ${fecha}`, 8, altoCabecera / 2, ancho - 16)
  const dibujarFila = (valores, y, tipo, indice = 0) => {
    ctx.fillStyle = tipo === 'cabecera' || tipo === 'total' ? '#f1f5f9' : indice % 2 ? '#f8fafc' : '#fff'
    ctx.fillRect(0, y, ancho, altoFila)
    let x = 0
    columnas.forEach(([, width], i) => {
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 0.5; ctx.strokeRect(x, y, width, altoFila)
      ctx.font = `${tipo === 'cabecera' || tipo === 'total' ? '600' : '400'} 12px Segoe UI, sans-serif`
      ctx.fillStyle = tipo === 'cabecera' ? '#475569' : '#334155'
      const centrado = i >= 4 && i <= 7
      ctx.textAlign = centrado ? 'center' : 'left'
      ctx.fillText(String(valores[i] ?? '—'), centrado ? x + width / 2 : x + 6, y + altoFila / 2, width - 12)
      x += width
    })
  }
  let y = altoCabecera
  dibujarFila(columnas.map(([nombre]) => nombre), y, 'cabecera'); y += altoFila
  filas.forEach((fila, i) => { dibujarFila(fila, y, 'dato', i); y += altoFila })
  if (total) dibujarFila(total, y, 'total')
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('No se pudo generar la imagen de artículos.')), 'image/png'))
}

export function copiarArticulosImagen(datos, filename) {
  return copyImageBlob(imagenArticulos(datos), { filename })
}
