import { useMemo, useState } from 'react';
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
  TextInput,
  Title,
} from '@mantine/core';
import { DateInput, TimeInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import { IconPencil, IconPlus, IconTrash } from '@tabler/icons-react';
import LocalizedFields from '../components/LocalizedFields';
import ImageField from '../components/ImageField';
import { newId, useCollection } from '../hooks/useCollection';
import { confirmDelete, dateInputProps, formatUpdated, requiredEnglish, textForForm } from '../lib/forms';
import type { Audit, Channel, HiruEvent } from '../types';

type EventForm = ReturnType<typeof toForm>;

function toForm(e?: Partial<HiruEvent>) {
  return {
    title: textForForm(e?.title),
    date: e?.date ?? '',
    time: e?.time ?? '',
    endDate: e?.endDate ?? '',
    venue: textForForm(e?.venue),
    description: textForForm(e?.description),
    presentedBy: e?.presentedBy ?? '',
    image: e?.image ?? '',
    link: e?.link ?? '',
    featured: e?.featured ?? false,
  };
}

const today = () => new Date().toISOString().slice(0, 10);

export default function EventsPage() {
  const { items, loading, save, remove } = useCollection<Omit<HiruEvent, 'id'>>('/events');
  const { items: channels } = useCollection<Channel>('/channels');
  const [editing, setEditing] = useState<(HiruEvent & Audit) | 'new' | null>(null);
  const [show, setShow] = useState<'upcoming' | 'past'>('upcoming');

  const visible = useMemo(() => {
    const t = today();
    return items
      .filter((e) => (show === 'upcoming' ? (e.endDate ?? e.date) >= t : (e.endDate ?? e.date) < t))
      .sort((a, b) => (show === 'upcoming' ? 1 : -1) * (a.date + (a.time ?? '')).localeCompare(b.date + (b.time ?? '')));
  }, [items, show]);

  const channelName = (id?: string) => channels.find((c) => c.id === id)?.name.en ?? id;

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>Events</Title>
        <Button leftSection={<IconPlus size={16} />} onClick={() => setEditing('new')}>
          Add event
        </Button>
      </Group>
      <SegmentedControl
        w="fit-content"
        value={show}
        onChange={(v) => setShow(v as 'upcoming' | 'past')}
        data={[
          { value: 'upcoming', label: 'Upcoming' },
          { value: 'past', label: 'Past' },
        ]}
      />

      {loading ? (
        <Loader />
      ) : visible.length === 0 ? (
        <Text c="dimmed">No {show} events.</Text>
      ) : (
        <Table striped highlightOnHover withTableBorder>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Date</Table.Th>
              <Table.Th>Event</Table.Th>
              <Table.Th>Venue</Table.Th>
              <Table.Th>By</Table.Th>
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {visible.map((e) => (
              <Table.Tr key={e.id}>
                <Table.Td>
                  <Text size="sm" fw={500}>{e.date}</Text>
                  <Text size="xs" c="dimmed">{e.time ?? ''}{e.endDate ? ` → ${e.endDate}` : ''}</Text>
                </Table.Td>
                <Table.Td>
                  <Group gap={6}>
                    <Text size="sm" fw={500}>{e.title.en}</Text>
                    {e.featured && <Badge size="xs">Featured</Badge>}
                    {(!e.title.si || !e.title.ta) && <Badge size="xs" color="yellow" variant="light">Translation missing</Badge>}
                  </Group>
                  <Text size="xs" c="dimmed">{formatUpdated(e.updatedAt, e.updatedBy)}</Text>
                </Table.Td>
                <Table.Td><Text size="sm">{e.venue?.en}</Text></Table.Td>
                <Table.Td><Text size="sm">{channelName(e.presentedBy)}</Text></Table.Td>
                <Table.Td>
                  <Group gap={4} justify="flex-end" wrap="nowrap">
                    <ActionIcon variant="subtle" onClick={() => setEditing(e)} aria-label="Edit"><IconPencil size={18} /></ActionIcon>
                    <ActionIcon variant="subtle" color="red" onClick={() => confirmDelete(`"${e.title.en}"`, () => remove(e.id))} aria-label="Delete">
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
        <EventModal
          event={editing === 'new' ? undefined : editing}
          channels={channels}
          onClose={() => setEditing(null)}
          onSave={async (data) => {
            const ok = await save(editing === 'new' ? newId() : editing.id, data);
            if (ok) setEditing(null);
          }}
        />
      )}
    </Stack>
  );
}

function EventModal({
  event,
  channels,
  onClose,
  onSave,
}: {
  event?: HiruEvent;
  channels: Channel[];
  onClose: () => void;
  onSave: (data: EventForm) => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const form = useForm({
    initialValues: toForm(event),
    validate: {
      title: requiredEnglish,
      date: (v) => (v ? null : 'Date is required'),
      endDate: (v, values) => (v && v < values.date ? 'End date must be on or after the start date' : null),
    },
  });

  return (
    <Modal opened onClose={onClose} title={event ? 'Edit event' : 'Add event'} size="xl">
      <form
        onSubmit={form.onSubmit(async (values) => {
          setSaving(true);
          await onSave(values);
          setSaving(false);
        })}
      >
        <Stack>
          <LocalizedFields form={form} path="title" label="Title" required />
          <SimpleGrid cols={{ base: 1, sm: 3 }}>
            <DateInput label="Date" required valueFormat="DD MMM YYYY" clearable {...dateInputProps(form, 'date')} />
            <TimeInput label="Start time" description="24-hour, Sri Lanka time" {...form.getInputProps('time')} />
            <DateInput label="End date" description="For events over several days" valueFormat="DD MMM YYYY" clearable {...dateInputProps(form, 'endDate')} />
          </SimpleGrid>
          <LocalizedFields form={form} path="venue" label="Venue" />
          <LocalizedFields form={form} path="description" label="Description" multiline />
          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <Select
              label="Presented by"
              clearable
              data={channels.map((c) => ({ value: c.id, label: c.name.en }))}
              {...form.getInputProps('presentedBy')}
              onChange={(v) => form.setFieldValue('presentedBy', v ?? '')}
            />
            <TextInput label="Tickets / details link" placeholder="https://…" {...form.getInputProps('link')} />
          </SimpleGrid>
          <ImageField label="Image" {...form.getInputProps('image')} />
          <Switch label="Featured (large banner at the top of Events)" {...form.getInputProps('featured', { type: 'checkbox' })} />
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={saving}>Save</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
