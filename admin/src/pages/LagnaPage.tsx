import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Collapse,
  Group,
  Loader,
  Paper,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Textarea,
  Title,
  UnstyledButton,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import { IconDeviceFloppy, IconLanguage } from '@tabler/icons-react';
import { api, errorMessage } from '../api';
import { lagnaArtUrl } from '../../../shared/lagnaArt';
import { LAGNAS, type AnyText, type Lagna, type LagnaReading, type LagnaTone } from '../types';

/** Lagna names and zodiac signs, as Hiru staff know them. */
const LAGNA_INFO: Record<Lagna, { si: string; en: string; sign: string }> = {
  mesha: { si: 'මේෂ', en: 'Mesha (Aries)', sign: '♈' },
  vrushabha: { si: 'වෘෂභ', en: 'Vrushabha (Taurus)', sign: '♉' },
  mithuna: { si: 'මිථුන', en: 'Mithuna (Gemini)', sign: '♊' },
  kataka: { si: 'කටක', en: 'Kataka (Cancer)', sign: '♋' },
  sinha: { si: 'සිංහ', en: 'Sinha (Leo)', sign: '♌' },
  kanya: { si: 'කන්‍යා', en: 'Kanya (Virgo)', sign: '♍' },
  thula: { si: 'තුලා', en: 'Thula (Libra)', sign: '♎' },
  vruschika: { si: 'වෘශ්චික', en: 'Vruschika (Scorpio)', sign: '♏' },
  dhanu: { si: 'ධනු', en: 'Dhanu (Sagittarius)', sign: '♐' },
  makara: { si: 'මකර', en: 'Makara (Capricorn)', sign: '♑' },
  kumbha: { si: 'කුම්භ', en: 'Kumbha (Aquarius)', sign: '♒' },
  meena: { si: 'මීන', en: 'Meena (Pisces)', sign: '♓' },
};

const TONES: { value: LagnaTone; label: string; color: string }[] = [
  { value: 'good', label: 'හිතකර · Favourable', color: 'green' },
  { value: 'mixed', label: 'අභියෝගාත්මක · Challenging', color: 'yellow' },
  { value: 'caution', label: 'අවදානම් · Risky', color: 'red' },
];

interface Draft {
  tone: LagnaTone;
  text: Required<AnyText>;
  luckyColour: Required<AnyText>;
  luckyNumber: string;
}

const emptyText = (): Required<AnyText> => ({ en: '', si: '', ta: '' });
const blank = (): Draft => ({ tone: 'good', text: emptyText(), luckyColour: emptyText(), luckyNumber: '' });
const fill = (t?: AnyText): Required<AnyText> => ({ en: t?.en ?? '', si: t?.si ?? '', ta: t?.ta ?? '' });

type Drafts = Record<Lagna, Draft>;
const blankDrafts = () => Object.fromEntries(LAGNAS.map((l) => [l, blank()])) as Drafts;

/** Today in Sri Lanka (UTC+05:30). */
const sriLankaToday = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

interface DayResponse {
  date: string;
  readings: LagnaReading[];
  updatedAt?: string;
  updatedBy?: string;
}

const written = (d: Draft) => Boolean(d.text.si.trim() || d.text.en.trim() || d.text.ta.trim());

