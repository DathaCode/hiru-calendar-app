import { useState } from 'react';
import { Button, FileButton, Group, Image, Stack, Text, TextInput } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconUpload, IconX } from '@tabler/icons-react';
import { errorMessage, uploadImage } from '../api';

interface Props {
  label: string;
  value?: string;
  onChange: (url: string) => void;
  error?: React.ReactNode;
}

/** Image URL with an upload button. Uploads go to the content CDN. */
export default function ImageField({ label, value = '', onChange, error }: Props) {
  const [busy, setBusy] = useState(false);

  const upload = async (file: File | null) => {
    if (!file) return;
    setBusy(true);
    try {
      onChange(await uploadImage(file));
    } catch (e) {
      notifications.show({ color: 'red', title: 'Upload failed', message: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Stack gap={6}>
      <Group align="flex-end" gap="xs">
        <TextInput
          label={label}
          placeholder="https://…"
          value={value}
          onChange={(e) => onChange(e.currentTarget.value)}
          error={error}
          style={{ flex: 1 }}
        />
        <FileButton onChange={upload} accept="image/jpeg,image/png,image/webp">
          {(props) => (
            <Button {...props} loading={busy} variant="light" leftSection={<IconUpload size={16} />}>
              Upload
            </Button>
          )}
        </FileButton>
        {value && (
          <Button variant="subtle" color="gray" onClick={() => onChange('')} aria-label="Remove image">
            <IconX size={16} />
          </Button>
        )}
      </Group>
      {value && <Image src={value} alt="" h={120} w="auto" fit="contain" radius="sm" />}
      {!value && <Text size="xs" c="dimmed">JPEG, PNG or WebP, up to 5 MB.</Text>}
    </Stack>
  );
}
