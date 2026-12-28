import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { nowLocal, toUtcIso, weekLabel } from '../utils/time.js';
import { httpError, makeClass, mockApi, myBookings, renderApp, signIn } from './helpers.jsx';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('axios', () => ({ default: { create: () => ({ request }) } }));

const TRAINERS = {
  items: [
    { _id: 't1', name: 'Ana', active: true },
    { _id: 't2', name: 'Fost Antrenor', active: false },
  ],
};
const lastData = (mock) => mock.mock.calls.at(-1)[0].data;

describe('gestionarea claselor', () => {
  it('antrenorul publică o clasă; ora României este trimisă în UTC', async () => {
    const create = vi.fn(() => ({}));
    mockApi(request, {
      'get /auth/me': signIn('trainer'),
      'get /trainer/classes': [],
      'post /trainer/classes': create,
    });
    const user = renderApp('/antrenor');
    await user.click(await screen.findByRole('button', { name: 'Publică o clasă' }));
    const dialog = within(screen.getByRole('dialog'));
    await user.click(dialog.getByRole('button', { name: 'Publică clasa' }));
    expect(dialog.getByLabelText('Titlu')).toHaveAccessibleDescription('Titlul are minimum 2 caractere');
    expect(dialog.getByLabelText('Data')).toHaveAccessibleDescription('Alege data');
    expect(create).not.toHaveBeenCalled();

    await user.type(dialog.getByLabelText('Titlu'), 'Pilates');
    fireEvent.change(dialog.getByLabelText('Data'), { target: { value: '2027-07-05' } });
    await user.click(dialog.getByRole('button', { name: 'Publică clasa' }));
    expect(await screen.findByText('Clasa a fost publicată.')).toBeInTheDocument();
    expect(lastData(create)).toEqual({
      title: 'Pilates',
      type: 'yoga',
      room: 'Sala Zen',
      capacity: 12,
      durationMinutes: 60,
      startsAt: '2027-07-05T15:00:00.000Z',
    });
  });

  it('administratorul editează clasa, iar conflictul de sală apare în formular', async () => {
    const gymClass = makeClass();
    const update = vi.fn(() => {
      throw httpError(409, { message: 'Sala este ocupată în acest interval (Zumba).' });
    });
    mockApi(request, {
      'get /auth/me': signIn('admin'),
      'get /admin/classes': [gymClass],
      'get /admin/classes/c1/participants': { gymClass, participants: [], waitlist: [] },
      'get /admin/users': TRAINERS,
      'patch /admin/classes/c1': update,
    });
    const user = renderApp('/admin');
    await user.click(await screen.findByRole('button', { name: /Yoga lină/ }));
    await user.click(screen.getByRole('button', { name: 'Editează' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(await dialog.findByRole('option', { name: 'Ana' })).toBeInTheDocument();
    expect(dialog.queryByRole('option', { name: 'Fost Antrenor' })).not.toBeInTheDocument();
    expect(dialog.getByLabelText('Ora (București)')).toHaveValue('18:00');
    await user.selectOptions(dialog.getByLabelText('Sala'), 'Sala Mare');
    await user.click(dialog.getByRole('button', { name: 'Salvează' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent('Sala este ocupată');
    expect(lastData(update)).toMatchObject({ room: 'Sala Mare', trainer: 't1', startsAt: gymClass.startsAt });
  });

  it('anularea clasei cere confirmare', async () => {
    const gymClass = makeClass();
    const cancel = vi.fn(() => ({ cancelledBookings: 0 }));
    mockApi(request, {
      'get /auth/me': signIn('trainer'),
      'get /trainer/classes': [gymClass],
      'get /trainer/classes/c1/participants': { gymClass, participants: [], waitlist: [] },
      'delete /trainer/classes/c1': cancel,
    });
    const user = renderApp('/antrenor');
    await user.click(await screen.findByRole('button', { name: /Yoga lină/ }));
    await user.click(screen.getByRole('button', { name: 'Anulează clasa' }));
    expect(cancel).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Da, anulează clasa' }));
    expect(await screen.findByText(/Clasa a fost anulată/)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('schimbarea săptămânii cere clasele din intervalul ei, de luni 00:00 ora României', async () => {
    const list = vi.fn(() => []);
    mockApi(request, { 'get /auth/me': signIn('trainer'), 'get /trainer/classes': list });
    const user = renderApp('/antrenor');
    await user.click(await screen.findByRole('button', { name: 'Săptămâna următoare' }));
    const next = nowLocal().startOf('week').plus({ weeks: 1 });
    expect(screen.getByText(weekLabel(next))).toBeInTheDocument();
    await waitFor(() => expect(list.mock.calls.at(-1)[0].params.from).toBe(toUtcIso(next.toISODate(), '00:00')));
    await user.click(screen.getByRole('button', { name: 'Săptămâna aceasta' }));
    expect(screen.queryByRole('button', { name: 'Săptămâna aceasta' })).not.toBeInTheDocument();
  });
});

describe('administrarea', () => {
  it('schimbă rolul și accesul unui cont, dar nu pe ale propriului cont', async () => {
    const patch = vi.fn(() => ({}));
    const accounts = [
      { _id: 'u1', name: 'Ioana Marin', email: 'ioana@test.ro', role: 'admin', active: true },
      { _id: 'u2', name: 'Vlad', email: 'vlad@test.ro', role: 'member', active: true },
    ];
    mockApi(request, {
      'get /auth/me': signIn('admin'),
      'get /admin/users': { items: accounts, total: 2, page: 1, pages: 1 },
      'patch /admin/users/u2': patch,
    });
    const user = renderApp('/admin/membri');
    await user.selectOptions(await screen.findByLabelText('Rolul pentru Vlad'), 'trainer');
    expect(lastData(patch)).toEqual({ role: 'trainer' });
    await user.click(await screen.findByRole('button', { name: 'Dezactivează contul Vlad' }));
    expect(lastData(patch)).toEqual({ active: false });
    expect(screen.getByLabelText('Rolul pentru Ioana Marin')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Dezactivează contul Ioana Marin' })).toBeDisabled();
  });

  it('adaugă, oprește și șterge un șablon săptămânal', async () => {
    const template = { _id: 's1', title: 'Yoga', weekday: 1, startTime: '18:00', durationMinutes: 60, active: true };
    const [add, update, remove] = [vi.fn(() => ({})), vi.fn(() => ({})), vi.fn()];
    mockApi(request, {
      'get /auth/me': signIn('admin'),
      'get /admin/templates': [template],
      'get /admin/users': TRAINERS,
      'post /admin/templates': add,
      'patch /admin/templates/s1': update,
      'delete /admin/templates/s1': remove,
    });
    const user = renderApp('/admin/recurente');
    await user.click(await screen.findByRole('button', { name: 'Oprește șablonul Yoga, Luni 18:00' }));
    expect(lastData(update)).toEqual({ active: false });
    await user.click(await screen.findByRole('button', { name: 'Șterge șablonul Yoga, Luni 18:00' }));
    expect(remove).toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Adaugă șablon' }));
    const dialog = within(screen.getByRole('dialog'));
    await user.type(dialog.getByLabelText('Titlu'), 'Spinning');
    await user.click(dialog.getByRole('button', { name: 'Adaugă șablonul' }));
    expect(dialog.getByLabelText('Antrenor')).toHaveAccessibleDescription('Alege antrenorul');
    await dialog.findByRole('option', { name: 'Ana' });
    await user.selectOptions(dialog.getByLabelText('Antrenor'), 't1');
    await user.selectOptions(dialog.getByLabelText('Ziua'), 'Joi');
    await user.click(dialog.getByRole('button', { name: 'Adaugă șablonul' }));
    await waitFor(() => expect(add).toHaveBeenCalled());
    expect(lastData(add)).toMatchObject({ title: 'Spinning', trainer: 't1', weekday: 4, startTime: '18:00' });
    expect(lastData(add)).not.toHaveProperty('startsAt');
  });
});

describe('sesiunea și codul QR', () => {
  it('un token expirat scoate utilizatorul din cont', async () => {
    signIn();
    mockApi(request, {
      'get /auth/me': () => {
        throw httpError(401, { message: 'Sesiunea a expirat.' });
      },
    });
    renderApp('/cont');
    expect(await screen.findByRole('heading', { name: 'Autentificare' })).toBeInTheDocument();
    expect(localStorage.getItem('fitness-club-token')).toBeNull();
  });

  it('dacă serverul nu răspunde, mesajul spune ce este de făcut', async () => {
    request.mockRejectedValue(new Error('Network Error'));
    renderApp('/abonamente');
    expect(await screen.findByText(/Serverul nu/)).toBeInTheDocument();
  });

  it('codul QR conține tokenul de acces primit de la server', async () => {
    mockApi(request, {
      'get /auth/me': signIn(),
      'get /bookings/me': myBookings(),
      'get /memberships/me': { current: null, items: [] },
      'get /auth/qr': { token: 'cod-de-acces' },
    });
    const user = renderApp('/cont');
    await user.click(await screen.findByRole('button', { name: 'Codul QR de acces' }));
    expect((await screen.findByAltText('Cod QR pentru intrarea în club')).src).toMatch(/^data:image\/png/);
    expect(screen.getByText('cod-de-acces')).toBeInTheDocument();
  });

  it('fără acces la cameră, check-in-ul propune codul manual', async () => {
    mockApi(request, { 'get /auth/me': signIn('trainer'), 'get /trainer/classes': [] });
    const user = renderApp('/antrenor');
    await user.click(await screen.findByRole('button', { name: 'Check-in cu QR' }));
    await user.click(screen.getByRole('button', { name: 'Scanează codul QR' }));
    expect(await screen.findByText(/Camera nu poate fi folosită/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Scanează codul QR' })).toBeInTheDocument();
  });
});
