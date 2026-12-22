/**
 * Connects Amazon SNS to Firebase (Android) and Apple (iOS) push, once the keys exist.
 * Creates or updates the SNS platform applications and saves their ARNs where the API reads them.
 *
 *   npm run push-setup -- --fcm path/to/firebase-service-account.json
 *   npm run push-setup -- --apns path/to/AuthKey_ABC123.p8 --key-id ABC123 --team-id TEAM123456
 *
 * Both can be given in one run. Key files are read here and sent only to AWS; keep them out of git.
 */
import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import {
  CreatePlatformApplicationCommand,
  SetPlatformApplicationAttributesCommand,
  SNSClient,
} from '@aws-sdk/client-sns';
import { GetParameterCommand, PutParameterCommand, SSMClient } from '@aws-sdk/client-ssm';
import { PUSH_CONFIG_PARAM } from '../lib/hiru-calendar-stack';
import { REGION } from './outputs';

const BUNDLE_ID = 'lk.hirutv.calendar';

const { values } = parseArgs({
  options: {
    fcm: { type: 'string' },
    apns: { type: 'string' },
    'key-id': { type: 'string' },
    'team-id': { type: 'string' },
  },
});

if (!values.fcm && !values.apns) {
  console.error('Give --fcm <service-account.json> and/or --apns <AuthKey.p8> --key-id <id> --team-id <team>.');
  process.exit(1);
}
if (values.apns && (!values['key-id'] || !values['team-id'])) {
  console.error('--apns also needs --key-id and --team-id (from the Apple Developer account).');
  process.exit(1);
}

const sns = new SNSClient({ region: REGION });
const ssm = new SSMClient({ region: REGION });

type Config = Partial<Record<'android' | 'ios' | 'ios-sandbox', string>>;
const config: Config = await ssm
  .send(new GetParameterCommand({ Name: PUSH_CONFIG_PARAM }))
  .then((r) => JSON.parse(r.Parameter?.Value ?? '{}') as Config)
  .catch(() => ({}));

/** Creates the platform application, or updates its credentials if it already exists. */
async function upsertApp(
  existing: string | undefined,
  name: string,
  platform: string,
  attributes: Record<string, string>,
): Promise<string> {
  if (existing) {
    await sns.send(new SetPlatformApplicationAttributesCommand({ PlatformApplicationArn: existing, Attributes: attributes }));
    return existing;
  }
  const res = await sns.send(new CreatePlatformApplicationCommand({ Name: name, Platform: platform, Attributes: attributes }));
  return res.PlatformApplicationArn!;
}

if (values.fcm) {
  const json = await readFile(values.fcm, 'utf8');
  const parsed = JSON.parse(json) as { type?: string; project_id?: string };
  if (parsed.type !== 'service_account') throw new Error('The --fcm file must be a Firebase service account JSON.');
  // SNS uses FCM HTTP v1 when the credential is a service account JSON.
  config.android = await upsertApp(config.android, 'hiru-calendar-android', 'GCM', { PlatformCredential: json });
  console.log(`Android (FCM, project ${parsed.project_id}): ${config.android}`);
}

if (values.apns) {
  const key = await readFile(values.apns, 'utf8');
  const attributes = {
    PlatformCredential: key,
    PlatformPrincipal: values['key-id']!,
    ApplePlatformTeamID: values['team-id']!,
    ApplePlatformBundleID: BUNDLE_ID,
  };
  config.ios = await upsertApp(config.ios, 'hiru-calendar-ios', 'APNS', attributes);
  config['ios-sandbox'] = await upsertApp(config['ios-sandbox'], 'hiru-calendar-ios-sandbox', 'APNS_SANDBOX', attributes);
  console.log(`iOS (APNs): ${config.ios}`);
  console.log(`iOS sandbox (Xcode builds): ${config['ios-sandbox']}`);
}

await ssm.send(
  new PutParameterCommand({ Name: PUSH_CONFIG_PARAM, Type: 'String', Value: JSON.stringify(config), Overwrite: true }),
);
console.log(`Saved to SSM ${PUSH_CONFIG_PARAM}. The API picks it up within a few minutes (new Lambda instances).`);
