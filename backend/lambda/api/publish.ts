import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { CloudFrontClient, CreateInvalidationCommand } from '@aws-sdk/client-cloudfront';
import { contentPaths } from '../../../shared/content';
import {
  applyChanges,
  buildContentFiles,
  buildManifest,
  diffFiles,
  sriLankaToday,
  stableStringify,
  type FileChange,
  type PublishMeta,
} from './build';
import { doc, getItem, keys, scanAll } from './db';
import { PutCommand } from '@aws-sdk/lib-dynamodb';

const s3 = new S3Client({});
const cloudfront = new CloudFrontClient({});
const BUCKET = process.env.CONTENT_BUCKET!;
const DISTRIBUTION_ID = process.env.CONTENT_DISTRIBUTION_ID!;
const TABLE = process.env.TABLE_NAME!;
const META_SK = 'publish';

async function loadMeta(): Promise<PublishMeta> {
  const item = await getItem<PublishMeta>(keys.meta, META_SK);
  return item?.data ?? { files: {} };
}

async function prepare() {
  const [items, meta] = await Promise.all([scanAll(), loadMeta()]);
  const files = buildContentFiles(items, sriLankaToday());
  return { files, meta, changes: diffFiles(files, meta) };
}

/** What a publish would change, without changing anything. */
export async function previewPublish(): Promise<{
  changes: FileChange[];
  publishedAt?: string;
  publishedBy?: string;
}> {
  const { meta, changes } = await prepare();
  return { changes, publishedAt: meta.publishedAt, publishedBy: meta.publishedBy };
}

async function putJson(key: string, body: string, cacheControl: string) {
  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: body,
      ContentType: 'application/json; charset=utf-8',
      CacheControl: cacheControl,
    }),
  );
}

/**
 * Uploads every changed file, then the manifest, then records the new versions.
 * The manifest goes last, so phones never see a version whose file isn't there yet.
 */
export async function publish(user: string): Promise<{ changes: FileChange[]; publishedAt: string }> {
  const { files, meta, changes } = await prepare();
  const now = new Date();
  if (changes.length === 0) {
    return { changes, publishedAt: meta.publishedAt ?? now.toISOString() };
  }

  for (const change of changes) {
    if (change.status === 'removed') continue; // old file stays in S3; it just leaves the manifest
    // Phones fetch path?v=<version>, so each version is cached separately.
    await putJson(change.path, stableStringify(files.get(change.path)), 'public, max-age=300');
  }

  const next: PublishMeta = {
    ...applyChanges(meta, changes),
    publishedAt: now.toISOString(),
    publishedBy: user,
  };
  await putJson(contentPaths.manifest, JSON.stringify(buildManifest(next, now)), 'public, max-age=60');

  await doc.send(
    new PutCommand({
      TableName: TABLE,
      Item: { pk: keys.meta, sk: META_SK, data: next, updatedAt: now.toISOString(), updatedBy: user },
    }),
  );

  const paths = ['/manifest.json', ...changes.map((c) => `/${c.path}`)];
  await cloudfront.send(
    new CreateInvalidationCommand({
      DistributionId: DISTRIBUTION_ID,
      InvalidationBatch: {
        CallerReference: `publish-${now.getTime()}`,
        // A wildcard counts as one path, which keeps large publishes free.
        Paths: paths.length > 20 ? { Quantity: 1, Items: ['/*'] } : { Quantity: paths.length, Items: paths },
      },
    }),
  );

  return { changes, publishedAt: next.publishedAt! };
}
