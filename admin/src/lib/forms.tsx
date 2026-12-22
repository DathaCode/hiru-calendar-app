import { modals } from '@mantine/modals';
import { Text } from '@mantine/core';
import type { LocalizedText } from '../types';

/** Form-friendly text: every language present as a string. */
export const textForForm = (t?: Partial<LocalizedText>) => ({ en: t?.en ?? '', si: t?.si ?? '', ta: t?.ta ?? '' });

export const requiredEnglish = (t: { en: string }) => (t.en.trim() ? null : 'English is required');

export function confirmDelete(what: string, onConfirm: () => void) {
  modals.openConfirmModal({
    title: 'Delete?',
    children: <Text size="sm">Delete {what}? It stays in the app until the next publish.</Text>,
    labels: { confirm: 'Delete', cancel: 'Cancel' },
    confirmProps: { color: 'red' },
    onConfirm,
  });
}

export function formatUpdated(at: string, by: string) {
  return `${new Date(at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })} by ${by}`;
}

/** Years offered in year pickers: last year to two years ahead. */
export function yearOptions(): string[] {
  const y = new Date().getFullYear();
  return [y - 1, y, y + 1, y + 2].map(String);
}

/** Props for a Mantine DateInput bound to a "YYYY-MM-DD" string field ('' when empty). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function dateInputProps(form: { getInputProps: (p: string) => any; setFieldValue: (p: string, v: string) => void }, path: string) {
  const props = form.getInputProps(path);
  return {
    ...props,
    value: props.value || null,
    onChange: (v: string | null) => form.setFieldValue(path, v ?? ''),
  };
}
