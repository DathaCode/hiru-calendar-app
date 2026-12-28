import { useEffect, useState } from 'react';
import { BrowserRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { Authenticator } from '@aws-amplify/ui-react';
import { AppShell, Badge, Burger, Group, Loader, NavLink as MNavLink, Stack, Text, Title, Button, Alert } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import {
  IconAntenna,
  IconBroadcast,
  IconCalendarEvent,
  IconCloudUpload,
  IconBell,
  IconLogout,
  IconMoonStars,
  IconSparkles,
  IconSun,
} from '@tabler/icons-react';
import { api, errorMessage } from './api';
import type { Me } from './types';
import { MeContext } from './me';
import PublishPage from './pages/PublishPage';
import EventsPage from './pages/EventsPage';
import ChannelsPage from './pages/ChannelsPage';
import HolidaysPage from './pages/HolidaysPage';
import NekathPage from './pages/NekathPage';
import LagnaPage from './pages/LagnaPage';
import ProgramsPage from './pages/ProgramsPage';
import PushPage from './pages/PushPage';


const NAV = [
  { to: '/publish', label: 'Publish', icon: IconCloudUpload },
  { to: '/events', label: 'Events', icon: IconSparkles },
  { to: '/programs', label: 'Program line-up', icon: IconBroadcast },
  { to: '/lagna', label: 'Lagna predictions', icon: IconMoonStars },
  { to: '/channels', label: 'Channels', icon: IconAntenna },
  { to: '/holidays', label: 'Holidays & Poya', icon: IconCalendarEvent },
  { to: '/nekath', label: 'Avurudu Nekath', icon: IconSun },
  { to: '/push', label: 'Push notifications', icon: IconBell },
];

function Shell({ signOut }: { signOut: () => void }) {
  const [opened, { toggle, close }] = useDisclosure();
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Me>('GET', '/me').then(setMe, (e) => setError(errorMessage(e)));
  }, []);

  if (error) {
    return (
      <Stack p="xl" maw={560} mx="auto">
        <Alert color="red" title="Could not load your account">{error}</Alert>
        <Button onClick={signOut} variant="light">Sign out</Button>
      </Stack>
    );
  }
  if (!me) return <Loader m="xl" />;

  if (!me.canEdit) {
    return (
      <Stack p="xl" maw={560} mx="auto">
        <Alert color="yellow" title="No access yet">
          Your account ({me.username}) is not in the editors or publishers group. Ask an administrator to add you.
        </Alert>
        <Button onClick={signOut} variant="light">Sign out</Button>
      </Stack>
    );
  }

  return (
    <MeContext.Provider value={me}>
      <AppShell header={{ height: 60 }} navbar={{ width: 240, breakpoint: 'sm', collapsed: { mobile: !opened } }} padding="lg">
        <AppShell.Header>
          <Group h="100%" px="md" justify="space-between">
            <Group gap="sm">
              <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" />
              <Title order={4}>Hiru Calendar Admin</Title>
            </Group>
            <Group gap="sm">
              <Text size="sm" c="dimmed" visibleFrom="sm">{me.username}</Text>
              <Badge variant="light" color={me.canPublish ? 'hiru' : 'gray'}>
                {me.canPublish ? 'Publisher' : 'Editor'}
              </Badge>
              <Button variant="subtle" size="xs" leftSection={<IconLogout size={16} />} onClick={signOut}>
                Sign out
              </Button>
            </Group>
          </Group>
        </AppShell.Header>
        <AppShell.Navbar p="sm">
          {NAV.map((n) => (
            <MNavLink
              key={n.to}
              component={NavLink}
              to={n.to}
              label={n.label}
              leftSection={<n.icon size={18} />}
              onClick={close}
            />
          ))}
        </AppShell.Navbar>
        <AppShell.Main>
          <Routes>
            <Route path="/publish" element={<PublishPage />} />
            <Route path="/events" element={<EventsPage />} />
            <Route path="/programs" element={<ProgramsPage />} />
            <Route path="/channels" element={<ChannelsPage />} />
            <Route path="/holidays" element={<HolidaysPage />} />
            <Route path="/nekath" element={<NekathPage />} />
            <Route path="/lagna" element={<LagnaPage />} />
            <Route path="/push" element={<PushPage />} />
            <Route path="*" element={<Navigate to="/publish" replace />} />
          </Routes>
        </AppShell.Main>
      </AppShell>
    </MeContext.Provider>
  );
}

const signInComponents = {
  Header: () => (
    <div className="signin-header">
      <Title order={3}>Hiru Calendar Admin</Title>
      <Text size="sm" c="dimmed">Staff only</Text>
    </div>
  ),
};

export default function App() {
  return (
    <Authenticator hideSignUp components={signInComponents}>
      {({ signOut }) => (
        <BrowserRouter>
          <Shell signOut={() => signOut?.()} />
        </BrowserRouter>
      )}
    </Authenticator>
  );
}
