import { useState } from 'react';
import {
  ActionIcon,
  Badge,
  Button,
  Checkbox,
  Group,
  Loader,
  Modal,
  NumberInput,
  Select,
  SimpleGrid,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core';
import { DateInput, TimeInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import { IconPencil, IconPlus, IconTrash } from '@tabler/icons-react';
import LocalizedFields from '../components/LocalizedFields';
import { newId, useCollection } from '../hooks/useCollection';
import { confirmDelete, dateInputProps, requiredEnglish, textForForm, yearOptions } from '../lib/forms';
import type { Audit, NekathItem } from '../types';

export default function NekathPage() {
  const [year, setYear] = useState(() => {
    // After Avurudu season, start on next year.
    const now = new Date();
    return String(now.getFullYear() + (now.getMonth() >= 5 ? 1 : 0));
  });
  const { items, loading, save, remove } = useCollection<Omit<NekathItem, 'id'>>(`/nekath/${year}`);
  const [editing, setEditing] = useState<(NekathItem & Audit) | 'new' | null>(null);
  const sorted = [...items].sort((a, b) => a.order - b.order || a.at.localeCompare(b.at));

  return (
    <Stack maw={1000}>
      <Group justify="space-between">
        <Group>
          <Title order={2}>Avurudu Nekath</Title>
          <Select w={110} data={yearOptions()} value={year} onChange={(v) => v && setYear(v)} allowDeselect={false} />
        </Group>
        <Button leftSection={<IconPlus size={16} />} onClick={() => setEditing('new')}>Add Nekath time</Button>
      </Group>
      <Text c="dimmed" size="sm">
        Enter the official auspicious times in Sri Lanka time, in the order they happen. The app shows a countdown and reminders.
      </Text>

      {loading ? (
        <Loader />
      ) : sorted.length === 0 ? (
        <Text c="dimmed">No Nekath times for {year} yet.</Text>
      ) : (
        <Table striped withTableBorder highlightOnHover>
          <Table.Thead>
            <Table.Tr>
              <Table.Th w={50}>#</Table.Th>
              <Table.Th>When</Table.Th>
              <Table.Th>Nekatha</Table.Th>
              <Table.Th>Direction / colour</Table.Th>
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {sorted.map((n) => (
              <Table.Tr key={n.id}>
                <Table.Td>{n.order}</Table.Td>
                <Table.Td>
                  <Text size="sm" fw={500}>{n.at.slice(0, 10)}</Text>
                  <Text size="sm">{n.at.slice(11)}</Text>
                </Table.Td>
                <Table.Td>
                  <Text size="sm" fw={500}>
                    {n.title.en}{' '}
                    {n.highlight && <Badge size="xs" color="orange">Countdown</Badge>}
                  </Text>
                  <Text size="xs" c="dimmed">{[n.title.si, n.title.ta].filter(Boolean).join(' · ') || '—'}</Text>
                </Table.Td>
                <Table.Td>
                  <Text size="sm">{[n.direction?.en, n.colour?.en].filter(Boolean).join(' · ')}</Text>
                </Table.Td>
                <Table.Td>
                  <Group gap={4} justify="flex-end" wrap="nowrap">
                    <ActionIcon variant="subtle" onClick={() => setEditing(n)} aria-label="Edit"><IconPencil size={18} /></ActionIcon>
                    <ActionIcon variant="subtle" color="red" onClick={() => confirmDelete(n.title.en, () => remove(n.id))} aria-label="Delete">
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
        <NekathModal
          year={year}
          item={editing === 'new' ? undefined : editing}
          nextOrder={Math.max(0, ...items.map((i) => i.order)) + 1}
          onClose={() => setEditing(null)}
          onSave={async (data) => {
            if (await save(editing === 'new' ? newId() : editing.id, data)) setEditing(null);
          }}
        />
      )}
    </Stack>
  );
}

function NekathModal({
  year,
  item,
  nextOrder,
  onClose,
  onSave,
}: {
  year: string;
  item?: NekathItem;
  nextOrder: number;
  onClose: () => void;
  onSave: (data: Omit<NekathItem, 'id'>) => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const form = useForm({
    initialValues: {
      date: item?.at.slice(0, 10) ?? '',
      time: item?.at.slice(11) ?? '',
      title: textForForm(item?.title),
      description: textForForm(item?.description),
      direction: textForForm(item?.direction),
      colour: textForForm(item?.colour),
      order: item?.order ?? nextOrder,
      highlight: item?.highlight ?? false,
    },
    validate: {
      date: (v) => (!v ? 'Date is required' : !v.startsWith(year) ? `Must be in ${year}` : null),
      time: (v) => (/^\d{2}:\d{2}$/.test(v) ? null : 'Time is required'),
      title: requiredEnglish,
    },
  });

  return (
    <Modal opened onClose={onClose} title={item ? 'Edit Nekath time' : `Add a Nekath time for ${year}`} size="xl">
      <form
        onSubmit={form.onSubmit(async ({ date, time, ...rest }) => {
          setSaving(true);
          await onSave({ ...rest, at: `${date}T${time}` } as Omit<NekathItem, 'id'>);
          setSaving(false);
        })}
      >
        <Stack>
          <LocalizedFields form={form} path="title" label="Nekatha" required />
          <SimpleGrid cols={{ base: 1, sm: 3 }}>
            <DateInput label="Date" required valueFormat="DD MMM YYYY" defaultDate={`${year}-04-01`} {...dateInputProps(form, 'date')} />
            <TimeInput label="Time" required description="24-hour, Sri Lanka time" {...form.getInputProps('time')} />
            <NumberInput label="Order" min={0} max={999} {...form.getInputProps('order')} />
          </SimpleGrid>
          <LocalizedFields form={form} path="description" label="Description" multiline />
          <LocalizedFields form={form} path="direction" label="Direction to face" />
          <LocalizedFields form={form} path="colour" label="Auspicious colour" />
          <Checkbox
            label="Countdown to this time"
            description="The app's Avurudu screen counts down to it (normally the dawn of the New Year). Tick one per year."
            {...form.getInputProps('highlight', { type: 'checkbox' })}
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={saving}>Save</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
