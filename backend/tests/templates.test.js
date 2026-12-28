import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ClassTemplate, GymClass, Lock, User } from '../src/models/index.js';
import { buildClassesFromTemplates, planSchedule } from '../src/services/schedule.rules.js';
import { generateSchedule } from '../src/services/template.service.js';
import { connectTestDb, disconnectTestDb } from './helpers/db.js';
import { api, createClass, createUser } from './helpers/fixtures.js';

let trainer, other, admin;
const NOW = new Date('2027-03-10T10:00Z'); // miercuri, ora 12 în România
const body = (changes) => ({
  title: 'Pilates', type: 'pilates', room: 'Sala Zen', capacity: 8,
  weekday: 4, startTime: '18:00', durationMinutes: 60, trainer: String(trainer._id), ...changes,
});
const createTemplate = (changes) => ClassTemplate.create(body(changes));
const starts = async () => (await GymClass.find().sort({ startsAt: 1 })).map((c) => c.startsAt.toISOString());

beforeAll(async () => {
  await connectTestDb('test-templates');
  await Promise.all([User, GymClass, ClassTemplate, Lock].map((m) => m.init()));
});
afterAll(disconnectTestDb);
beforeEach(async () => {
  await Promise.all([User, GymClass, ClassTemplate].map((m) => m.deleteMany()));
  [trainer, other, admin] = await Promise.all([createUser('trainer'), createUser('trainer'), createUser('admin')]);
});

describe('Șabloanele', () => {
  it('administratorul le creează, le vede în ordine, le modifică și le șterge', async () => {
    await api(admin).post('/admin/templates', body({ weekday: 5 }));
    const created = await api(admin).post('/admin/templates', body({ weekday: 1 }));
    expect(created.status).toBe(201);
    const list = (await api(admin).get('/admin/templates')).body.data;
    expect(list.map((t) => t.weekday)).toEqual([1, 5]);
    expect(list[0].trainer).toMatchObject({ name: trainer.name });

    const path = `/admin/templates/${created.body.data._id}`;
    const updated = await api(admin).patch(path, { startTime: '19:30', trainer: String(other._id) });
    expect(updated.body.data).toMatchObject({ startTime: '19:30', trainer: String(other._id), title: 'Pilates' });
    expect((await api(admin).delete(path)).status).toBe(204);
    expect((await api(admin).delete(path)).status).toBe(404);
    expect((await api(admin).patch(path, { capacity: 5 })).status).toBe(404);
  });

  it('doar administratorul are acces', async () => {
    expect((await api().get('/admin/templates')).status).toBe(401);
    expect((await api(trainer).post('/admin/templates', body())).status).toBe(403);
    expect((await api(await createUser()).post('/admin/templates/generate')).status).toBe(403);
  });

  it('validează datele și antrenorul', async () => {
    const res = await api(admin).post('/admin/templates', body({ weekday: 8, startTime: '25:00', room: 'Garaj' }));
    expect(res.status).toBe(400);
    expect(res.body.details.map((d) => d.field).sort()).toEqual(['room', 'startTime', 'weekday']);
    expect((await api(admin).post('/admin/templates', body({ trainer: undefined }))).status).toBe(400);
    expect((await api(admin).post('/admin/templates', body({ trainer: String(admin._id) }))).status).toBe(400);
    const template = await createTemplate();
    expect((await api(admin).patch(`/admin/templates/${template._id}`, {})).status).toBe(400);
  });
});

