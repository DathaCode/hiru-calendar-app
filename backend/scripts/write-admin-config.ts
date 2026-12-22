/**
 * Writes admin/public/config.json from the deployed stack, so `npm run dev` in admin/
 * talks to the real Cognito pool and API. Usage: npm run admin-config
 */
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { REGION, stackOutputs } from './outputs';

const out = await stackOutputs();
const config = {
  region: REGION,
  userPoolId: out.UserPoolId,
  userPoolClientId: out.UserPoolClientId,
  apiUrl: out.ApiUrl,
  contentUrl: out.ContentUrl,
};
const missing = Object.entries(config).filter(([, v]) => !v).map(([k]) => k);
if (missing.length) throw new Error(`Stack outputs missing: ${missing.join(', ')}. Has the stack been deployed?`);

const file = join(import.meta.dirname, '../../admin/public/config.json');
await writeFile(file, JSON.stringify(config, null, 2) + '\n');
console.log(`Wrote ${file}`);
