// Validarea de pe client reflectă schemele Zod din backend/src/validators.
// Fiecare funcție întoarce un obiect { câmp: mesaj }, gol dacă datele sunt corecte.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const clean = (errors) => Object.fromEntries(Object.entries(errors).filter(([, message]) => message));
const outside = (value, min, max) => value === '' || !Number.isInteger(Number(value)) || value < min || value > max;

export const validateLogin = ({ email, password }) =>
  clean({
    email: !EMAIL.test(email.trim()) && 'Introdu o adresă de e-mail validă',
    password: !password && 'Introdu parola',
  });

export const validateRegister = ({ name, email, password }) =>
  clean({
    name: name.trim().length < 2 && 'Numele are minimum 2 caractere',
    email: !EMAIL.test(email.trim()) && 'Introdu o adresă de e-mail validă',
    password:
      (password.length < 8 && 'Parola are minimum 8 caractere') ||
      (new TextEncoder().encode(password).length > 72 && 'Parola este prea lungă'),
  });

export const validateClass = (v, { needsTrainer, recurring }) =>
  clean({
    title: v.title.trim().length < 2 && 'Titlul are minimum 2 caractere',
    trainer: needsTrainer && !v.trainer && 'Alege antrenorul',
    date: !recurring && !v.date && 'Alege data',
    startTime: !v.startTime && 'Alege ora',
    durationMinutes: outside(v.durationMinutes, 15, 240) && 'Între 15 și 240 de minute',
    capacity: outside(v.capacity, 1, 200) && 'Între 1 și 200 de locuri',
  });
