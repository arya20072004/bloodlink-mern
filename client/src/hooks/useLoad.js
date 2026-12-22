import { useCallback, useEffect, useRef, useState } from 'react';
import { describeError } from '../api/client';

// Loads data when the component appears and whenever `deps` change.
// Returns { data, setData, error, loading, reload }.
export default function useLoad(load, deps) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const latest = useRef(0);

  const run = useCallback(async () => {
    const call = ++latest.current;
    setState((previous) => ({ ...previous, error: null, loading: true }));
    try {
      const data = await load();
      if (call === latest.current) setState({ data, error: null, loading: false });
    } catch (error) {
      // Keep any data already shown, so a failed refresh doesn't blank the page.
      if (call === latest.current) {
        setState((previous) => ({ ...previous, error: describeError(error), loading: false }));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    run();
    return () => {
      latest.current += 1; // Ignore a reply that arrives after the page has gone.
    };
  }, [run]);

  const setData = useCallback(
    (update) =>
      setState((previous) => ({
        ...previous,
        data: typeof update === 'function' ? update(previous.data) : update,
      })),
    []
  );

  return { ...state, setData, reload: run };
}