export default function LagnaPage() {
  const [date, setDate] = useState(sriLankaToday);
  const [drafts, setDrafts] = useState<Drafts | null>(null);
  const [saved, setSaved] = useState<DayResponse | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [week, setWeek] = useState<DayResponse[]>([]);
  const [otherLangs, setOtherLangs] = useState(false);

  const loadWeek = useCallback(async () => {
    const today = sriLankaToday();
    setWeek(await api<DayResponse[]>('GET', `/lagna?from=${addDays(today, -3)}&to=${addDays(today, 7)}`));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setDrafts(null);
    api<DayResponse[]>('GET', `/lagna?from=${date}&to=${date}`).then(
      ([day]) => {
        if (cancelled) return;
        const next = blankDrafts();
        for (const r of day?.readings ?? []) {
          next[r.lagna] = {
            tone: r.tone,
            text: fill(r.text),
            luckyColour: fill(r.luckyColour),
            luckyNumber: r.luckyNumber ?? '',
          };
        }
        setDrafts(next);
        setSaved(day ?? null);
        setDirty(false);
      },
      (e) => notifications.show({ color: 'red', title: 'Could not load', message: errorMessage(e) }),
    );
    return () => {
      cancelled = true;
    };
  }, [date]);

  useEffect(() => {
    loadWeek().catch(() => undefined);
  }, [loadWeek]);

  const guardDirty = (go: () => void) => {
    if (!dirty) return go();
    modals.openConfirmModal({
      title: 'Unsaved changes',
      children: <Text size="sm">Your changes to {date} are not saved. Leave without saving?</Text>,
      labels: { confirm: 'Leave', cancel: 'Stay' },
      confirmProps: { color: 'red' },
      onConfirm: go,
    });
  };

  const update = (lagna: Lagna, change: (d: Draft) => Draft) => {
    setDrafts((all) => (all ? { ...all, [lagna]: change(all[lagna]) } : all));
    setDirty(true);
  };

  const save = async () => {
    if (!drafts) return;
    setSaving(true);
    try {
      const readings = LAGNAS.filter((l) => written(drafts[l])).map((l) => ({
        lagna: l,
        tone: drafts[l].tone,
        text: drafts[l].text,
        luckyColour: drafts[l].luckyColour,
        luckyNumber: drafts[l].luckyNumber,
      }));
      const res = await api<DayResponse>('PUT', `/lagna/${date}`, { readings });
      setSaved(res);
      setDirty(false);
      notifications.show({ color: 'green', message: `Saved ${date} (${res.readings.length} of 12). Publish to send it to the app.` });
      loadWeek().catch(() => undefined);
    } catch (e) {
      notifications.show({ color: 'red', title: 'Not saved', message: errorMessage(e), autoClose: 10000 });
    } finally {
      setSaving(false);
    }
  };

  const filled = drafts ? LAGNAS.filter((l) => written(drafts[l])).length : 0;
  const today = sriLankaToday();
  const strip = Array.from({ length: 11 }, (_, i) => addDays(today, i - 3));

  return (
    <Stack>
      <Group justify="space-between">
        <div>
          <Title order={2}>Daily Lagna predictions</Title>
          <Text c="dimmed" size="sm">
            අද දවසේ ලග්න පලාපල. Write in Sinhala; English and Tamil are optional. The app shows the last 3 days
            and up to 7 days ahead, so you can prepare a few days early. Publish after saving.
          </Text>
        </div>
        <Button leftSection={<IconDeviceFloppy size={18} />} onClick={save} loading={saving} disabled={!dirty || !drafts}>
          Save {date}
        </Button>
      </Group>

      <Group align="flex-end">
        <DateInput label="Day" w={180} valueFormat="DD MMM YYYY" value={date} onChange={(v) => v && guardDirty(() => setDate(v))} />
        <Button variant="subtle" onClick={() => guardDirty(() => setDate(addDays(date, -1)))}>← Day</Button>
        <Button variant="subtle" onClick={() => guardDirty(() => setDate(addDays(date, 1)))}>Day →</Button>
        <Button variant="light" leftSection={<IconLanguage size={16} />} onClick={() => setOtherLangs((v) => !v)}>
          {otherLangs ? 'Hide English & Tamil' : 'Add English & Tamil'}
        </Button>
      </Group>

      <SimpleGrid cols={{ base: 4, sm: 11 }} spacing={6}>
        {strip.map((d) => {
          const count = week.find((w) => w.date === d)?.readings.length ?? 0;
          const active = d === date;
          return (
            <UnstyledButton key={d} onClick={() => guardDirty(() => setDate(d))}>
              <Paper withBorder p={6} radius="md" bg={active ? 'hiru.0' : undefined} style={{ borderColor: active ? 'var(--mantine-color-hiru-5)' : undefined }}>
                <Text size="xs" c="dimmed">{d === today ? 'Today' : d.slice(5)}</Text>
                <Badge size="xs" variant="light" color={count === 12 ? 'green' : count ? 'yellow' : 'gray'}>{count}/12</Badge>
              </Paper>
            </UnstyledButton>
          );
        })}
      </SimpleGrid>

      {saved?.updatedAt && (
        <Text size="xs" c="dimmed">
          Last saved {new Date(saved.updatedAt).toLocaleString()} by {saved.updatedBy}
        </Text>
      )}
      {drafts && filled < 12 && (
        <Alert color="yellow" variant="light">
          {filled} of 12 lagnas written. Lagnas left empty don't appear in the app for this day.
        </Alert>
      )}

      {!drafts ? (
        <Loader />
      ) : (
        <SimpleGrid cols={{ base: 1, md: 2 }}>
          {LAGNAS.map((l) => {
            const d = drafts[l];
            const info = LAGNA_INFO[l];
            return (
              <Paper key={l} withBorder p="md" radius="md">
                <Stack gap="xs">
                  <Group justify="space-between">
                    <Group gap="xs">
                      <img src={lagnaArtUrl(l)} alt={info.sign} width={52} height={52} style={{ borderRadius: '50%', boxShadow: '0 2px 8px rgba(122,60,20,.3)' }} />
                      <div>
                        <Text fw={700} lang="si">{info.si} ලග්නය</Text>
                        <Text size="xs" c="dimmed">{info.en}</Text>
                      </div>
                    </Group>
                    {written(d) && <Badge color="green" variant="light">Written</Badge>}
                  </Group>
                  <SegmentedControl
                    size="xs"
                    fullWidth
                    value={d.tone}
                    color={TONES.find((t) => t.value === d.tone)?.color}
                    data={TONES.map((t) => ({ value: t.value, label: t.label }))}
                    onChange={(v) => update(l, (x) => ({ ...x, tone: v as LagnaTone }))}
                  />
                  <Textarea
                    lang="si"
                    placeholder="අද දවසේ පලාපල…"
                    autosize
                    minRows={3}
                    maxRows={8}
                    maxLength={1500}
                    value={d.text.si}
                    onChange={(e) => {
                      const v = e.currentTarget.value;
                      update(l, (x) => ({ ...x, text: { ...x.text, si: v } }));
                    }}
                  />
                  <Collapse expanded={otherLangs}>
                    <Stack gap="xs">
                      <Textarea placeholder="English" autosize minRows={2} maxLength={1500} value={d.text.en}
                        onChange={(e) => { const v = e.currentTarget.value; update(l, (x) => ({ ...x, text: { ...x.text, en: v } })); }} />
                      <Textarea placeholder="தமிழ்" lang="ta" autosize minRows={2} maxLength={1500} value={d.text.ta}
                        onChange={(e) => { const v = e.currentTarget.value; update(l, (x) => ({ ...x, text: { ...x.text, ta: v } })); }} />
                    </Stack>
                  </Collapse>
                  <Group grow>
                    <TextInput size="xs" label="සුබ වර්ණය · Lucky colour" lang="si" maxLength={40} value={d.luckyColour.si}
                      onChange={(e) => { const v = e.currentTarget.value; update(l, (x) => ({ ...x, luckyColour: { ...x.luckyColour, si: v } })); }} />
                    <TextInput size="xs" label="සුබ අංකය · Lucky number" maxLength={20} value={d.luckyNumber}
                      onChange={(e) => { const v = e.currentTarget.value; update(l, (x) => ({ ...x, luckyNumber: v })); }} />
                  </Group>
                  {otherLangs && (
                    <Group grow>
                      <TextInput size="xs" placeholder="Lucky colour (English)" maxLength={40} value={d.luckyColour.en}
                        onChange={(e) => { const v = e.currentTarget.value; update(l, (x) => ({ ...x, luckyColour: { ...x.luckyColour, en: v } })); }} />
                      <TextInput size="xs" placeholder="Lucky colour (தமிழ்)" lang="ta" maxLength={40} value={d.luckyColour.ta}
                        onChange={(e) => { const v = e.currentTarget.value; update(l, (x) => ({ ...x, luckyColour: { ...x.luckyColour, ta: v } })); }} />
                    </Group>
                  )}
                </Stack>
              </Paper>
            );
          })}
        </SimpleGrid>
      )}
    </Stack>
  );
}
