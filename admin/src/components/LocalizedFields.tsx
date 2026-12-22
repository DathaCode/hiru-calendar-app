import { SimpleGrid, Text, TextInput, Textarea } from '@mantine/core';
import type { UseFormReturnType } from '@mantine/form';

interface Props {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  form: UseFormReturnType<any>;
  /** Form path of the { en, si, ta } object, e.g. "title". */
  path: string;
  label: string;
  required?: boolean;
  multiline?: boolean;
}

/** English, Sinhala and Tamil versions of one text. English is the fallback in the app. */
export default function LocalizedFields({ form, path, label, required, multiline }: Props) {
  const Input = multiline ? Textarea : TextInput;
  const extra = multiline ? { autosize: true, minRows: 2, maxRows: 6 } : {};
  return (
    <div>
      <Text size="sm" fw={500} mb={4}>
        {label} {required && <Text span c="red">*</Text>}
      </Text>
      <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="xs">
        <Input placeholder="English" {...extra} {...form.getInputProps(`${path}.en`)} />
        <Input placeholder="සිංහල" lang="si" {...extra} {...form.getInputProps(`${path}.si`)} />
        <Input placeholder="தமிழ்" lang="ta" {...extra} {...form.getInputProps(`${path}.ta`)} />
      </SimpleGrid>
    </div>
  );
}
