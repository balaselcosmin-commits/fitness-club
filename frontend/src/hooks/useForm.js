import { useState } from 'react';

/**
 * Valori, erori și trimitere pentru un formular cu validare pe client.
 * `submit` primește valorile și o funcție care golește formularul.
 */
export function useForm(initial, validate, submit) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const field = (name) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: (e) => setValues((v) => ({ ...v, [name]: e.target.value })),
  });

  const onSubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const found = validate(values);
    setErrors(found);
    const [first] = Object.keys(found);
    if (first) {
      form.elements[first]?.focus();
      return;
    }
    setBusy(true);
    try {
      await submit(values, () => setValues(initial));
    } catch (err) {
      // Serverul poate găsi greșeli pe care clientul nu le vede: le arătăm lângă câmpurile lor.
      const byField = Object.fromEntries((err.details ?? []).map((d) => [d.field, d.message]));
      setErrors({ ...byField, form: err.message });
    } finally {
      setBusy(false);
    }
  };

  return { errors, busy, field, onSubmit };
}
