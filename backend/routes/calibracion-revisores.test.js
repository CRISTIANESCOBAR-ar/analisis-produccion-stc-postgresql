import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import calibracionRevisoresRoutes from './calibracion-revisores.mjs';

const mocks = vi.hoisted(() => ({ model: vi.fn(), generate: vi.fn() }));
vi.mock('@google/generative-ai', () => ({
  GoogleGenerativeAI: class {
    getGenerativeModel(options) {
      mocks.model(options);
      return { generateContent: mocks.generate };
    }
  }
}));

const app = express();
app.use(express.json());
const database = vi.fn();
app.use('/api/produccion', calibracionRevisoresRoutes(database));
const endpoint = '/api/produccion/calibracion-revisores/revision-cq-ia';
const payload = { fecha: '2026-10-08', revisores: ['TEST'], rankingData: { mes: [{ revisor: 'TEST', metros_totales: 100 }], dia: [] } };

describe('Auditoría IA de revisores', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    database.mockReset().mockResolvedValue({ rows: [] });
    vi.stubEnv('GOOGLE_API_KEY', 'test-key');
    vi.stubEnv('GEMINI_CALIBRACION_MODEL', '');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.generate.mockResolvedValue({ response: { text: () => 'Análisis de prueba' } });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('usa el modelo actualizado y devuelve el análisis', async () => {
    const res = await request(app).post(endpoint).send(payload);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ success: true, insight: 'Análisis de prueba', guardado: true, fuente: 'gemini' });
    expect(database.mock.calls.some(([sql]) => sql.includes('INSERT INTO tb_narrativa_cache'))).toBe(true);
    expect(mocks.model).toHaveBeenCalledWith({ model: 'gemini-2.5-flash' });
  });

  it('permite configurar el modelo en el servidor', async () => {
    vi.stubEnv('GEMINI_CALIBRACION_MODEL', 'modelo-configurado');
    await request(app).post(endpoint).send(payload);
    expect(mocks.model).toHaveBeenCalledWith({ model: 'modelo-configurado' });
  });

  it('no consulta al proveedor si las tablas están vacías', async () => {
    const res = await request(app).post(endpoint).send({ ...payload, rankingData: { mes: [], dia: [] } });
    expect(res.status).toBe(200);
    expect(mocks.generate).not.toHaveBeenCalled();
  });

  it('informa la falta de configuración', async () => {
    vi.stubEnv('GOOGLE_API_KEY', '');
    const res = await request(app).post(endpoint).send(payload);
    expect(res.status).toBe(503);
    expect(res.body.error).toContain('GOOGLE_API_KEY');
    expect(mocks.generate).not.toHaveBeenCalled();
  });

  it('reutiliza el guardado incluso sin clave de Gemini', async () => {
    vi.stubEnv('GOOGLE_API_KEY', '');
    database.mockResolvedValueOnce({ rows: [{ narrativa: 'Guardado', modelo_usado: 'modelo' }] });
    const res = await request(app).post(endpoint).send(payload);
    expect(res.body).toMatchObject({ insight: 'Guardado', fuente: 'cache' });
    expect(mocks.generate).not.toHaveBeenCalled();
  });

  it('la restauración automática no genera si no hay registro', async () => {
    const res = await request(app).post(endpoint).send({ ...payload, cacheOnly: true });
    expect(res.body.insight).toBeNull();
    expect(mocks.generate).not.toHaveBeenCalled();
  });

  it('nuevo análisis omite el guardado y lo reemplaza', async () => {
    const res = await request(app).post(endpoint).send({ ...payload, force: true });
    expect(res.body.fuente).toBe('gemini');
    expect(database.mock.calls.some(([sql]) => sql.startsWith('SELECT narrativa'))).toBe(false);
    expect(mocks.generate).toHaveBeenCalledTimes(1);
  });

  it('normaliza el orden de revisores y separa fechas', async () => {
    await request(app).post(endpoint).send({ ...payload, revisores: ['B', 'A'], cacheOnly: true });
    await request(app).post(endpoint).send({ ...payload, revisores: ['A', 'B', 'A'], cacheOnly: true });
    await request(app).post(endpoint).send({ ...payload, fecha: '2026-10-07', revisores: ['A', 'B'], cacheOnly: true });
    const keys = database.mock.calls.map(([, values]) => values[0]);
    expect(keys[0]).toBe(keys[1]);
    expect(keys[0]).not.toBe(keys[2]);
  });

  it('no consume tokens si falla la lectura del registro', async () => {
    database.mockRejectedValueOnce(new Error('Database offline'));
    const res = await request(app).post(endpoint).send(payload);
    expect(res.status).toBe(503);
    expect(mocks.generate).not.toHaveBeenCalled();
  });

  it.each([
    [404, 502, 'modelo'],
    [429, 429, 'cuota'],
    [403, 502, 'permisos'],
    [500, 502, 'Intente nuevamente']
  ])('traduce el error %i sin exponer detalles del proveedor', async (providerStatus, httpStatus, message) => {
    mocks.generate.mockRejectedValueOnce(Object.assign(new Error('sensitive-provider-details'), { status: providerStatus }));
    const res = await request(app).post(endpoint).send(payload);
    expect(res.status).toBe(httpStatus);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toContain(message);
    expect(JSON.stringify(res.body)).not.toContain('sensitive-provider-details');
  });
});
