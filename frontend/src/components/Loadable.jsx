/** Afișează explicit stările de încărcare, eroare și listă goală. */
export default function Loadable({ state, empty, isEmpty = (d) => Array.isArray(d) && !d.length, children }) {
  const { data, error, loading, reload } = state;
  if (error) {
    return (
      <div className="state" role="alert">
        <p>{error.message}</p>
        <button type="button" className="btn btn-quiet" onClick={reload}>
          Încearcă din nou
        </button>
      </div>
    );
  }
  if (loading && data === null)
    return (
      <p className="state" role="status">
        Se încarcă…
      </p>
    );
  if (isEmpty(data)) return <div className="state">{empty}</div>;
  return (
    <div aria-busy={loading} className={loading ? 'refreshing' : undefined}>
      {children(data)}
    </div>
  );
}
