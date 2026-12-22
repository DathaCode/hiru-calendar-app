import { useState } from 'react';
import {
  ActionIcon,
  Avatar,
  Badge,
  Button,
  ColorInput,
  Group,
  Loader,
  Modal,
  NumberInput,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconPencil, IconPlus, IconTrash } from '@tabler/icons-react';
import LocalizedFields from '../components/LocalizedFields';
import ImageField from '../components/ImageField';
import { useCollection } from '../hooks/useCollection';
import { confirmDelete, requiredEnglish, textForForm } from '../lib/forms';
import type { Audit, Channel } from '../types';

const SLUG = /^[a-z0-9][a-z0-9-]{1,39}$/;

export default function ChannelsPage() {
  const { items, loading, save, remove } = useCollection<Omit<Channel, 'id'>>('/channels');
  const [editing, setEditing] = useState<(Channel & Audit) | 'new' | null>(null);
  const sorted = [...items].sort((a, b) => a.order - b.order);

  return (
    <Stack maw={1000}>
      <Group justify="space-between">
        <Title order={2}>Channels</Title>
        <Button leftSection={<IconPlus size={16} />} onClick={() => setEditing('new')}>Add channel</Button>
      </Group>
      <Text c="dimmed" size="sm">
        TV and FM channels shown in the app's program line-up. The id is used in the line-up import file and never changes.
      </Text>

      {loading ? (
        <Loader />
      ) : (
        <Table striped withTableBorder highlightOnHover>
          <Table.Thead>
            <Table.Tr>
              <Table.Th w={60}>Order</Table.Th>
              <Table.Th>Channel</Table.Th>
              <Table.Th>Id</Table.Th>
              <Table.Th>Type</Table.Th>
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {sorted.map((c) => (
              <Table.Tr key={c.id}>
                <Table.Td>{c.order}</Table.Td>
                <Table.Td>
                  <Group gap="sm">
                    <Avatar src={c.logo} radius="sm" size="md" color={c.color}>{c.name.en.slice(0, 2)}</Avatar>
                    <div>
                      <Text size="sm" fw={500}>{c.name.en}</Text>
                      <Text size="xs" c="dimmed">{[c.name.si, c.name.ta].filter(Boolean).join(' · ')}</Text>
                    </div>
                  </Group>
                </Table.Td>
                <Table.Td><Text size="sm" ff="monospace">{c.id}</Text></Table.Td>
                <Table.Td><Badge variant="light" color={c.type === 'tv' ? 'blue' : 'grape'}>{c.type.toUpperCase()}</Badge></Table.Td>
                <Table.Td>
                  <Group gap={4} justify="flex-end" wrap="nowrap">
                    <ActionIcon variant="subtle" onClick={() => setEditing(c)} aria-label="Edit"><IconPencil size={18} /></ActionIcon>
                    <ActionIcon variant="subtle" color="red" onClick={() => confirmDelete(c.name.en, () => remove(c.id))} aria-label="Delete">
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
        <ChannelModal
          channel={editing === 'new' ? undefined : editing}
          existingIds={items.map((i) => i.id)}
          nextOrder={Math.max(0, ...items.map((i) => i.order)) + 1}
          onClose={() => setEditing(null)}
          onSave={async (id, data) => {
            if (await save(id, data)) setEditing(null);
          }}
        />
      )}
    </Stack>
  );
}

function ChannelModal({
  channel,
  existingIds,
  nextOrder,
  onClose,
  onSave,
}: {
  channel?: Channel;
  existingIds: string[];
  nextOrder: number;
  onClose: () => void;
  onSave: (id: string, data: Omit<Channel, 'id'>) => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const form = useForm({
    initialValues: {
      id: channel?.id ?? '',
      type: channel?.type ?? 'tv',
      name: textForForm(channel?.name),
      logo: channel?.logo ?? '',
      streamUrl: channel?.streamUrl ?? '',
      color: channel?.color ?? '',
      order: channel?.order ?? nextOrder,
    },
    validate: {
      id: (v) =>
        channel ? null : !SLUG.test(v) ? 'Lowercase letters, numbers and dashes, e.g. gold-fm' : existingIds.includes(v) ? 'This id is already used' : null,
      name: requiredEnglish,
    },
  });

  return (
    <Modal opened onClose={onClose} title={channel ? `Edit ${channel.name.en}` : 'Add channel'} size="lg">
      <form
        onSubmit={form.onSubmit(async ({ id, ...data }) => {
          setSaving(true);
          await onSave(id, data as Omit<Channel, 'id'>);
          setSaving(false);
        })}
      >
        <Stack>
          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <TextInput label="Id" placeholder="gold-fm" disabled={!!channel} required {...form.getInputProps('id')} />
            <div>
              <Text size="sm" fw={500} mb={4}>Type</Text>
              <SegmentedControl fullWidth data={[{ value: 'tv', label: 'TV' }, { value: 'fm', label: 'FM radio' }]} {...form.getInputProps('type')} />
            </div>
          </SimpleGrid>
          <LocalizedFields form={form} path="name" label="Name" required />
          <ImageField label="Logo" {...form.getInputProps('logo')} />
          <SimpleGrid cols={{ base: 1, sm: 3 }}>
            <TextInput label="Live stream / website" placeholder="https://…" {...form.getInputProps('streamUrl')} />
            <ColorInput label="Brand colour" placeholder="#d78f26" {...form.getInputProps('color')} />
            <NumberInput label="Order in app" min={0} max={999} {...form.getInputProps('order')} />
          </SimpleGrid>
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={saving}>Save</Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
