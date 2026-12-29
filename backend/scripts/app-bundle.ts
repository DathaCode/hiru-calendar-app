/**
 * Live (over-the-air) updates of the phone app's web code.
 *
 *   npm run app-bundle -- publish 2.0.1 [--min-native 1] [--max-native 9] [--dry-run]
 *   npm run app-bundle -- rollback 2.0.0      # point phones at an earlier bundle
 *   npm run app-bundle -- rollback builtin    # back to the code inside the store build
 *   npm run app-bundle -- status
 *
 * publish builds app/ (npm run build), zips app/dist, and uploads:
 *   app/bundles/<version>.zip   the bundle, never overwritten
 *   app/history/<version>.json  its manifest, so rollback can find it again
 *   app/latest.json             what phones read (uploaded last)
 *
 * Only web code can change this way. Anything that touches native code (a new
 * Capacitor plugin, widget changes, AndroidManifest/Info.plist) needs a store
 * release; raise --min-native to that build number for later bundles.
 */
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { CloudFrontClient, CreateInvalidationCommand, ListDistributionsCommand } from '@aws-sdk/client-cloudfront';
import { GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { zipSync } from 'fflate';
import { REGION, stackOutputs } from './outputs';

const APP_DIR = resolve(import.meta.dirname, '../../app');
const DIST = join(APP_DIR, 'dist');
const LATEST_KEY = 'app/latest.json';
const VERSION_RE = /^[0-9A-Za-z][0-9A-Za-z.+-]{0,63}$/;

interface Latest {
  version: string;
  url?: string;
  checksum?: string;
  minNative?: number;
  maxNative?: number;
  size?: number;
  publishedAt: string;
}

const s3 = new S3Client({ region: REGION });
const cloudfront = new CloudFrontClient({ region: 'us-east-1' });

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
}

function intArg(name: string): number | undefined {
  const v = arg(name);
  if (v === undefined) return undefined;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0) throw new Error(`${name} must be a whole number`);
  return n;
}

function androidVersion(): { code: number; name: string } {
  const gradle = readFileSync(join(APP_DIR, 'android/app/build.gradle'), 'utf8');
  const code = gradle.match(/versionCode\s+(\d+)/);
  const name = gradle.match(/versionName\s+"([^"]+)"/);
  if (!code || !name) throw new Error('versionCode/versionName not found in android/app/build.gradle');
  return { code: Number(code[1]), name: name[1] };
}

/** Same rule as the app (src/updates/plan.ts): 2.0.10 > 2.0.9. */
function compareVersions(a: string, b: string): number {
  const pa = a.split(/[.+-]/).map((x) => Number.parseInt(x, 10) || 0);
  const pb = b.split(/[.+-]/).map((x) => Number.parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

function zipDist(): Uint8Array {
  const files: Record<string, Uint8Array> = {};
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else files[relative(DIST, full).split('\\').join('/')] = readFileSync(full);
    }
  };
  walk(DIST);
  if (!files['index.html']) throw new Error('app/dist/index.html missing: did the build run?');
  return zipSync(files, { level: 9 });
}

async function target() {
  const out = await stackOutputs();
  const bucket = out.ContentBucketName;
  const base = out.ContentUrl.replace(/\/+$/, '');
  const domain = new URL(base).hostname;
  const list = await cloudfront.send(new ListDistributionsCommand({}));
  const dist = list.DistributionList?.Items?.find((d) => d.DomainName === domain);
  if (!dist?.Id) throw new Error(`CloudFront distribution for ${domain} not found`);
  return { bucket, base, distributionId: dist.Id };
}

async function readJson<T>(bucket: string, key: string): Promise<T | null> {
  try {
    const res = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    return JSON.parse(await res.Body!.transformToString()) as T;
  } catch (e) {
    if ((e as { name?: string }).name === 'NoSuchKey') return null;
    throw e;
  }
}

async function exists(bucket: string, key: string): Promise<boolean> {
  try {
    await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return true;
  } catch {
    return false;
  }
}

