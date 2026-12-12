import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import CalibracionRevisores from './CalibracionRevisores.vue';

let drawing;
const row = { revisor: 'Ana', ord: 1, metros_totales: 1000, pts_100m: 8, pct_sin_defecto: 95, metros_repro: 20, partidas_no_n: 2 };
let wrapper;
let copiedBlob;
let copiedText;

describe('Compartir informe de revisores', () => {
  beforeEach(() => {
    localStorage.clear();
    copiedBlob = null;
    copiedText = '';
    vi.stubGlobal('fetch', vi.fn(async url => ({ ok: true, json: async () => url.endsWith('/revisores')
      ? { success: true, data: ['Ana'] }
      : url.endsWith('/ranking')
        ? { success: true, data: { mes: [row], dia: [row] } }
        : { success: true, insight: '### 📌 Resumen\n\n- **Ana**: ✅ alineada.\n\n<script>alert(1)</script>' } })));
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: vi.fn(async text => { copiedText = text; }),
      write: vi.fn(async items => { copiedBlob = await items[0].data['image/png']; })
    } });
    vi.stubGlobal('ClipboardItem', class { constructor(data) {
      if (!(data['image/png'] instanceof Blob)) throw new TypeError('Se requiere PNG binario, no Promise');
      this.data = data;
    } });
    Object.defineProperty(document, 'fonts', { configurable: true, value: { ready: Promise.resolve() } });
    drawing = { font: '', fillStyle: '', textAlign: '', scale: vi.fn(), fillRect: vi.fn(), fillText: vi.fn(), measureText: value => ({ width: String(value).length * 7 }), getImageData: vi.fn(() => ({ data: new Uint8ClampedArray([30, 30, 30, 255]) })) };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(drawing);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(callback => callback(new Blob(['test-image'], { type: 'image/png' })));
  });
  afterEach(() => {
    wrapper?.unmount();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function loadAnalysis() {
    wrapper = mount(CalibracionRevisores, { attachTo: document.body, global: {
      directives: { tippy: {} },
      stubs: { CustomDatepicker: true }
    } });
    await flushPromises();
    await wrapper.get('[aria-label="Auditoría IA"]').trigger('click');
    await flushPromises();
  }

  it('copia texto compatible con WhatsApp y renderiza HTML sanitizado', async () => {
    await loadAnalysis();
    expect(wrapper.find('.ia-comment script').exists()).toBe(false);
    expect(wrapper.find('.ia-comment strong').text()).toBe('Ana');
    await wrapper.get('[aria-label="Copiar análisis para WhatsApp"]').trigger('click');
    await flushPromises();
    expect(copiedText).toContain('• *Ana*: ✅ alineada.');
    expect(document.body.textContent).toContain('Análisis copiado para WhatsApp');
  });

  it('copia un PNG con encabezado, ambas tablas completas y análisis; limpia el clon', async () => {
    await loadAnalysis();
    wrapper.element.querySelectorAll('.report-table-scroll').forEach(el => { el.scrollTop = 100; });
    await wrapper.get('[aria-label="Copiar informe completo como imagen"]').trigger('click');
    await flushPromises();
    const drawnText = drawing.fillText.mock.calls.map(call => call[0]).join(' ');
    expect(drawnText).toContain('Ranking de Revisores');
    expect(drawnText).toContain('Mes');
    expect(drawnText).toContain('Día');
    expect(drawnText).toContain('Ana');
    expect(drawnText).toContain('Resumen');
    expect(drawing.getImageData).toHaveBeenCalled();
    expect(copiedBlob.type).toBe('image/png');
    expect(document.querySelectorAll('.calibracion-report')).toHaveLength(1);
    expect(document.body.textContent).toContain('Imagen copiada para WhatsApp');
  });

  it('retira el toast de copia automáticamente', async () => {
    await loadAnalysis();
    vi.useFakeTimers();
    await wrapper.get('[aria-label="Copiar análisis para WhatsApp"]').trigger('click');
    await Promise.resolve();
    await wrapper.vm.$nextTick();
    expect(document.body.textContent).toContain('Análisis copiado para WhatsApp');
    await vi.advanceTimersByTimeAsync(2500);
    expect(document.body.textContent).not.toContain('Análisis copiado para WhatsApp');
  });

  it('no informa éxito si el portapapeles rechaza la imagen', async () => {
    await loadAnalysis();
    navigator.clipboard.write.mockRejectedValueOnce(Object.assign(new Error('Denied'), { name: 'NotAllowedError' }));
    await wrapper.get('[aria-label="Copiar informe completo como imagen"]').trigger('click');
    await flushPromises();
    expect(document.body.textContent).toContain('El navegador bloqueó el portapapeles');
    expect(document.body.textContent).not.toContain('Imagen copiada para WhatsApp');
    expect(document.querySelectorAll('.calibracion-report')).toHaveLength(1);
  });

  it('rechaza una imagen blanca antes de tocar el portapapeles', async () => {
    await loadAnalysis();
    drawing.getImageData.mockReturnValue({ data: new Uint8ClampedArray([255, 255, 255, 255]) });
    await wrapper.get('[aria-label="Copiar informe completo como imagen"]').trigger('click');
    await flushPromises();
    expect(navigator.clipboard.write).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('La imagen está vacía');
  });

  it('busca el guardado automáticamente y solo fuerza generación desde Nuevo análisis', async () => {
    await loadAnalysis();
    const audits = () => fetch.mock.calls.filter(([url]) => url.endsWith('/revision-cq-ia')).map(([, options]) => JSON.parse(options.body));
    expect(audits()[0]).toMatchObject({ cacheOnly: true, force: false, revisores: ['Ana'] });
    await wrapper.get('[aria-label="Generar nuevo análisis IA"]').trigger('click');
    await flushPromises();
    expect(audits().at(-1)).toMatchObject({ cacheOnly: false, force: true, revisores: ['Ana'] });
  });
});
