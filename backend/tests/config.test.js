import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app.js';
import { assertServerEnv, env } from '../src/config/env.js';
import { sendMail } from '../src/services/mail.service.js';

const original = { ...env };
afterEach(() => {
  Object.assign(env, original);
  vi.restoreAllMocks();
});

describe('Verificarea configurării la pornire', () => {
  const valid = { mongoUri: 'mongodb+srv://u:p@exemplu.mongodb.net/fitness-club', jwtSecret: 'x'.repeat(32) };

  it('acceptă o configurare completă, cu sau fără cheile opționale', () => {
    Object.assign(env, valid);
    expect(assertServerEnv).not.toThrow();
  });

  it.each([
    ['fără adresa bazei', { mongoUri: '' }, 'MONGODB_URI'],
    ['cu adresa din exemplu', { mongoUri: 'mongodb+srv://UTILIZATOR:PAROLA@cluster' }, 'valoarea-exemplu'],
    ['cu secret JWT scurt', { jwtSecret: 'scurt' }, 'JWT_SECRET'],
    ['cu o cheie Stripe reală', { stripeSecretKey: 'sk_live_1' }, 'sk_test_'],
  ])('refuză pornirea %s', (_name, changes, message) => {
    Object.assign(env, valid, changes);
    expect(assertServerEnv).toThrow(message);
  });
});

describe('Trimiterea e-mailurilor', () => {
  const mail = { to: 'ana@club.ro', subject: 'Yoga', text: 'Vă așteptăm.' };

  it('trimite mesajul prin Resend și semnalează un refuz', async () => {
    env.resendApiKey = 'cheie-test';
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 200 }));
    await sendMail(mail);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    expect(options.headers.Authorization).toBe('Bearer cheie-test');
    expect(JSON.parse(options.body)).toEqual({
      from: env.mailFrom,
      to: ['ana@club.ro'],
      subject: 'Yoga',
      text: 'Vă așteptăm.',
    });

    fetchMock.mockResolvedValue(new Response('{}', { status: 422 }));
    await expect(sendMail(mail)).rejects.toThrow('422');
  });

  it('nu trimite nimic fără cheie sau către conturile demo, iar în producție nu scrie adresa în loguri', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch');
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    await sendMail(mail);
    expect(log).toHaveBeenCalledTimes(1);
    env.nodeEnv = 'production';
    await sendMail(mail);
    env.resendApiKey = 'cheie-test';
    await sendMail({ ...mail, to: 'ana@example.com' });
    expect(log).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('Cereri greșite', () => {
  it.each([
    ['adresă codificată greșit', () => request(app).get('/api/classes/%E0%A4%A'), 400],
    [
      'codificare necunoscută a corpului',
      () =>
        request(app)
          .post('/api/auth/login')
          .set('Content-Encoding', 'x')
          .set('Content-Type', 'application/json')
          .send('{}'),
      415,
    ],
  ])('%s: eroare a clientului, nu 500', async (_name, send, status) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await send();
    expect(res.status).toBe(status);
    expect(res.body).toEqual({ success: false, message: expect.any(String) });
  });

  it('verificarea stării nu consumă din limita de cereri', async () => {
    expect((await request(app).get('/api/health')).headers['ratelimit-limit']).toBeUndefined();
    expect((await request(app).get('/api/nu-exista')).headers['ratelimit-limit']).toBe('300');
  });

  it('răspunsurile au antetele de securitate helmet', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
