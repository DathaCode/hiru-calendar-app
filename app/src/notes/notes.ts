import { useMemo } from 'react';
import { PersistedValue, usePersisted } from '../lib/persisted';

/** A personal note on a day. Stored only on the phone. */
export interface Note {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  text: string;
  /** HH:mm in the phone's time; set when the note has a reminder. */
  remindAt?: string;
  updatedAt: string;
}

const store = new PersistedValue<Note[]>('notes', []);

export const newNoteId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export async function saveNote(note: Note): Promise<void> {
  await store.set((prev) => [...prev.filter((n) => n.id !== note.id), note]);
}

export async function deleteNote(id: string): Promise<void> {
  await store.set((prev) => prev.filter((n) => n.id !== id));
}

export function useNotes(): Note[] {
  return usePersisted(store);
}

/** Notes grouped by date, each day's notes oldest first. */
export function useNotesByDate(): Map<string, Note[]> {
  const notes = useNotes();
  return useMemo(() => {
    const map = new Map<string, Note[]>();
    for (const n of [...notes].sort((a, b) => a.updatedAt.localeCompare(b.updatedAt))) {
      map.set(n.date, [...(map.get(n.date) ?? []), n]);
    }
    return map;
  }, [notes]);
}
