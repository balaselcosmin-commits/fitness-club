import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Încarcă date și expune stările de încărcare și eroare.
 * `load` trebuie memorat cu useCallback; când se schimbă, datele se reîncarcă.
 */
export function useLoad(load) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const request = ++latest.current;
    setState((s) => ({ ...s, error: null, loading: true }));
    try {
      const data = await load();
      // Un răspuns întârziat nu suprascrie unul mai nou (ex. navigare rapidă între săptămâni).
      if (request === latest.current) setState({ data, error: null, loading: false });
    } catch (error) {
      if (request === latest.current) setState({ data: null, error, loading: false });
    }
  }, [load]);

  useEffect(() => {
    reload();
    return () => {
      latest.current += 1;
    };
  }, [reload]);

  return { ...state, reload };
}
