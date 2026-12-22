import { useCallback, useEffect, useState } from 'react';
import { notifications } from '@mantine/notifications';
import { api, errorMessage } from '../api';
import type { Audit } from '../types';

/** Loads a list from the API and offers save and delete. */
export function useCollection<T>(path: string | null) {
  const [items, setItems] = useState<(T & Audit)[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (!path) return;
    setLoading(true);
    try {
      setItems(await api<(T & Audit)[]>('GET', path));
    } catch (e) {
      notifications.show({ color: 'red', title: 'Could not load', message: errorMessage(e) });
    } finally {
      setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    void reload();
  }, [reload]);

  /** Returns true on success; shows the error otherwise. */
  const save = async (id: string, data: unknown): Promise<boolean> => {
    try {
      const saved = await api<T & Audit>('PUT', `${path}/${encodeURIComponent(id)}`, data);
      setItems((prev) => [...prev.filter((i) => i.id !== id), saved]);
      notifications.show({ color: 'green', message: 'Saved. Publish to send it to the app.' });
      return true;
    } catch (e) {
      notifications.show({ color: 'red', title: 'Not saved', message: errorMessage(e), autoClose: 10000 });
      return false;
    }
  };

  const remove = async (id: string) => {
    try {
      await api('DELETE', `${path}/${encodeURIComponent(id)}`);
      setItems((prev) => prev.filter((i) => i.id !== id));
      notifications.show({ message: 'Deleted. Publish to remove it from the app.' });
    } catch (e) {
      notifications.show({ color: 'red', title: 'Not deleted', message: errorMessage(e) });
    }
  };

  return { items, loading, reload, save, remove };
}

export const newId = () => crypto.randomUUID().replace(/-/g, '').slice(0, 16);
