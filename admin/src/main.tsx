import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Amplify } from 'aws-amplify';
import { MantineProvider, createTheme } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { ModalsProvider } from '@mantine/modals';
import '@mantine/core/styles.css';
import '@mantine/notifications/styles.css';
import '@mantine/dates/styles.css';
import '@aws-amplify/ui-react/styles.css';
import './index.css';
import { loadConfig } from './config';
import App from './App';

const theme = createTheme({
  primaryColor: 'hiru',
  colors: {
    // Hiru orange (#d78f26) as a 10-shade Mantine palette.
    hiru: ['#fdf5e8', '#f8e7c9', '#f0cf93', '#e8b65c', '#e1a136', '#d78f26', '#bd7c1f', '#9b6519', '#7a4f14', '#5a3a0e'],
  },
  primaryShade: 5,
  defaultRadius: 'md',
});

const root = createRoot(document.getElementById('root')!);

loadConfig()
  .then((cfg) => {
    Amplify.configure({
      Auth: {
        Cognito: {
          userPoolId: cfg.userPoolId,
          userPoolClientId: cfg.userPoolClientId,
          loginWith: { email: true },
        },
      },
    });
    root.render(
      <StrictMode>
        <MantineProvider theme={theme}>
          <ModalsProvider>
            <Notifications position="top-right" />
            <App />
          </ModalsProvider>
        </MantineProvider>
      </StrictMode>,
    );
  })
  .catch((err: Error) => {
    root.render(<pre style={{ padding: 24, whiteSpace: 'pre-wrap' }}>{err.message}</pre>);
  });
