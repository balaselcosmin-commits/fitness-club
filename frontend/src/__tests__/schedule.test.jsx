import { screen, waitFor, within } from '@testing-library/react';
import { httpError, makeClass, mockApi, myBookings, renderApp, signIn } from './helpers.jsx';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('axios', () => ({ default: { create: () => ({ request }) } }));

const openClass = async (user, name = /Yoga lină/) => {
  await user.click(await screen.findByRole('button', { name }));
  return within(screen.getByRole('dialog'));
};
/** Un membru autentificat, cu o clasă în orar. */
const memberApi = (gymClass, bookings, routes) =>
  mockApi(request, {
    'get /auth/me': signIn(),
    'get /classes': [gymClass],
    'get /bookings/me': bookings,
    ...routes,
  });

describe('orarul', () => {
  it('afișează ora României, antrenorul, sala și locurile libere', async () => {
    mockApi(request, { 'get /classes': [makeClass()] });
    renderApp();
    expect(screen.getByText('Se încarcă…')).toBeInTheDocument();
    const card = await screen.findByRole('button', { name: /Yoga lină/ });
    for (const text of ['18:00–19:00', 'Ana', 'Sala Zen', '6 locuri libere']) expect(card).toHaveTextContent(text);
  });

  it('arată eroarea și permite reîncercarea', async () => {
    let calls = 0;
    mockApi(request, {
      'get /classes': () => {
        calls += 1;
        if (calls === 1) throw httpError(500, { message: 'A apărut o eroare neprevăzută pe server.' });
        return [];
      },
    });
    const user = renderApp();
    await user.click(await screen.findByRole('button', { name: 'Încearcă din nou' }));
    expect(await screen.findByText(/nu a fost publicat încă/)).toBeInTheDocument();
  });

  it('filtrează după tipul clasei', async () => {
    mockApi(request, { 'get /classes': [makeClass(), makeClass({ _id: 'c2', title: 'Circuit', type: 'functional' })] });
    const user = renderApp();
    await screen.findByRole('button', { name: /Yoga lină/ });
    await user.click(screen.getByRole('button', { name: 'Funcțional' }));
    expect(screen.queryByRole('button', { name: /Yoga lină/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Circuit/ })).toBeInTheDocument();
  });
});

describe('rezervarea', () => {
  it('trimite vizitatorul la autentificare', async () => {
    mockApi(request, { 'get /classes': [makeClass()] });
    const dialog = await openClass(renderApp());
    expect(dialog.getByRole('link', { name: /Autentifică-te/ })).toHaveAttribute('href', '/autentificare');
  });

  it('rezervă un loc, trimite tokenul și reîncarcă orarul', async () => {
    let bookings = myBookings();
    memberApi(makeClass(), () => bookings, {
      'post /classes/c1/bookings': () => {
        bookings = myBookings({ booked: [makeClass()] });
        return { _id: 'b1' };
      },
    });
    const user = renderApp();
    const dialog = await openClass(user);
    await user.click(dialog.getByRole('button', { name: 'Rezervă locul' }));
    expect(await screen.findByText('Rezervarea este confirmată.')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /Yoga lină.*Rezervată/ })).toBeInTheDocument();
    const post = request.mock.calls.map(([c]) => c).find((c) => c.method === 'post');
    expect(post.headers.Authorization).toBe('Bearer jeton');
  });

  it('la o clasă plină oferă lista de așteptare și spune poziția', async () => {
    memberApi(makeClass({ freeSpots: 0, waitlistCount: 2 }), myBookings(), {
      'post /classes/c1/waitlist': { position: 3 },
    });
    const user = renderApp();
    const dialog = await openClass(user, /Plină, 2 în așteptare/);
    await user.click(dialog.getByRole('button', { name: 'Intră pe lista de așteptare' }));
    expect(await screen.findByText(/pe locul 3 în lista de așteptare/)).toBeInTheDocument();
  });

  it('un membru în așteptare își vede poziția și poate ieși de pe listă', async () => {
    const leave = vi.fn();
    const gymClass = makeClass({ freeSpots: 0, waitlistCount: 2 });
    memberApi(gymClass, myBookings({ waiting: [gymClass] }), { 'delete /classes/c1/waitlist': leave });
    const user = renderApp();
    const dialog = await openClass(user, /Pe lista de așteptare/);
    expect(dialog.getByText(/pe locul 2/)).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Ieși de pe listă' }));
    await waitFor(() => expect(leave).toHaveBeenCalled());
  });

  it('dacă ultimul loc tocmai s-a ocupat, propune lista de așteptare', async () => {
    memberApi(makeClass({ freeSpots: 1 }), myBookings(), {
      'post /classes/c1/bookings': () => {
        throw httpError(409, { message: 'Clasa este plină.', code: 'CLASS_FULL' });
      },
    });
    const user = renderApp();
    const dialog = await openClass(user);
    await user.click(dialog.getByRole('button', { name: 'Rezervă locul' }));
    expect(await dialog.findByRole('button', { name: 'Intră pe lista de așteptare' })).toBeInTheDocument();
  });

  it('fără abonament valabil, trimite la pagina de abonamente', async () => {
    memberApi(makeClass(), myBookings(), {
      'post /classes/c1/bookings': () => {
        throw httpError(403, { message: 'Nu aveți un abonament valabil.', code: 'NO_MEMBERSHIP' });
      },
    });
    const user = renderApp();
    const dialog = await openClass(user);
    await user.click(dialog.getByRole('button', { name: 'Rezervă locul' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent('Nu aveți un abonament valabil.');
    expect(dialog.getByRole('link', { name: 'Vezi abonamentele' })).toHaveAttribute('href', '/abonamente');
  });

  it('avertizează că anularea târzie consumă o intrare', async () => {
    memberApi(makeClass(), myBookings({ booked: [makeClass()] }, -1), {
      'delete /classes/c1/bookings': { lateCancellation: true, entryCharged: true },
    });
    const user = renderApp();
    const dialog = await openClass(user);
    expect(dialog.getByText(/intrarea se consumă/)).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Anulează rezervarea' }));
    expect(await screen.findByText(/intrarea a fost consumată/)).toBeInTheDocument();
  });
});
