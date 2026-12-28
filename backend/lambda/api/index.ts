import { randomUUID } from 'node:crypto';
import { S3Client } from '@aws-sdk/client-s3';
import { createPresignedPost } from '@aws-sdk/s3-presigned-post';
import { z } from 'zod';
import { getUser, requireEditor, requirePublisher, type StaffUser } from './auth';
import { deleteItem, getItem, keys, listItems, listRange, putItem, type StoredItem } from './db';
import { errorResult, HttpError, json, readBody, type ApiEvent, type ApiResult } from './http';
import { previewPublish, publish } from './publish';
import {
  cancelScheduledPush,
  isScheduledPush,
  registerDevice,
  schedulePush,
  sendPush,
  type PushMessage,
  type ScheduledPushEvent,
} from './push';
import { sriLankaInstant } from '../../../shared/content';
import {
  channelSchema,
  deviceSchema,
  eventSchema,
  isoDate,
  itemId,
  lagnaDaySchema,
  nekathSchema,
  programDaySchema,
  pushSchema,
  slug,
  specialDaySchema,
  uploadRequestSchema,
} from './schemas';

const s3 = new S3Client({});
const BUCKET = process.env.CONTENT_BUCKET!;
const CONTENT_BASE_URL = process.env.CONTENT_BASE_URL!;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

type Handler = (ctx: {
  event: ApiEvent;
  user: StaffUser;
  params: string[];
  functionArn: string;
}) => Promise<ApiResult>;
interface Route {
  method: string;
  pattern: RegExp;
  handler: Handler;
}

const year = z.coerce.number().int().min(2000).max(2100);

/** Items as the admin panel sees them: the stored data plus id and audit fields. */
const present = <T>(item: StoredItem<T>) => ({
  ...(item.data as object),
  id: item.sk,
  updatedAt: item.updatedAt,
  updatedBy: item.updatedBy,
});

/** GET list, PUT upsert by id, DELETE by id, for one kind of item. */
function collection(
  base: string,
  pkFor: (params: string[]) => string,
  schema: z.ZodType,
  idSchema: z.ZodType<string> = itemId,
  /** Extra check that needs the URL, e.g. a holiday's date must be in the URL's year. */
  check?: (params: string[], data: never) => void,
): Route[] {
  const list = new RegExp(`^/${base}$`);
  const one = new RegExp(`^/${base}/([^/]+)$`);
  return [
    {
      method: 'GET',
      pattern: list,
      handler: async ({ user, params }) => {
        requireEditor(user);
        return json(200, (await listItems(pkFor(params))).map(present));
      },
    },
    {
      method: 'PUT',
      pattern: one,
      handler: async ({ event, user, params }) => {
        requireEditor(user);
        const id = idSchema.parse(params[params.length - 1]);
        const data = readBody(event, schema);
        check?.(params, data as never);
        return json(200, present(await putItem(pkFor(params), id, data, user.username)));
      },
    },
    {
      method: 'DELETE',
      pattern: one,
      handler: async ({ user, params }) => {
        requireEditor(user);
        await deleteItem(pkFor(params), idSchema.parse(params[params.length - 1]));
        return json(200, { ok: true });
      },
    },
  ];
}

/** A push in the admin panel's history. */
interface PushRecord extends PushMessage {
  status: 'sent' | 'scheduled' | 'cancelled' | 'failed';
  /** Sri Lanka time "YYYY-MM-DDTHH:mm" for scheduled pushes. */
  sendAt?: string;
  sentAt?: string;
  scheduleName?: string;
  error?: string;
}

/** Push history ids sort by creation time. */
const pushId = () => `_${randomUUID().slice(0, 8)}`;

async function runScheduledPush(event: ScheduledPushEvent): Promise<void> {
  const id = event.pushId;
  const record = await getItem<PushRecord>(keys.push, id);
  if (record && record.data.status !== 'scheduled') return; // cancelled meanwhile
  try {
    await sendPush(event.push);
    if (record) await putItem(keys.push, id, { ...record.data, status: 'sent', sentAt: new Date().toISOString() }, record.updatedBy);
  } catch (err) {
    if (record) await putItem(keys.push, id, { ...record.data, status: 'failed', error: String(err) }, record.updatedBy);
    throw err;
  }
}

