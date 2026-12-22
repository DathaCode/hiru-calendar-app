import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  FileButton,
  Group,
  Loader,
  Modal,
  Paper,
  ScrollArea,
  Select,
  SimpleGrid,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
  UnstyledButton,
} from '@mantine/core';
import { DateInput, TimeInput } from '@mantine/dates';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import { IconCopy, IconDownload, IconFileImport, IconPlus, IconTrash } from '@tabler/icons-react';
import { api, errorMessage } from '../api';
import { newId, useCollection } from '../hooks/useCollection';
import { parseScheduleFile, TEMPLATE_CSV, type ImportResult } from '../lib/importSchedule';
import type { Channel, ProgramSlot } from '../types';

interface DaySummary {
  date: string;
  slots: ProgramSlot[];
  updatedAt?: string;
  updatedBy?: string;
}

const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const todayIso = () => new Date().toISOString().slice(0, 10);
const weekdayShort = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' });

/** Slot as edited in the table: every text present. */
type EditSlot = { id: string; start: string; end: string; en: string; si: string; ta: string; category: string; description?: ProgramSlot['description'] };
const toEdit = (s: ProgramSlot): EditSlot => ({
  id: s.id,
  start: s.start,
  end: s.end ?? '',
  en: s.title.en,
  si: s.title.si ?? '',
  ta: s.title.ta ?? '',
  category: s.category ?? '',
  description: s.description,
});
const fromEdit = (s: EditSlot) => ({
  id: s.id,
  start: s.start,
  end: s.end,
  title: { en: s.en, si: s.si, ta: s.ta },
  category: s.category,
  description: s.description,
});

