/** Written by the deploy (and by `npm run admin-config` in backend/ for local development). */
export interface AdminConfig {
  region: string;
  userPoolId: string;
  userPoolClientId: string;
  apiUrl: string;
  contentUrl: string;
}

let config: AdminConfig | null = null;

export async function loadConfig(): Promise<AdminConfig> {
  const res = await fetch('/config.json', { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(
      'config.json not found. For local development run "npm run admin-config" in the backend folder.',
    );
  }
  config = (await res.json()) as AdminConfig;
  return config;
}

export function getConfig(): AdminConfig {
  if (!config) throw new Error('Config not loaded');
  return config;
}
