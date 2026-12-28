// Toate cererile către API, într-un singur loc. Endpoint-urile sunt descrise în docs/API.md.
import { call } from './client.js';

export const authApi = {
  login: (data) => call('post', '/auth/login', { data }),
  register: (data) => call('post', '/auth/register', { data }),
  me: () => call('get', '/auth/me'),
  qr: () => call('get', '/auth/qr'),
};

export const classesApi = {
  list: (range) => call('get', '/classes', { params: range }),
  book: (id) => call('post', `/classes/${id}/bookings`),
  cancelBooking: (id) => call('delete', `/classes/${id}/bookings`),
  joinWaitlist: (id) => call('post', `/classes/${id}/waitlist`),
  leaveWaitlist: (id) => call('delete', `/classes/${id}/waitlist`),
  myBookings: () => call('get', '/bookings/me'),
};

export const membershipsApi = {
  plans: () => call('get', '/memberships'),
  mine: () => call('get', '/memberships/me'),
  checkout: (plan) => call('post', '/memberships/checkout', { data: { plan } }),
  confirm: (sessionId) => call('post', '/memberships/confirm', { data: { sessionId } }),
};

// Antrenorul și administratorul folosesc aceleași operații, sub prefixe diferite: /trainer și /admin.
export const manageApi = {
  list: (role, range) => call('get', `/${role}/classes`, { params: range }),
  create: (role, data) => call('post', `/${role}/classes`, { data }),
  update: (role, id, data) => call('patch', `/${role}/classes/${id}`, { data }),
  cancel: (role, id) => call('delete', `/${role}/classes/${id}`),
  participants: (role, id) => call('get', `/${role}/classes/${id}/participants`),
  checkIn: (role, token) => call('post', `/${role}/checkin`, { data: { token } }),
  setAttendance: (role, bookingId, attendance) =>
    call('patch', `/${role}/bookings/${bookingId}/attendance`, { data: { attendance } }),
};

export const progressApi = {
  list: () => call('get', '/progress'),
  add: (data) => call('post', '/progress', { data }),
  remove: (id) => call('delete', `/progress/${id}`),
};

export const adminApi = {
  users: (params) => call('get', '/admin/users', { params }),
  updateUser: (id, data) => call('patch', `/admin/users/${id}`, { data }),
  userMemberships: (id) => call('get', `/admin/users/${id}/memberships`),
  addMembership: (user, plan) => call('post', '/admin/memberships', { data: { user, plan } }),
  stats: (days) => call('get', '/admin/stats', { params: { days } }),
  templates: () => call('get', '/admin/templates'),
  addTemplate: (data) => call('post', '/admin/templates', { data }),
  updateTemplate: (id, data) => call('patch', `/admin/templates/${id}`, { data }),
  removeTemplate: (id) => call('delete', `/admin/templates/${id}`),
  generate: () => call('post', '/admin/templates/generate'),
};
