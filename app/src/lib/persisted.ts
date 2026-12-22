import { useEffect, useSyncExternalStore } from 'react';
import { Preferences } from '@capacitor/preferences';

/**
 * A value saved on the phone (Capacitor Preferences) that React components can read.
 * Loads once, on first use; every set() saves straight away.
 */
export class PersistedValue<T> {
  private value: T;
  private listeners = new Set<() => void>();
  private loading: Promise<void> | null = null;
  private readonly key: string;

  constructor(key: string, initial: T) {
    this.key = key;
    this.value = initial;
  }

  load(): Promise<void> {
    this.loading ??= Preferences.get({ key: this.key }).then(({ value }) => {
      if (!value) return;
      try {
        this.value = JSON.parse(value) as T;
        this.emit();
      } catch {
        /* corrupt value: keep the initial one */
      }
    });
    return this.loading;
  }

  get = (): T => this.value;

  async set(next: T | ((prev: T) => T)): Promise<void> {
    await this.load();
    this.value = typeof next === 'function' ? (next as (prev: T) => T)(this.value) : next;
    this.emit();
    await Preferences.set({ key: this.key, value: JSON.stringify(this.value) });
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private emit() {
    this.listeners.forEach((l) => l());
  }
}

export function usePersisted<T>(store: PersistedValue<T>): T {
  useEffect(() => {
    void store.load();
  }, [store]);
  return useSyncExternalStore(store.subscribe, store.get);
}
