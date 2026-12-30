import { useCallback, useState } from 'react';
import { invoke } from '@forge/bridge';

export function useInvoke() {
  const [error, setError] = useState('');
  const [pending, setPending] = useState(0);

  const call = useCallback(async <T,>(name: string, payload?: Record<string, unknown>): Promise<T | undefined> => {
    setPending((count) => count + 1);
    setError('');
    try {
      return ((await invoke(name, payload)) ?? true) as T;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return undefined;
    } finally {
      setPending((count) => count - 1);
    }
  }, []);

  return { call, error, busy: pending > 0 };
}