const routes: Route[] = [
  // Public: phones register for push without signing in (the only route API Gateway lets through unsigned).
  {
    method: 'POST',
    pattern: /^\/devices$/,
    handler: async ({ event }) => json(200, await registerDevice(readBody(event, deviceSchema))),
  },

  {
    method: 'GET',
    pattern: /^\/me$/,
    handler: async ({ user }) => json(200, user),
  },

  ...collection('channels', () => keys.channel, channelSchema, slug),
  ...collection('events', () => keys.event, eventSchema),
  // Year-scoped collections: /holidays/2027, /holidays/2027/<id>
  ...collection(
    'holidays/(\\d{4})',
    (p) => keys.holiday(year.parse(p[0])),
    specialDaySchema,
    itemId,
    (p, data: { date: string }) => {
      if (!data.date.startsWith(p[0])) throw new HttpError(400, `The date must be in ${p[0]}.`);
    },
  ),
  ...collection(
    'nekath/(\\d{4})',
    (p) => keys.nekath(year.parse(p[0])),
    nekathSchema,
    itemId,
    (p, data: { at: string }) => {
      if (!data.at.startsWith(p[0])) throw new HttpError(400, `The time must be in ${p[0]}.`);
    },
  ),

  // Lagna predictions: one item per day.
  {
    method: 'GET',
    pattern: /^\/lagna$/,
    handler: async ({ event, user }) => {
      requireEditor(user);
      const from = isoDate.parse(event.queryStringParameters?.from);
      const to = isoDate.parse(event.queryStringParameters?.to);
      const items = await listRange<{ readings: unknown[] }>(keys.lagna, from, to);
      return json(
        200,
        items.map((i) => ({ date: i.sk, readings: i.data.readings, updatedAt: i.updatedAt, updatedBy: i.updatedBy })),
      );
    },
  },
  {
    method: 'PUT',
    pattern: /^\/lagna\/([^/]+)$/,
    handler: async ({ event, user, params }) => {
      requireEditor(user);
      const date = isoDate.parse(params[0]);
      const data = readBody(event, lagnaDaySchema);
      const item = await putItem(keys.lagna, date, data, user.username);
      return json(200, { date, readings: item.data.readings, updatedAt: item.updatedAt, updatedBy: item.updatedBy });
    },
  },
  {
    method: 'DELETE',
    pattern: /^\/lagna\/([^/]+)$/,
    handler: async ({ user, params }) => {
      requireEditor(user);
      await deleteItem(keys.lagna, isoDate.parse(params[0]));
      return json(200, { ok: true });
    },
  },

  // Program schedules: one item per channel per day.
  {
    method: 'GET',
    pattern: /^\/programs\/([^/]+)$/,
    handler: async ({ event, user, params }) => {
      requireEditor(user);
      const channel = slug.parse(params[0]);
      const from = isoDate.parse(event.queryStringParameters?.from);
      const to = isoDate.parse(event.queryStringParameters?.to);
      const items = await listRange<{ slots: unknown[] }>(keys.program(channel), from, to);
      return json(
        200,
        items.map((i) => ({ date: i.sk, slots: i.data.slots, updatedAt: i.updatedAt, updatedBy: i.updatedBy })),
      );
    },
  },
  {
    method: 'PUT',
    pattern: /^\/programs\/([^/]+)\/([^/]+)$/,
    handler: async ({ event, user, params }) => {
      requireEditor(user);
      const channel = slug.parse(params[0]);
      const date = isoDate.parse(params[1]);
      const data = readBody(event, programDaySchema);
      const item = await putItem(keys.program(channel), date, data, user.username);
      return json(200, { date, slots: item.data.slots, updatedAt: item.updatedAt, updatedBy: item.updatedBy });
    },
  },
  {
    method: 'DELETE',
    pattern: /^\/programs\/([^/]+)\/([^/]+)$/,
    handler: async ({ user, params }) => {
      requireEditor(user);
      await deleteItem(keys.program(slug.parse(params[0])), isoDate.parse(params[1]));
      return json(200, { ok: true });
    },
  },

  // Image upload: the browser posts the file straight to S3 with a short-lived form.
  {
    method: 'POST',
    pattern: /^\/media\/upload-url$/,
    handler: async ({ event, user }) => {
      requireEditor(user);
      const { fileName, contentType } = readBody(event, uploadRequestSchema);
      const safeName = fileName.toLowerCase().replace(/[^a-z0-9.]+/g, '-').slice(-60);
      const key = `media/${randomUUID()}-${safeName}`;
      const post = await createPresignedPost(s3, {
        Bucket: BUCKET,
        Key: key,
        Conditions: [
          ['content-length-range', 1, MAX_UPLOAD_BYTES],
          ['eq', '$Content-Type', contentType],
        ],
        Fields: { 'Content-Type': contentType, 'Cache-Control': 'public, max-age=31536000, immutable' },
        Expires: 300,
      });
      return json(200, { ...post, publicUrl: `${CONTENT_BASE_URL}/${key}` });
    },
  },

  // Push notifications: history, send now or schedule, cancel a scheduled one.
  {
    method: 'GET',
    pattern: /^\/push$/,
    handler: async ({ user }) => {
      requireEditor(user);
      const items = await listItems<PushRecord>(keys.push);
      return json(200, items.map(present).reverse().slice(0, 100));
    },
  },
  {
    method: 'POST',
    pattern: /^\/push$/,
    handler: async ({ event, user, functionArn }) => {
      requirePublisher(user);
      const { sendAt, ...msg } = readBody(event, pushSchema);
      const id = pushId();
      if (sendAt) {
        const [date, time] = sendAt.split('T');
        if (sriLankaInstant(date, time).getTime() < Date.now() + 60_000) {
          throw new HttpError(400, 'The send time must be at least a minute from now.');
        }
        // The schedule's id is the history id, so the scheduled run can update its record.
        const record: PushRecord = { ...msg, status: 'scheduled', sendAt };
        await putItem(keys.push, id, record, user.username);
        const { scheduleName } = await schedulePush(msg, sendAt, functionArn, id);
        return json(200, present(await putItem(keys.push, id, { ...record, scheduleName }, user.username)));
      }
      await sendPush(msg);
      const record: PushRecord = { ...msg, status: 'sent', sentAt: new Date().toISOString() };
      return json(200, present(await putItem(keys.push, id, record, user.username)));
    },
  },
  {
    method: 'DELETE',
    pattern: /^\/push\/([^/]+)$/,
    handler: async ({ user, params }) => {
      requirePublisher(user);
      const item = await getItem<PushRecord>(keys.push, params[0]);
      if (!item) throw new HttpError(404, 'Not found');
      if (item.data.status !== 'scheduled') throw new HttpError(400, 'Only a scheduled push can be cancelled.');
      if (item.data.scheduleName) await cancelScheduledPush(item.data.scheduleName);
      return json(200, present(await putItem(keys.push, params[0], { ...item.data, status: 'cancelled' }, user.username)));
    },
  },

  {
    method: 'GET',
    pattern: /^\/publish$/,
    handler: async ({ user }) => {
      requireEditor(user);
      return json(200, await previewPublish());
    },
  },
  {
    method: 'POST',
    pattern: /^\/publish$/,
    handler: async ({ user }) => {
      requirePublisher(user);
      return json(200, await publish(user.username));
    },
  },
];

export async function handler(
  event: ApiEvent | ScheduledPushEvent,
  context?: { invokedFunctionArn: string },
): Promise<ApiResult> {
  // EventBridge Scheduler calling back for a scheduled push.
  if (isScheduledPush(event)) {
    await runScheduledPush(event);
    return json(200, { ok: true });
  }
  const functionArn = context?.invokedFunctionArn ?? '';
  try {
    const user = getUser(event);
    const method = event.requestContext.http.method;
    const path = event.rawPath.replace(/\/+$/, '') || '/';
    for (const route of routes) {
      if (route.method !== method) continue;
      const match = route.pattern.exec(path);
      if (match) return await route.handler({ event, user, functionArn, params: match.slice(1).map(decodeURIComponent) });
    }
    throw new HttpError(404, `No route for ${method} ${path}`);
  } catch (err) {
    return errorResult(err);
  }
}