describe('Generarea orarului', () => {
  it('acoperă 4 săptămâni și păstrează ora României la trecerea la ora de vară', async () => {
    await createTemplate();
    expect(await generateSchedule(NOW)).toEqual({ created: 4, existing: 0, skipped: [] });
    // Ora de vară începe pe 28 martie 2027: 18:00 în România devine 15:00 UTC în loc de 16:00.
    expect(await starts()).toEqual([
      '2027-03-11T16:00:00.000Z', '2027-03-18T16:00:00.000Z', '2027-03-25T16:00:00.000Z', '2027-04-01T15:00:00.000Z',
    ]);
  });

  it('nu creează clase în trecut', async () => {
    await createTemplate({ weekday: 3, startTime: '10:00' }); // miercuri, cu două ore înainte de NOW
    await generateSchedule(NOW);
    expect((await starts())[0]).toBe('2027-03-17T08:00:00.000Z');
    expect(await GymClass.countDocuments()).toBe(4);
  });

  it('rulată din nou, adaugă doar săptămâna care lipsește', async () => {
    await createTemplate();
    await generateSchedule(NOW);
    expect(await generateSchedule(NOW)).toMatchObject({ created: 0, existing: 4 });
    expect(await generateSchedule(new Date('2027-03-17T10:00Z'))).toMatchObject({ created: 1, existing: 3 });
  });

  it('nu recreează o clasă anulată sau mutată la altă oră', async () => {
    await createTemplate();
    await generateSchedule(NOW);
    const [first, second] = await GymClass.find().sort({ startsAt: 1 });
    await first.set({ status: 'cancelled' }).save();
    await second.set({ startsAt: new Date('2027-03-19T16:00Z'), endsAt: new Date('2027-03-19T17:00Z') }).save();
    expect(await generateSchedule(NOW)).toMatchObject({ created: 0, existing: 4 });
  });

  it('sare peste intervalele ocupate și spune de ce', async () => {
    await createTemplate();
    await createClass(other, { title: 'Atelier', startsAt: new Date('2027-03-11T16:30Z') });
    await createClass(trainer, { title: 'Eveniment', room: 'Sala Mare', startsAt: new Date('2027-03-18T16:30Z') });
    const { created, skipped } = await generateSchedule(NOW);
    expect(created).toBe(2);
    expect(skipped.map((s) => s.reason)).toEqual([
      'Sala este ocupată în acest interval (Atelier).',
      'Antrenorul are altă clasă în acest interval (Eveniment).',
    ]);
  });

  it('verifică și suprapunerile dintre șabloane', async () => {
    await createTemplate();
    await createTemplate({ title: 'Yoga', trainer: String(other._id), startTime: '18:30' });
    const { created, skipped } = await generateSchedule(NOW);
    expect(created).toBe(4);
    expect(skipped).toHaveLength(4);
  });

  it('ignoră șabloanele oprite și raportează antrenorii inactivi', async () => {
    await createTemplate({ active: false });
    await createTemplate({ trainer: String(other._id) });
    await other.set({ active: false }).save();
    const { created, skipped } = await generateSchedule(NOW);
    expect(created).toBe(0);
    expect(skipped).toHaveLength(4);
    expect(skipped[0].reason).toBe('Antrenorul nu mai este activ.');
  });

  it('două generări simultane nu dublează orarul', async () => {
    await createTemplate();
    const responses = await Promise.all([1, 2].map(() => api(admin).post('/admin/templates/generate')));
    expect(responses.map((r) => r.status)).toEqual([200, 200]);
    expect(responses.map((r) => r.body.data.created).sort()).toEqual([0, 4]);
    expect(await GymClass.countDocuments()).toBe(4);
  });

  it('ștergerea șablonului păstrează clasele deja generate', async () => {
    const template = await createTemplate();
    await generateSchedule(NOW);
    await api(admin).delete(`/admin/templates/${template._id}`);
    expect(await GymClass.countDocuments({ status: 'scheduled' })).toBe(4);
  });

  it('regula pură acceptă clase consecutive în aceeași sală', () => {
    const template = (id, startTime) => ({
      _id: id, title: id, trainer: 'a', room: 'Sala Zen', weekday: 4, startTime, durationMinutes: 60,
    });
    const candidates = buildClassesFromTemplates([template('t1', '18:00'), template('t2', '19:00')], NOW, 1);
    const plan = planSchedule({
      candidates, scheduled: [], activeTrainerIds: new Set(['a']), now: NOW, until: new Date('2027-03-15T00:00Z'),
    });
    expect(plan.toCreate).toHaveLength(2);
    expect(plan.skipped).toEqual([]);
  });
});
