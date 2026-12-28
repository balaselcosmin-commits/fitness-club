import { useId } from 'react';

/** Câmp de formular cu etichetă și eroare legate accesibil. `as="select"` pentru liste. */
export default function Field({ label, error, hint, as: Tag = 'input', children, ...props }) {
  const id = useId();
  const note = error || hint;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Tag id={id} aria-invalid={Boolean(error)} aria-describedby={note ? `${id}-note` : undefined} {...props}>
        {children}
      </Tag>
      {note && (
        <p id={`${id}-note`} className={error ? 'field-error' : 'field-hint'}>
          {note}
        </p>
      )}
    </div>
  );
}
