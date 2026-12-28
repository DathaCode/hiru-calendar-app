import { useCallback, useEffect, useState } from 'react';
import { Alert, Anchor, Badge, Button, Card, Group, Loader, Stack, Table, Text, Title } from '@mantine/core';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import { IconCloudUpload, IconRefresh } from '@tabler/icons-react';
import { api, errorMessage } from '../api';
import { getConfig } from '../config';
import { useMe } from '../me';
import type { PublishPreview } from '../types';

const STATUS_COLOR = { new: 'green', changed: 'blue', removed: 'gray' } as const;

/** Explains a content file path in plain words. */
function describe(path: string): string {
  let m;
  if (path === 'channels.json') return 'Channel list';
  if (path === 'events.json') return 'Events';
  if ((m = /^holidays\/(\d{4})\.json$/.exec(path))) return `Holidays & Poya ${m[1]}`;
  if ((m = /^nekath\/(\d{4})\.json$/.exec(path))) return `Avurudu Nekath ${m[1]}`;
  if ((m = /^lagna\/(\d{4}-\d{2}-\d{2})\.json$/.exec(path))) return `Lagna predictions ${m[1]}`;
  if ((m = /^programs\/([^/]+)\/(.+)\.json$/.exec(path))) return `Line-up: ${m[1]}, ${m[2]}`;
  return path;
}

export default function PublishPage() {
  const me = useMe();
  const [preview, setPreview] = useState<PublishPreview | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setPreview(await api<PublishPreview>('GET', '/publish'));
    } catch (e) {
      notifications.show({ color: 'red', title: 'Could not check changes', message: errorMessage(e) });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const doPublish = async () => {
    setBusy(true);
    try {
      const res = await api<{ changes: unknown[] }>('POST', '/publish');
      notifications.show({
        color: 'green',
        title: 'Published',
        message: `${res.changes.length} file(s) updated. Phones pick them up next time the app opens.`,
      });
      await load();
    } catch (e) {
      notifications.show({ color: 'red', title: 'Publish failed', message: errorMessage(e), autoClose: 10000 });
    } finally {
      setBusy(false);
    }
  };

  const confirmPublish = () =>
    modals.openConfirmModal({
      title: 'Publish to the app?',
      children: <Text size="sm">Everyone using Hiru Calendar will see these changes within a few minutes.</Text>,
      labels: { confirm: 'Publish now', cancel: 'Cancel' },
      onConfirm: doPublish,
    });

  const changes = preview?.changes ?? [];

  return (
    <Stack maw={900}>
      <Group justify="space-between">
        <Title order={2}>Publish</Title>
        <Button variant="subtle" leftSection={<IconRefresh size={16} />} onClick={() => { setPreview(null); void load(); }}>
          Check again
        </Button>
      </Group>
      <Text c="dimmed">
        Edits are saved as drafts. Nothing reaches the app until a publisher presses Publish.
      </Text>

      {!preview ? (
        <Loader />
      ) : (
        <>
          <Card withBorder>
            <Group justify="space-between">
              <div>
                <Text fw={600}>{changes.length === 0 ? 'Everything is published' : `${changes.length} change(s) waiting`}</Text>
                <Text size="sm" c="dimmed">
                  {preview.publishedAt
                    ? `Last published ${new Date(preview.publishedAt).toLocaleString('en-GB')} by ${preview.publishedBy}`
                    : 'Never published yet'}
                </Text>
              </div>
              {me.canPublish ? (
                <Button leftSection={<IconCloudUpload size={18} />} disabled={changes.length === 0} loading={busy} onClick={confirmPublish}>
                  Publish
                </Button>
              ) : (
                <Badge color="gray" variant="light">Only publishers can publish</Badge>
              )}
            </Group>
          </Card>

          {changes.length > 0 && (
            <Table striped withTableBorder>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>What</Table.Th>
                  <Table.Th>Change</Table.Th>
                  <Table.Th>Version</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {changes.map((c) => (
                  <Table.Tr key={c.path}>
                    <Table.Td>
                      <Text size="sm">{describe(c.path)}</Text>
                      <Text size="xs" c="dimmed">{c.path}</Text>
                    </Table.Td>
                    <Table.Td>
                      <Badge color={STATUS_COLOR[c.status]} variant="light">{c.status}</Badge>
                    </Table.Td>
                    <Table.Td>{c.version}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          )}

          <Alert variant="light" color="gray" title="Published files">
            <Anchor href={`${getConfig().contentUrl}/manifest.json`} target="_blank" size="sm">
              {getConfig().contentUrl}/manifest.json
            </Anchor>
          </Alert>
        </>
      )}
    </Stack>
  );
}
