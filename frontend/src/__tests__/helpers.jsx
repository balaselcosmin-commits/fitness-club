import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from '../App.jsx';
import { AuthProvider } from '../context/AuthContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import { nowLocal } from '../utils/time.js';

/**
 * Răspunsuri simulate pentru axios: { 'get /classes': conținutul câmpului `data` sau funcție(config) }.
 * O funcție poate arunca `httpError(status, body)`.
 */
export function mockApi(request, routes) {
  request.mockImplementation(async (config) => {
    const handler = routes[`${config.method} ${config.url}`];
    if (handler === undefined) throw new Error(`Cerere neașteptată: ${config.method} ${config.url}`);
    // API-ul răspunde mereu cu { success, data }.
    return { data: { success: true, data: typeof handler === 'function' ? handler(config) : handler } };
  });
}
export const httpError = (status, body) => Object.assign(new Error('HTTP'), { response: { status, data: body } });

export function renderApp(path = '/orar') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <ToastProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
  return userEvent.setup();
}

export function signIn(role = 'member') {
  localStorage.setItem('fitness-club-token', 'jeton');
  return { _id: 'u1', name: 'Ioana Marin', role };
}

/** O clasă de săptămâna viitoare, ora 18:00 la București. */
export function makeClass(extra = {}) {
  const start = nowLocal().startOf('week').plus({ weeks: 1 }).set({ hour: 18 });
  return {
    _id: 'c1',
    title: 'Yoga lină',
    type: 'yoga',
    room: 'Sala Zen',
    trainer: { _id: 't1', name: 'Ana' },
    startsAt: start.toUTC().toISO(),
    endsAt: start.plus({ hours: 1 }).toUTC().toISO(),
    capacity: 10,
    bookedCount: 4,
    freeSpots: 6,
    waitlistCount: 0,
    status: 'scheduled',
    ...extra,
  };
}

/** Răspunsul de la /bookings/me; `hours` = peste câte ore se termină anularea gratuită. */
export function myBookings({ booked = [], waiting = [], history = [] } = {}, hours = 24) {
  const freeCancellationUntil = new Date(Date.now() + hours * 3_600_000).toISOString();
  return {
    upcoming: booked.map((gymClass) => ({
      _id: `b-${gymClass._id}`,
      status: 'booked',
      gymClass,
      freeCancellationUntil,
    })),
    waitlist: waiting.map((gymClass) => ({ _id: `w-${gymClass._id}`, gymClass, position: 2 })),
    history,
  };
}
