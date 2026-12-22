/**
 * One-time setup after the first deploy: copies the holiday data bundled in the app
 * and the Hiru TV / Hiru FM channels into the database.
 *
 *   npm run seed            skips anything that already has data
 *   npm run seed -- --force overwrites holidays from the app's files
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { HolidayYear, Manifest } from '../../shared/content';
import type { PublishMeta } from '../lambda/api/build';
import { REGION, stackOutputs } from './outputs';

const force = process.argv.includes('--force');
const CONTENT_DIR = path.join(import.meta.dirname, '../../app/public/content');
const ASSETS_DIR = path.join(import.meta.dirname, '../../app/public/assets');
const BY = 'seed-script';

async function main() {
  const out = await stackOutputs();
  const table = out.TableName;
  const bucket = out.ContentBucketName;
  const contentUrl = out.ContentUrl;
  const doc = DynamoDBDocumentClient.from(new DynamoDBClient({ region: REGION }), {
    marshallOptions: { removeUndefinedValues: true },
  });
  const s3 = new S3Client({ region: REGION });
  const now = new Date().toISOString();

  const hasItems = async (pk: string) => {
    const res = await doc.send(
      new QueryCommand({ TableName: table, KeyConditionExpression: 'pk = :pk', ExpressionAttributeValues: { ':pk': pk }, Limit: 1 }),
    );
    return (res.Items ?? []).length > 0;
  };
  const put = (pk: string, sk: string, data: unknown) =>
    doc.send(new PutCommand({ TableName: table, Item: { pk, sk, data, updatedAt: now, updatedBy: BY } }));

  // ---- Holidays from the app's bundled files ----
  const manifest = JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, 'manifest.json'), 'utf8')) as Manifest;
  const metaItem = await doc.send(new GetCommand({ TableName: table, Key: { pk: 'META', sk: 'publish' } }));
  const meta: PublishMeta = (metaItem.Item?.data as PublishMeta) ?? { files: {} };

  for (const [file, info] of Object.entries(manifest.files)) {
    const m = /^holidays\/(\d{4})\.json$/.exec(file);
    if (!m) continue;
    const pk = `HOLIDAY#${m[1]}`;
    if (!force && (await hasItems(pk))) {
      console.log(`Holidays ${m[1]}: already in the database, skipped`);
      continue;
    }
    const data = JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, file), 'utf8')) as HolidayYear;
    let n = 0;
    for (const day of data.days) {
      n++;
      await put(pk, `${day.date}-${n}`, { date: day.date, type: day.type, mercantile: day.mercantile, name: day.name });
    }
    console.log(`Holidays ${m[1]}: ${n} entries added`);
    // Phones already have this file as version `info.version` inside the app.
    // Record that, so the first publish uploads it as a higher version and phones pick it up.
    if (!meta.files[file]) meta.files[file] = { version: info.version, hash: 'bundled-in-app' };
  }
  await put('META', 'publish', meta);

  // ---- Channels: Hiru TV and Hiru FM; staff add the rest in the admin panel ----
  if (!(await hasItems('CHANNEL'))) {
    const channels = [
      { id: 'hiru-tv', type: 'tv', name: { en: 'Hiru TV', si: 'හිරු TV', ta: 'ஹிரு TV' }, logoFile: 'logo.png', order: 1 },
      { id: 'hiru-fm', type: 'fm', name: { en: 'Hiru FM', si: 'හිරු FM', ta: 'ஹிரு FM' }, logoFile: 'hiru_fm_logo.png', order: 2 },
    ];
    for (const ch of channels) {
      const key = `media/channels/${ch.id}.png`;
      await s3.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: fs.readFileSync(path.join(ASSETS_DIR, ch.logoFile)),
          ContentType: 'image/png',
          CacheControl: 'public, max-age=86400',
        }),
      );
      await put('CHANNEL', ch.id, { type: ch.type, name: ch.name, logo: `${contentUrl}/${key}`, order: ch.order });
      console.log(`Channel ${ch.id}: added`);
    }
  } else {
    console.log('Channels: already in the database, skipped');
  }

  console.log('\nDone. Sign in to the admin panel and press Publish to send this to the app.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
