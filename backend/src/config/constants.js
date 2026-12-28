// Valori fixe folosite în mai multe locuri din aplicație.
export const TIME_ZONE = 'Europe/Bucharest';

export const ROLES = ['member', 'trainer', 'admin'];

export const CLASS_TYPES = ['yoga', 'pilates', 'spinning', 'crossfit', 'zumba', 'functional'];

// Listă fixă: „Sala Zen” și „sala zen” ar fi altfel săli diferite la verificarea suprapunerilor.
export const ROOMS = ['Sala Zen', 'Sala Forță', 'Sala Cycling', 'Sala Mare'];

// Pe câte săptămâni se generează orarul din șabloane.
export const SCHEDULE_WEEKS = 4;

// Abonamentele care se pot plăti online. Cel de student cere verificarea carnetului la recepție.
export const ONLINE_PLANS = ['monthly', 'entries12'];

export const FREE_CANCELLATION_HOURS = 2;
export const REMINDER_MINUTES = 60; // mementoul prin e-mail se trimite cu cel mult o oră înainte de clasă
export const ATTENDANCE_OPENS_MINUTES = 30; // prezența se poate nota cu 30 de minute înainte de clasă
