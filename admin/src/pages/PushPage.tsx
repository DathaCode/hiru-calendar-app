import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  Group,
  Loader,
  SegmentedControl,
  Select,
  SimpleGrid,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core';
import { DateInput, TimeInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import { IconSend, IconX } from '@tabler/icons-react';
import { api, errorMessage } from '../api';
import LocalizedFields from '../components/LocalizedFields';
import { useMe } from '../me';
import { dateInputProps, requiredEnglish, textForForm } from '../lib/forms';
import type { Audit, HiruEvent, LocalizedText, PushTopic } from '../types';

const TOPICS: { value: PushTopic; label: string }[] = [
  { value: 'events', label: 'Concerts and events' },
  { value: 'programs', label: 'Programs and shows' },
  { value: 'avurudu', label: 'Avurudu and Nekath' },
  { value: 'holidays', label: 'Holidays and Poya days' },
];

const SCREENS = [
  { value: '/calendar', label: 'Calendar' },
  { value: '/events', label: 'Events list' },
  { value: '/programs', label: 'Program line-up' },
  { value: '/avurudu', label: 'Avurudu' },
  { value: '/lagna', label: 'Lagna predictions' },
];

interface PushRecord extends Audit {
  topic: PushTopic;
  title: LocalizedText;
  body: LocalizedText;
  route?: string;
  status: 'sent' | 'scheduled' | 'cancelled' | 'failed';
  sendAt?: string;
  sentAt?: string;
  error?: string;
}

const STATUS_COLOR = { sent: 'green', scheduled: 'blue', cancelled: 'gray', failed: 'red' } as const;

const TITLE_MAX = 80;
const BODY_MAX = 240;

export default function PushPage() {
  const me = useMe();
  const [history, setHistory] = useState<PushRecord[] | null>(null);
  const [events, setEvents] = useState<HiruEvent[]>([]);
  const [sending, setSending] = useState(false);
  const [today] = useState(() => new Date());

  const load = useCallback(async () => {
    try {
      setHistory(await api<PushRecord[]>('GET', '/push'));
    } catch (e) {
      notifications.show({ color: 'red', title: 'Could not load push history', message: errorMessage(e) });
      setHistory([]);
    }
  }, []);

  useEffect(() => {
    void load();
    void api<HiruEvent[]>('GET', '/events')
      .then((list) => setEvents(list.sort((a, b) => a.date.localeCompare(b.date))))
      .catch(() => {});
  }, [load]);

  const form = useForm({
    initialValues: {
      topic: 'events' as PushTopic,
      title: textForForm(undefined),
      body: textForForm(undefined),
      route: '/events',
      when: 'now' as 'now' | 'later',
      date: '',
      time: '',
    },
    validate: {
      title: (v: LocalizedText) =>
        requiredEnglish(v) ?? (Object.values(v).some((s) => s && s.length > TITLE_MAX) ? `At most ${TITLE_MAX} characters` : null),
      body: (v: LocalizedText) =>
        requiredEnglish(v) ?? (Object.values(v).some((s) => s && s.length > BODY_MAX) ? `At most ${BODY_MAX} characters` : null),
      date: (v, all) => (all.when === 'later' && !v ? 'Pick a date' : null),
      time: (v, all) => (all.when === 'later' && !/^\d{2}:\d{2}$/.test(v) ? 'Pick a time' : null),
    },
  });

  const routeOptions = [
    ...SCREENS,
    ...events
      .filter((e) => (e.endDate ?? e.date) >= today.toISOString().slice(0, 10))
      .map((e) => ({ value: `/events/${e.id}`, label: `Event: ${e.title.en} (${e.date})` })),
  ];

  const submit = form.onSubmit((values) => {
    const topic = TOPICS.find((t) => t.value === values.topic)!.label;
    const sendAt = values.when === 'later' ? `${values.date}T${values.time}` : '';
    modals.openConfirmModal({
      title: sendAt ? 'Schedule this push?' : 'Send this push now?',
      children: (
        <Text size="sm">
          Everyone who follows <b>{topic}</b> gets “{values.title.en}”
          {sendAt ? ` at ${values.time} on ${values.date} (Sri Lanka time)` : ' right away'}. A sent push can’t be taken back.
        </Text>
      ),
      labels: { confirm: sendAt ? 'Schedule' : 'Send now', cancel: 'Cancel' },
      onConfirm: async () => {
        setSending(true);
        try {
          await api('POST', '/push', {
            topic: values.topic,
            title: values.title,
            body: values.body,
            route: values.route,
            sendAt,
          });
          notifications.show({ color: 'green', title: sendAt ? 'Scheduled' : 'Sent', message: values.title.en });
          form.reset();
          await load();
        } catch (e) {
          notifications.show({ color: 'red', title: 'Not sent', message: errorMessage(e), autoClose: false });
        } finally {
          setSending(false);
        }
      },
    });
  });

  const cancel = (p: PushRecord) =>
    modals.openConfirmModal({
      title: 'Cancel this scheduled push?',
      children: <Text size="sm">“{p.title.en}” will not be sent.</Text>,
      labels: { confirm: 'Cancel push', cancel: 'Keep it' },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          await api('DELETE', `/push/${encodeURIComponent(p.id)}`);
          await load();
        } catch (e) {
          notifications.show({ color: 'red', title: 'Could not cancel', message: errorMessage(e) });
        }
      },
    });

  return (
    <Stack maw={1000}>
      <Title order={2}>Push notifications</Title>
      <Text c="dimmed" size="sm">
        Sends a notification to phones that follow a topic. Each phone gets the text in its own language
        (English if a translation is missing). Use it sparingly: too many pushes make people turn them off.
      </Text>

      {me.canPublish ? (
        <Card withBorder>
          <form onSubmit={submit}>
            <Stack>
              <SimpleGrid cols={{ base: 1, sm: 2 }}>
                <Select label="Topic" data={TOPICS} allowDeselect={false} {...form.getInputProps('topic')} />
                <Select
                  label="Tapping it opens"
                  data={routeOptions}
                  searchable
                  allowDeselect={false}
                  {...form.getInputProps('route')}
                />
              </SimpleGrid>
              <LocalizedFields form={form} path="title" label={`Title (max ${TITLE_MAX})`} required />
              <LocalizedFields form={form} path="body" label={`Message (max ${BODY_MAX})`} required multiline />
              <SegmentedControl
                w={260}
                data={[
                  { value: 'now', label: 'Send now' },
                  { value: 'later', label: 'Schedule' },
                ]}
                {...form.getInputProps('when')}
              />
              {form.values.when === 'later' && (
                <SimpleGrid cols={{ base: 1, sm: 2 }} maw={520}>
                  <DateInput label="Date" valueFormat="DD MMM YYYY" minDate={today} {...dateInputProps(form, 'date')} />
                  <TimeInput label="Time" description="24-hour, Sri Lanka time" {...form.getInputProps('time')} />
                </SimpleGrid>
              )}
              <Group justify="flex-end">
                <Button type="submit" loading={sending} leftSection={<IconSend size={16} />}>
                  {form.values.when === 'later' ? 'Schedule push' : 'Send push'}
                </Button>
              </Group>
            </Stack>
          </form>
        </Card>
      ) : (
        <Alert color="gray">Only publishers can send pushes. You can see what was sent below.</Alert>
      )}

      <Title order={4}>Sent and scheduled</Title>
      {!history ? (
        <Loader />
      ) : history.length === 0 ? (
        <Text c="dimmed">No pushes yet.</Text>
      ) : (
        <Table striped withTableBorder>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>When</Table.Th>
              <Table.Th>Topic</Table.Th>
              <Table.Th>Title</Table.Th>
              <Table.Th>Status</Table.Th>
              <Table.Th>By</Table.Th>
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {history.map((p) => (
              <Table.Tr key={p.id}>
                <Table.Td>
                  <Text size="sm">
                    {p.status === 'scheduled' || p.status === 'cancelled'
                      ? p.sendAt?.replace('T', ' ')
                      : new Date(p.sentAt ?? p.updatedAt).toLocaleString()}
                  </Text>
                </Table.Td>
                <Table.Td>{TOPICS.find((t) => t.value === p.topic)?.label ?? p.topic}</Table.Td>
                <Table.Td>
                  <Text size="sm" fw={500}>{p.title.en}</Text>
                  <Text size="xs" c="dimmed" lineClamp={1}>{p.body.en}</Text>
                </Table.Td>
                <Table.Td>
                  <Badge color={STATUS_COLOR[p.status]} title={p.error}>{p.status}</Badge>
                </Table.Td>
                <Table.Td><Text size="xs">{p.updatedBy}</Text></Table.Td>
                <Table.Td>
                  {p.status === 'scheduled' && me.canPublish && (
                    <Button size="xs" variant="subtle" color="red" leftSection={<IconX size={14} />} onClick={() => cancel(p)}>
                      Cancel
                    </Button>
                  )}
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}
    </Stack>
  );
}
