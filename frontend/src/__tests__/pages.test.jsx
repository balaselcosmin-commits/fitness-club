import { screen, waitFor, within } from '@testing-library/react';
import { plural } from '../utils/labels.js';
import { toUtcIso } from '../utils/time.js';
import { httpError, makeClass, mockApi, myBookings, renderApp, signIn } from './helpers.jsx';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('axios', () => ({ default: { create: () => ({ request }) } }));
const { goTo } = vi.hoisted(() => ({ goTo: vi.fn() }));
vi.mock('../utils/browser.js', () => ({ goTo }));

const membership = {
  _id: 'm1',
  planName: '12 intrări',
  state: 'active',
  entriesLeft: 3,
  startsAt: '2026-12-01T10:00:00Z',
  endsAt: '2027-03-01T10:00:00Z',
};

describe('autentificarea', () => {
  it('validează formularul fără să trimită cererea', async () => {
    const user = renderApp('/inregistrare');
    await user.type(screen.getByLabelText('E-mail'), 'gresit');
    await user.click(screen.getByRole('button', { name: 'Creează cont' }));
    expect(screen.getByLabelText('E-mail')).toBeInvalid();
    expect(screen.getByLabelText('Parolă')).toHaveAccessibleDescription('Parola are minimum 8 caractere');
    expect(screen.getByLabelText('Nume')).toHaveFocus();
    expect(request).not.toHaveBeenCalled();
  });

  it('arată erorile serverului lângă câmpurile lor', async () => {
    mockApi(request, {
      'post /auth/register': () => {
        throw httpError(400, {
          message: 'Date invalide.',
          details: [{ field: 'email', message: 'Adresa de e-mail nu este validă.' }],
        });
      },
    });
    const user = renderApp('/inregistrare');
    await user.type(screen.getByLabelText('Nume'), 'Ioana');
    await user.type(screen.getByLabelText('E-mail'), 'ioana@test.ro');
    await user.type(screen.getByLabelText('Parolă'), 'parola-buna');
    await user.click(screen.getByRole('button', { name: 'Creează cont' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Date invalide.');
    expect(screen.getByLabelText('E-mail')).toHaveAccessibleDescription('Adresa de e-mail nu este validă.');
  });

  it('după autentificare, membrul își vede abonamentul', async () => {
    const login = vi.fn(() => ({ token: 't', user: signIn() }));
    mockApi(request, {
      'post /auth/login': login,
      'get /classes': [makeClass()],
      'get /bookings/me': myBookings(),
      'get /memberships/me': { current: membership, items: [membership] },
    });
    const user = renderApp('/autentificare');
    await user.type(screen.getByLabelText('E-mail'), 'ioana@test.ro');
    await user.type(screen.getByLabelText('Parolă'), 'parola-buna');
    await user.click(screen.getByRole('button', { name: 'Intră în cont' }));
    expect(await screen.findByRole('heading', { name: 'Salut, Ioana!' })).toBeInTheDocument();
    expect(await screen.findByText('3 intrări rămase')).toBeInTheDocument();
    expect(login.mock.calls[0][0].data).toEqual({ email: 'ioana@test.ro', password: 'parola-buna' });
  });

  it('rutele protejate duc vizitatorul la autentificare', () => {
    renderApp('/admin');
    expect(screen.getByRole('heading', { name: 'Autentificare' })).toBeInTheDocument();
  });

  it('un membru nu poate deschide pagina de administrare', async () => {
    mockApi(request, {
      'get /auth/me': signIn(),
      'get /classes': [],
      'get /bookings/me': myBookings(),
      'get /memberships/me': { current: null, items: [] },
    });
    renderApp('/admin');
    expect(await screen.findByRole('heading', { name: 'Urmează în club' })).toBeInTheDocument();
  });
});

describe('contul membrului', () => {
  it('arată rezervările, starea abonamentului și istoricul', async () => {
    const past = {
      _id: 'b9',
      status: 'cancelled',
      cancelReason: 'member',
      lateCancellation: true,
      entryCharged: true,
      gymClass: makeClass({ _id: 'c9', title: 'Pilates' }),
    };
    mockApi(request, {
      'get /auth/me': signIn(),
      'get /bookings/me': myBookings({ booked: [makeClass()], history: [past] }),
      'get /memberships/me': { current: null, items: [{ ...membership, state: 'expired' }] },
    });
    renderApp('/cont');
    expect(await screen.findByText('Confirmată')).toBeInTheDocument();
    expect(screen.getByText('Expirat')).toBeInTheDocument();
    expect(screen.getByText('Anulată târziu, intrare consumată')).toBeInTheDocument();
  });
});

describe('cumpărarea unui abonament', () => {
  const plans = [
    { _id: 'p1', code: 'monthly', name: 'Lunar', priceBani: 18000 },
    { _id: 'p2', code: 'student', name: 'Student', priceBani: 13000 },
  ];

  it('duce membrul pe pagina de plată Stripe', async () => {
    const checkout = vi.fn(() => ({ url: 'https://checkout.stripe.com/c/pay/cs_test_1' }));
    mockApi(request, {
      'get /auth/me': signIn(),
      'get /memberships': plans,
      'post /memberships/checkout': checkout,
    });
    const user = renderApp('/abonamente');
    await user.click(await screen.findByRole('button', { name: 'Cumpără abonamentul Lunar' }));
    await waitFor(() => expect(goTo).toHaveBeenCalledWith('https://checkout.stripe.com/c/pay/cs_test_1'));
    expect(checkout.mock.calls[0][0].data).toEqual({ plan: 'monthly' });
    expect(screen.queryByRole('button', { name: /Student/ })).not.toBeInTheDocument();
  });

  it('la întoarcere confirmă plata și arată abonamentul', async () => {
    let items = [];
    mockApi(request, {
      'get /auth/me': signIn(),
      'get /bookings/me': myBookings(),
      'get /memberships/me': () => ({ current: null, items }),
      'post /memberships/confirm': (config) => {
        expect(config.data).toEqual({ sessionId: 'cs_test_1' });
        items = [membership];
        return membership;
      },
    });
    renderApp('/cont?plata=cs_test_1');
    expect(await screen.findByText('Plata a reușit, abonamentul este activat.')).toBeInTheDocument();
    expect(await screen.findByText('3 intrări rămase')).toBeInTheDocument();
  });
});

describe('progresul personal', () => {
  it('validează, trimite doar câmpurile completate și arată graficul', async () => {
    let entries = [{ _id: 'p1', date: '2026-12-01', weightKg: 70 }];
    const add = vi.fn(({ data }) => {
      entries = [...entries, { _id: 'p2', ...data }];
      return entries.at(-1);
    });
    mockApi(request, { 'get /auth/me': signIn(), 'get /progress': () => entries, 'post /progress': add });
    const user = renderApp('/progres');
    await screen.findByRole('img', { name: 'Greutate, de la 70 la 70 kg' });
    await user.click(screen.getByRole('button', { name: 'Adaugă' }));
    expect(screen.getByLabelText('Greutate (kg)')).toHaveAccessibleDescription(
      'Completează greutatea sau antrenamentul',
    );
    expect(add).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText('Greutate (kg)'), '69.5');
    await user.click(screen.getByRole('button', { name: 'Adaugă' }));
    expect(await screen.findByRole('img', { name: 'Greutate, de la 70 la 69.5 kg' })).toBeInTheDocument();
    expect(add.mock.calls[0][0].data).toEqual({ date: expect.any(String), weightKg: 69.5 });
  });
});

describe('antrenorul', () => {
  it('verifică la intrare codul unui membru', async () => {
    mockApi(request, {
      'get /auth/me': signIn('trainer'),
      'get /trainer/classes': [],
      'post /trainer/checkin': ({ data }) => {
        if (data.token !== 'cod-bun') throw httpError(400, { message: 'Codul QR nu este valid sau a expirat.' });
        return { member: 'Vlad', gymClass: null };
      },
    });
    const user = renderApp('/antrenor');
    await user.click(await screen.findByRole('button', { name: 'Check-in cu QR' }));
    const dialog = within(screen.getByRole('dialog'));
    await user.type(dialog.getByLabelText('Sau lipește codul'), 'vechi{Enter}');
    expect(await dialog.findByText('Codul QR nu este valid sau a expirat.')).toBeInTheDocument();
    await user.clear(dialog.getByLabelText('Sau lipește codul'));
    await user.type(dialog.getByLabelText('Sau lipește codul'), 'cod-bun{Enter}');
    expect(await dialog.findByText(/^Vlad: Acces permis/)).toBeInTheDocument();
  });

  it('vede participanții și notează prezența', async () => {
    // Clasa a început acum 10 minute, deci prezența este deschisă.
    const now = Date.now();
    const gymClass = makeClass({
      startsAt: new Date(now - 600_000).toISOString(),
      endsAt: new Date(now + 3_000_000).toISOString(),
    });
    const mark = vi.fn();
    mockApi(request, {
      'get /auth/me': signIn('trainer'),
      'get /trainer/classes': [gymClass],
      'get /trainer/classes/c1/participants': {
        gymClass,
        waitlist: [{ _id: 'w1', user: { name: 'Mara' } }],
        participants: [{ _id: 'b1', attendance: 'unmarked', user: { name: 'Vlad', email: 'vlad@test.ro' } }],
      },
      'patch /trainer/bookings/b1/attendance': mark,
    });
    const user = renderApp('/antrenor');
    await user.click(await screen.findByRole('button', { name: /Yoga lină/ }));
    expect(await screen.findByText('vlad@test.ro')).toBeInTheDocument();
    expect(screen.getByText('Mara')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Prezent' }));
    await waitFor(() => expect(mark).toHaveBeenCalled());
    expect(mark.mock.calls[0][0].data).toEqual({ attendance: 'present' });
  });
});

describe('administratorul', () => {
  it('activează un abonament plătit la recepție', async () => {
    const add = vi.fn(() => membership);
    mockApi(request, {
      'get /auth/me': signIn('admin'),
      'get /admin/users': {
        items: [{ _id: 'u2', name: 'Vlad', email: 'vlad@test.ro', role: 'member', active: true }],
        total: 1,
        page: 1,
        pages: 1,
      },
      'get /admin/users/u2/memberships': { current: null, items: [] },
      'post /admin/memberships': add,
    });
    const user = renderApp('/admin/membri');
    await user.click(await screen.findByRole('button', { name: 'Abonamentele pentru Vlad' }));
    const dialog = within(screen.getByRole('dialog'));
    await user.selectOptions(dialog.getByLabelText('Abonament nou'), 'entries12');
    await user.click(dialog.getByRole('button', { name: 'Activează' }));
    await waitFor(() => expect(add).toHaveBeenCalled());
    expect(add.mock.calls[0][0].data).toEqual({ user: 'u2', plan: 'entries12' });
  });

  it('vede statisticile și schimbă perioada', async () => {
    const row = (key, booked, capacity) => ({ key, classes: 2, booked, capacity, rate: booked / capacity });
    const stats = vi.fn(({ params }) => ({
      classes: params.days === '7' ? 0 : 4,
      bookings: 21,
      occupancyRate: 0.525,
      attendanceRate: null,
      byClass: [row('Pilates', 5, 20), row('Yoga', 16, 20)],
      byHour: [row(8, 5, 20), row(18, 16, 20)],
      topMembers: [{ _id: 'u2', name: 'Vlad', visits: 3 }],
    }));
    mockApi(request, { 'get /auth/me': signIn('admin'), 'get /admin/stats': stats });
    const user = renderApp('/admin/statistici');
    const table = await screen.findByRole('table', { name: 'Ocupare pe clasă' });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows[0]).toHaveTextContent('Yoga80%16/20');
    expect(rows[1]).toHaveTextContent('Pilates25%5/20');
    expect(screen.getByRole('listitem')).toHaveTextContent('Vlad 3 prezențe');
    await user.selectOptions(screen.getByLabelText('Perioada'), '7');
    expect(await screen.findByText('Nu au avut loc clase în această perioadă.')).toBeInTheDocument();
  });

  it('generează orarul și vede de ce au fost sărite unele clase', async () => {
    mockApi(request, {
      'get /auth/me': signIn('admin'),
      'get /admin/templates': [
        {
          _id: 't1',
          title: 'Yoga',
          weekday: 1,
          startTime: '18:00',
          durationMinutes: 60,
          room: 'Sala Zen',
          capacity: 8,
          active: true,
          trainer: { _id: 'a', name: 'Ana' },
        },
      ],
      'post /admin/templates/generate': {
        created: 3,
        existing: 0,
        skipped: [
          {
            template: 't1',
            title: 'Yoga',
            startsAt: '2027-01-11T16:00:00Z',
            reason: 'Sala este ocupată în acest interval (Atelier).',
          },
        ],
      },
    });
    const user = renderApp('/admin/recurente');
    expect(await screen.findByRole('row', { name: /Luni 18:00 Yoga/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Generează orarul' }));
    expect(await screen.findByText(/3 clase noi/)).toBeInTheDocument();
    expect(screen.getByText(/18:00: Sala este ocupată/)).toBeInTheDocument();
  });
});

describe('utilitare', () => {
  it('convertește ora României în UTC, iarna și vara', () => {
    expect(toUtcIso('2027-01-11', '18:00')).toBe('2027-01-11T16:00:00.000Z');
    expect(toUtcIso('2027-07-12', '18:00')).toBe('2027-07-12T15:00:00.000Z');
  });
  it('formează pluralul românesc', () => {
    const spots = (n) => plural(n, 'loc', 'locuri');
    expect([0, 1, 5, 19, 20, 101, 120].map(spots)).toEqual([
      '0 locuri',
      '1 loc',
      '5 locuri',
      '19 locuri',
      '20 de locuri',
      '101 locuri',
      '120 de locuri',
    ]);
  });
});
