import { useState } from 'react';
import {
  ActionIcon,
  Badge,
  Button,
  Group,
  Loader,
  Modal,
  SegmentedControl,
  Select,
  SimpleGrid,
  Stack,
  Switch,
  Table,
  Text,
  Title,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import { IconPencil, IconPlus, IconTrash } from '@tabler/icons-react';
import LocalizedFields from '../components/LocalizedFields';
import { newId, useCollection } from '../hooks/useCollection';
import { confirmDelete, dateInputProps, requiredEnglish, textForForm, yearOptions } from '../lib/forms';
import type { Audit, SpecialDay } from '../types';

export default function HolidaysPage() {
  const [year, setYear] = useState(() => {
    // In December, start on next year.
    const now = new Date();
    return String(now.getFullYear() + (now.getMonth() === 11 ? 1 : 0));
  });
  const { items, loading, save, remove } = useCollection<SpecialDay>(`/holidays/${year}`);
  const [editing, setEditing] = useState<(SpecialDay & Audit) | 'new' | null>(null);
  const sorted = [...items].sort((a, b) => a.date.localeCompare(b.date));
  const missing = items.filter((d) => !d.name.si || !d.name.ta).length;

  return (
    <Stack maw={1000}>
      <Group justify="space-between">
        <Group>
          <Title order={2}>Holidays & Poya</Title>
          <Select w={110} data={yearOptions()} value={year} onChange={(v) => v && setYear(v)} allowDeselect={false} />
        </Group>
        <Button leftSection={<IconPlus size={16} />} onClick={() => setEditing('new')}>Add day</Button>
      </Group>
      <Text c="dimmed" size="sm">
        Check every date against the Government gazette and the CBSL bank holiday list. One date can have several entries (e.g. Vesak Poya and May Day).
        {missing > 0 && ` ${missing} entr${missing === 1 ? 'y needs' : 'ies need'} Sinhala or Tamil names.`}
      </Text>

      {loading ? (
        <Loader />
      ) : sorted.length === 0 ? (
        <Text c="dimmed">No days for {year} yet.</Text>
      ) : (
        <Table striped withTableBorder highlightOnHover>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Date</Table.Th>
              <Table.Th>Name</Table.Th>
              <Table.Th>Type</Table.Th>
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {sorted.map((d) => (
              <Table.Tr key={d.id}>
                <Table.Td>
                  <Text size="sm" fw={500}>{d.date}</Text>
                  <Text size="xs" c="dimmed">{new Date(`${d.date}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'long' })}</Text>
                </Table.Td>
                <Table.Td>
                  <Text size="sm">{d.name.en}</Text>
                  <Text size="xs" c="dimmed">{[d.name.si, d.name.ta].filter(Boolean).join(' · ') || '—'}</Text>
                </Table.Td>
                <Table.Td>
                  <Group gap={4}>
                    <Badge variant="light" color={d.type === 'poya' ? 'hiru' : 'yellow'}>{d.type === 'poya' ? 'Poya' : 'Public & bank'}</Badge>
                    {d.mercantile && <Badge variant="light" color="orange">Mercantile</Badge>}
                  </Group>
                </Table.Td>
                <Table.Td>
                  <Group gap={4} justify="flex-end" wrap="nowrap">
                    <ActionIcon variant="subtle" onClick={() => setEditing(d)} aria-label="Edit"><IconPencil size={18} /></ActionIcon>
                    <ActionIcon variant="subtle" color="red" onClick={() => confirmDelete(`${d.date} ${d.name.en}`, () => remove(d.id))} aria-label="Delete">
                      <IconTrash size={18} />
                    </ActionIcon>
                  </Group>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}

      {editing && (
        <DayModal
          year={year}
          day={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
          onSave={async (data) => {
            if (await save(editing === 'new' ? newId() : editing.id, data)) setEditing(null);
          }}
        />
      )}
    </Stack>
  );
}

function DayModal({
  year,
  day,
  onClose,
  onSave,
}: {
  year: string;
  day?: SpecialDay;
  onClose: () => void;
  onSave: (data: SpecialDay) => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const form = useForm({
    initialValues: {
      date: day?.date ?? '',
      type: day?.type ?? 'holiday',
      mercantile: day?.mercantile ?? false,
      name: textForForm(day?.name),
    },
    validate: {
      date: (v) => (!v ? 'Date is required' : !v.startsWith(year) ? `Must be in ${year}` : null),
      name: requiredEnglish,
    },
  });

  return (
    <Modal opened onClose={onClose} title={day ? 'Edit day' : `Add a day in ${year}`} size="lg">
      <form
        onSubmit={form.onSubmit(async (values) => {
          setSaving(true);
          await onSave(values as SpecialDay);
          setSaving(false);
        })}
      >
        <Stack>
          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <DateInput label="Date" required valueFormat="DD MMM YYYY" defaultDate={`${year}-01-01`} {...dateInputProps(form, 'date')} />
            <div>
              <Text size="sm" fw={500} mb={4}>Type</Text>
              <SegmentedControl
                fullWidth
                data={[
                  { value: 'poya', label: 'Poya' },
                  { value: 'holiday', label: 'Public & bank holiday' },
                ]}
                {...form.getInputProps('type')}
              />
            </div>
          </SimpleGrid>
          <Switch label="Also a mercantile holiday" {...form.getInputProps('mercantile', { type: 'checkbox' })} />
          <LocalizedFields form={form} path="name" label="Name" required />
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={saving}>Save</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
