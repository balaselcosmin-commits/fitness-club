import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { env, parseOrigins } from '../src/config/env.js';
import { normalizeError } from '../src/middleware/errorHandler.js';

describe('Scheletul API', () => {
  it('GET /api/health răspunde cu 200 și formatul unitar', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toMatchObject({ status: 'ok', database: 'disconnected' });
  });

  it('o rută inexistentă răspunde cu 404 în format JSON', async () => {
    const res = await request(app).get('/api/nu-exista');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ success: false, message: 'Ruta GET /api/nu-exista nu există.' });
  });

  it('un corp JSON invalid răspunde cu 400', async () => {
    const res = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{"nume": ');
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('un corp mai mare de 100 KB răspunde cu 413', async () => {
    const res = await request(app).post('/api/health').send({ text: 'x'.repeat(150_000) });
    expect(res.status).toBe(413);
  });

  it('CORS acceptă doar originea frontend-ului', async () => {
    const allowed = await request(app).get('/api/health').set('Origin', env.clientUrls[0]);
    const blocked = await request(app).get('/api/health').set('Origin', 'https://site-strain.ro');
    expect(allowed.headers['access-control-allow-origin']).toBe(env.clientUrls[0]);
    expect(blocked.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('Funcții ajutătoare', () => {
  it('parseOrigins curăță spațiile și bara finală', () => {
    expect(parseOrigins('http://a.ro/, http://b.ro,')).toEqual(['http://a.ro', 'http://b.ro']);
  });

  it('o cheie duplicată în MongoDB devine 409', () => {
    expect(normalizeError({ code: 11000 }).status).toBe(409);
  });

  it('o eroare neprevăzută devine 500, fără detalii interne', () => {
    const error = normalizeError(new Error('parola bazei de date este ...'));
    expect(error.status).toBe(500);
    expect(error.message).not.toContain('parola');
  });
});