export default function ProgramsPage() {
  const { items: channels, loading: channelsLoading } = useCollection<Omit<Channel, 'id'>>('/channels');
  const [pickedChannel, setChannel] = useState<string | null>(null);
  const [weekStart, setWeekStart] = useState(todayIso());
  const [selected, setSelected] = useState(todayIso());
  const [loaded, setLoaded] = useState<{ key: string; days: DaySummary[] } | null>(null);
  /** Unsaved edits to the selected day; null when nothing changed. */
  const [edits, setEdits] = useState<{ key: string; slots: EditSlot[] } | null>(null);
  const [saving, setSaving] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const sortedChannels = useMemo(() => [...channels].sort((a, b) => a.order - b.order), [channels]);
  const channel = pickedChannel ?? sortedChannels[0]?.id ?? null;

  const weekDates = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart]);
  const weekKey = `${channel}|${weekDates[0]}`;
  const week = loaded?.key === weekKey ? loaded.days : null; // null while loading

  const loadWeek = useCallback(async () => {
    if (!channel) return;
    const key = `${channel}|${weekDates[0]}`;
    try {
      const days = await api<DaySummary[]>('GET', `/programs/${channel}?from=${weekDates[0]}&to=${weekDates[6]}`);
      setLoaded({ key, days });
    } catch (e) {
      notifications.show({ color: 'red', title: 'Could not load the line-up', message: errorMessage(e) });
      setLoaded({ key, days: [] });
    }
  }, [channel, weekDates]);

  useEffect(() => {
    void loadWeek();
  }, [loadWeek]);

  // The selected day: unsaved edits if there are any, otherwise what is saved.
  const dayKey = `${channel}|${selected}`;
  const dirty = edits?.key === dayKey;
  const slots = dirty ? edits.slots : (week?.find((d) => d.date === selected)?.slots ?? []).map(toEdit);
  const setSlots = (next: EditSlot[]) => setEdits({ key: dayKey, slots: next });

  const guardDirty = (next: () => void) => {
    const action = () => {
      setEdits(null);
      next();
    };
    if (!dirty) return action();
    modals.openConfirmModal({
      title: 'Discard unsaved changes?',
      children: <Text size="sm">You changed {selected} but didn't save it.</Text>,
      labels: { confirm: 'Discard', cancel: 'Keep editing' },
      confirmProps: { color: 'red' },
      onConfirm: action,
    });
  };

  const update = (id: string, patch: Partial<EditSlot>) =>
    setSlots(slots.map((s) => (s.id === id ? { ...s, ...patch } : s)));

  const saveDay = async (date = selected, daySlots = slots.map(fromEdit)) => {
    setSaving(true);
    try {
      if (daySlots.length === 0) await api('DELETE', `/programs/${channel}/${date}`);
      else await api('PUT', `/programs/${channel}/${date}`, { slots: daySlots });
      notifications.show({ color: 'green', message: `Saved ${date}. Publish to send it to the app.` });
      setEdits(null);
      await loadWeek();
      return true;
    } catch (e) {
      notifications.show({ color: 'red', title: 'Not saved', message: errorMessage(e), autoClose: 10000 });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const copyToNextDay = () => {
    const target = addDays(selected, 1);
    const hasTarget = week?.some((d) => d.date === target && d.slots.length > 0);
    const run = async () => {
      if (await saveDay(target, slots.map((s) => ({ ...fromEdit(s), id: newId() })))) {
        if (!weekDates.includes(target)) setWeekStart(target);
        setSelected(target);
      }
    };
    if (!hasTarget) return void run();
    modals.openConfirmModal({
      title: `Replace ${target}?`,
      children: <Text size="sm">{target} already has programs. Copying replaces them.</Text>,
      labels: { confirm: 'Replace', cancel: 'Cancel' },
      onConfirm: run,
    });
  };

  if (channelsLoading) return <Loader />;
  if (channels.length === 0) {
    return <Alert color="yellow" title="No channels yet">Add TV and FM channels on the Channels page first.</Alert>;
  }

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>Program line-up</Title>
        <Group>
          <Button
            variant="default"
            leftSection={<IconDownload size={16} />}
            component="a"
            href={`data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE_CSV)}`}
            download="hiru-lineup-template.csv"
          >
            Template
          </Button>
          <Button leftSection={<IconFileImport size={16} />} onClick={() => setImportOpen(true)}>
            Import CSV / Excel
          </Button>
        </Group>
      </Group>

      <Group align="flex-end">
        <Select
          label="Channel"
          w={220}
          allowDeselect={false}
          data={sortedChannels.map((c) => ({ value: c.id, label: `${c.name.en} (${c.type.toUpperCase()})` }))}
          value={channel}
          onChange={(v) => v && guardDirty(() => setChannel(v))}
        />
        <DateInput
          label="Week starting"
          w={180}
          valueFormat="DD MMM YYYY"
          value={weekStart}
          onChange={(v) => v && guardDirty(() => { setWeekStart(v); setSelected(v); })}
        />
        <Button variant="subtle" onClick={() => guardDirty(() => { setWeekStart(addDays(weekStart, -7)); setSelected(addDays(weekStart, -7)); })}>← Week</Button>
        <Button variant="subtle" onClick={() => guardDirty(() => { setWeekStart(addDays(weekStart, 7)); setSelected(addDays(weekStart, 7)); })}>Week →</Button>
      </Group>

      <SimpleGrid cols={7} spacing={6}>
        {weekDates.map((d) => {
          const count = week?.find((w) => w.date === d)?.slots.length ?? 0;
          const active = d === selected;
          return (
            <UnstyledButton key={d} onClick={() => guardDirty(() => setSelected(d))}>
              <Paper withBorder p="xs" radius="md" bg={active ? 'hiru.0' : undefined} style={{ borderColor: active ? 'var(--mantine-color-hiru-5)' : undefined }}>
                <Text size="xs" c="dimmed">{weekdayShort(d)}</Text>
                <Text fw={600}>{d.slice(5)}</Text>
                {week === null ? (
                  <Loader size="xs" />
                ) : (
                  <Badge size="xs" variant="light" color={count ? 'green' : 'gray'}>{count ? `${count} programs` : 'empty'}</Badge>
                )}
              </Paper>
            </UnstyledButton>
          );
        })}
      </SimpleGrid>

      <Paper withBorder p="md" radius="md">
        <Group justify="space-between" mb="sm">
          <Text fw={600}>
            {new Date(`${selected}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}
            {dirty && <Badge ml="sm" color="orange" variant="light">Unsaved</Badge>}
          </Text>
          <Group gap="xs">
            <Button variant="default" size="xs" leftSection={<IconCopy size={14} />} disabled={!slots.length || dirty} onClick={copyToNextDay}>
              Copy to next day
            </Button>
            <Button
              size="xs"
              variant="light"
              leftSection={<IconPlus size={14} />}
              onClick={() => {
                const last = slots[slots.length - 1];
                setSlots([...slots, { id: newId(), start: last?.end || '', end: '', en: '', si: '', ta: '', category: '' }]);
              }}
            >
              Add program
            </Button>
            <Button size="xs" loading={saving} disabled={!dirty} onClick={() => void saveDay()}>
              Save day
            </Button>
          </Group>
        </Group>

        {slots.length === 0 ? (
          <Text c="dimmed" size="sm">No programs for this day. Add them one by one or import a file.</Text>
        ) : (
          <ScrollArea>
            <Table miw={900} verticalSpacing={4}>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th w={100}>Start</Table.Th>
                  <Table.Th w={100}>End</Table.Th>
                  <Table.Th>Title (English) *</Table.Th>
                  <Table.Th>සිංහල</Table.Th>
                  <Table.Th>தமிழ்</Table.Th>
                  <Table.Th w={120}>Category</Table.Th>
                  <Table.Th w={40} />
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {slots.map((s) => (
                  <Table.Tr key={s.id}>
                    <Table.Td><TimeInput size="xs" value={s.start} onChange={(e) => update(s.id, { start: e.currentTarget.value })} /></Table.Td>
                    <Table.Td><TimeInput size="xs" value={s.end} onChange={(e) => update(s.id, { end: e.currentTarget.value })} /></Table.Td>
                    <Table.Td><TextInput size="xs" value={s.en} onChange={(e) => update(s.id, { en: e.currentTarget.value })} error={!s.en.trim()} /></Table.Td>
                    <Table.Td><TextInput size="xs" lang="si" value={s.si} onChange={(e) => update(s.id, { si: e.currentTarget.value })} /></Table.Td>
                    <Table.Td><TextInput size="xs" lang="ta" value={s.ta} onChange={(e) => update(s.id, { ta: e.currentTarget.value })} /></Table.Td>
                    <Table.Td><TextInput size="xs" value={s.category} onChange={(e) => update(s.id, { category: e.currentTarget.value })} /></Table.Td>
                    <Table.Td>
                      <ActionIcon variant="subtle" color="red" aria-label="Remove" onClick={() => setSlots(slots.filter((x) => x.id !== s.id))}>
                        <IconTrash size={16} />
                      </ActionIcon>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </ScrollArea>
        )}
      </Paper>

      {importOpen && (
        <ImportModal
          channelIds={channels.map((c) => c.id)}
          onClose={() => setImportOpen(false)}
          onDone={() => {
            setImportOpen(false);
            void loadWeek();
          }}
        />
      )}
    </Stack>
  );
}

function ImportModal({ channelIds, onClose, onDone }: { channelIds: string[]; onClose: () => void; onDone: () => void }) {
  const [result, setResult] = useState<ImportResult | null>(null);
  const [fileName, setFileName] = useState('');
  const [progress, setProgress] = useState<number | null>(null);

  const pick = async (file: File | null) => {
    if (!file) return;
    setFileName(file.name);
    try {
      setResult(await parseScheduleFile(file, channelIds));
    } catch (e) {
      notifications.show({ color: 'red', title: 'Could not read the file', message: errorMessage(e) });
    }
  };

  const run = async () => {
    if (!result) return;
    let done = 0;
    setProgress(0);
    const failed: string[] = [];
    for (const day of result.days) {
      try {
        await api('PUT', `/programs/${day.channel}/${day.date}`, { slots: day.slots });
      } catch (e) {
        failed.push(`${day.channel} ${day.date}: ${errorMessage(e)}`);
      }
      setProgress(++done);
    }
    if (failed.length) {
      notifications.show({ color: 'red', title: `${failed.length} day(s) not imported`, message: failed.join('\n'), autoClose: false });
    } else {
      notifications.show({ color: 'green', title: 'Imported', message: `${done} channel-days saved. Publish to send them to the app.` });
    }
    onDone();
  };

  return (
    <Modal opened onClose={onClose} title="Import line-up" size="lg">
      <Stack>
        <Text size="sm">
          Columns: <code>channel, date, start, end, title_en, title_si, title_ta, description_en, description_si, description_ta, category</code>.
          Each channel-day in the file <b>replaces</b> what is saved for that day. Channel ids: {channelIds.join(', ')}.
        </Text>
        <FileButton onChange={pick} accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet">
          {(props) => <Button {...props} variant="light" leftSection={<IconFileImport size={16} />}>{fileName || 'Choose a .csv or .xlsx file'}</Button>}
        </FileButton>

        {result && (
          <>
            <Text size="sm">
              {result.rows} rows → <b>{result.days.length}</b> channel-days, {result.days.reduce((n, d) => n + d.slots.length, 0)} programs.
            </Text>
            {result.errors.length > 0 && (
              <Alert color="red" title={`${result.errors.length} row(s) will be skipped`}>
                <ScrollArea.Autosize mah={160}>
                  {result.errors.map((e) => (
                    <Text size="xs" key={e.row}>Row {e.row}: {e.message}</Text>
                  ))}
                </ScrollArea.Autosize>
              </Alert>
            )}
            <ScrollArea.Autosize mah={200}>
              {result.days.map((d) => (
                <Text size="xs" key={`${d.channel}${d.date}`}>{d.channel} · {d.date} · {d.slots.length} programs</Text>
              ))}
            </ScrollArea.Autosize>
          </>
        )}

        <Group justify="flex-end">
          <Button variant="default" onClick={onClose} disabled={progress !== null}>Cancel</Button>
          <Button onClick={run} disabled={!result?.days.length} loading={progress !== null}>
            {progress !== null ? `Saving ${progress}/${result?.days.length}` : 'Import'}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
