import { Link, Navigate, useLocation } from 'react-router-dom';
import DemoAccounts from '../components/DemoAccounts.jsx';
import Field from '../components/Field.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useForm } from '../hooks/useForm.js';
import { ROLE_HOME } from '../utils/labels.js';
import { validateLogin, validateRegister } from '../utils/validators.js';

/** Aceeași pagină pentru autentificare și înregistrare. */
export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { user, login, register } = useAuth();
  const { state } = useLocation();
  const form = useForm(
    { name: '', email: '', password: '' },
    isRegister ? validateRegister : validateLogin,
    ({ name, email, password }) => (isRegister ? register({ name, email, password }) : login({ email, password })),
  );
  if (user) {
    const back = state?.from && state.from.pathname + state.from.search;
    return <Navigate to={back || ROLE_HOME[user.role]} replace />;
  }
  return (
    <section className="narrow">
      <h1>{isRegister ? 'Creează cont' : 'Autentificare'}</h1>
      <form className="panel stack" onSubmit={form.onSubmit} noValidate>
        {isRegister && <Field label="Nume" autoComplete="name" {...form.field('name')} />}
        <Field label="E-mail" type="email" autoComplete="email" {...form.field('email')} />
        <Field
          label="Parolă"
          type="password"
          hint={isRegister ? 'Minimum 8 caractere' : undefined}
          autoComplete={isRegister ? 'new-password' : 'current-password'}
          {...form.field('password')}
        />
        {form.errors.form && (
          <p className="alert" role="alert">
            {form.errors.form}
          </p>
        )}
        <button type="submit" className="btn btn-primary" disabled={form.busy}>
          {isRegister ? 'Creează cont' : 'Intră în cont'}
        </button>
      </form>
      <p>
        {isRegister ? 'Ai deja cont? ' : 'Nu ai cont? '}
        <Link to={isRegister ? '/autentificare' : '/inregistrare'} state={state}>
          {isRegister ? 'Autentifică-te' : 'Creează unul'}
        </Link>
      </p>
      {!isRegister && import.meta.env.DEV && <DemoAccounts />}
    </section>
  );
}