async function putLatest(t: Awaited<ReturnType<typeof target>>, latest: Latest) {
  await s3.send(
    new PutObjectCommand({
      Bucket: t.bucket,
      Key: LATEST_KEY,
      Body: JSON.stringify(latest, null, 2),
      ContentType: 'application/json; charset=utf-8',
      CacheControl: 'public, max-age=60',
    }),
  );
  await cloudfront.send(
    new CreateInvalidationCommand({
      DistributionId: t.distributionId,
      InvalidationBatch: {
        CallerReference: `app-bundle-${Date.now()}`,
        Paths: { Quantity: 1, Items: [`/${LATEST_KEY}`] },
      },
    }),
  );
}

async function publish(version: string) {
  const dryRun = process.argv.includes('--dry-run');
  const native = androidVersion();
  const minNative = intArg('--min-native') ?? native.code;
  const maxNative = intArg('--max-native');
  // Phones ignore bundles that are not newer than their store build's own version.
  if (compareVersions(version, native.name) <= 0) {
    throw new Error(`Version ${version} must be higher than the store version ${native.name} (android/app/build.gradle).`);
  }

  console.log('Building app/ …');
  execSync('npm run build', { cwd: APP_DIR, stdio: 'inherit' });
  const zip = zipDist();
  const checksum = createHash('sha256').update(zip).digest('hex');
  console.log(`Bundle ${version}: ${(zip.length / 1024).toFixed(0)} KB, sha256 ${checksum}`);
  console.log(`Runs on native builds ${minNative}${maxNative !== undefined ? `–${maxNative}` : '+'}`);
  if (dryRun) {
    console.log('Dry run: nothing uploaded.');
    return;
  }

  const t = await target();
  const zipKey = `app/bundles/${version}.zip`;
  if (await exists(t.bucket, zipKey)) {
    throw new Error(`${zipKey} already exists. Bundles are never overwritten: use a new version.`);
  }
  const latest: Latest = {
    version,
    url: `${t.base}/${zipKey}`,
    checksum,
    minNative,
    ...(maxNative !== undefined ? { maxNative } : {}),
    size: zip.length,
    publishedAt: new Date().toISOString(),
  };
  await s3.send(
    new PutObjectCommand({
      Bucket: t.bucket,
      Key: zipKey,
      Body: zip,
      ContentType: 'application/zip',
      CacheControl: 'public, max-age=31536000, immutable',
    }),
  );
  await s3.send(
    new PutObjectCommand({
      Bucket: t.bucket,
      Key: `app/history/${version}.json`,
      Body: JSON.stringify(latest, null, 2),
      ContentType: 'application/json; charset=utf-8',
    }),
  );
  await putLatest(t, latest);
  console.log(`✅ Published ${version}. Phones pick it up on their next launch or resume, and apply it when backgrounded.`);
}

async function rollback(to: string) {
  const t = await target();
  let latest: Latest;
  if (to === 'builtin') {
    latest = { version: 'builtin', publishedAt: new Date().toISOString() };
  } else {
    const old = await readJson<Latest>(t.bucket, `app/history/${to}.json`);
    if (!old) throw new Error(`No published bundle ${to} (app/history/${to}.json missing)`);
    latest = { ...old, publishedAt: new Date().toISOString() };
  }
  await putLatest(t, latest);
  console.log(`✅ Phones now move to ${to} (applied when they next go to the background).`);
}

async function status() {
  const t = await target();
  const latest = await readJson<Latest>(t.bucket, LATEST_KEY);
  console.log(latest ? JSON.stringify(latest, null, 2) : 'No live bundle published yet: phones run the store build.');
}

const [command, value] = process.argv.slice(2);
const run = async () => {
  if (command === 'publish' && value && VERSION_RE.test(value) && value !== 'builtin') return publish(value);
  if (command === 'rollback' && value && VERSION_RE.test(value)) return rollback(value);
  if (command === 'status') return status();
  console.error('Usage: npm run app-bundle -- publish <version> [--min-native N] [--max-native N] [--dry-run]');
  console.error('       npm run app-bundle -- rollback <version|builtin>');
  console.error('       npm run app-bundle -- status');
  process.exit(1);
};
run().catch((e: Error) => {
  console.error(`❌ ${e.message}`);
  process.exit(1);
});
