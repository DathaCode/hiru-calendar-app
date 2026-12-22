import { randomUUID } from 'node:crypto';
import { S3Client } from '@aws-sdk/client-s3';
import { createPresignedPost } from '@aws-sdk/s3-presigned-post';
import { z } from 'zod';
import { getUser, requireEditor, requirePublisher, type StaffUser } from './auth';
import { deleteItem, keys, listItems, listRange, putItem, type StoredItem } from './db';
import { errorResult, HttpError, json, readBody, type ApiEvent, type ApiResult } from './http';
import { previewPublish, publish } from './publish';
import {
  channelSchema,
  eventSchema,
  isoDate,
  itemId,
  nekathSchema,
  programDaySchema,
  slug,
  specialDaySchema,
  uploadRequestSchema,
} from './schemas';

const s3 = new S3Client({});
const BUCKET = process.env.CONTENT_BUCKET!;
const CONTENT_BASE_URL = process.env.CONTENT_BASE_URL!;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

type Handler = (ctx: { event: ApiEvent; user: StaffUser; params: string[] }) => Promise<ApiResult>;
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

const routes: Route[] = [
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

export async function handler(event: ApiEvent): Promise<ApiResult> {
  try {
    const user = getUser(event);
    const method = event.requestContext.http.method;
    const path = event.rawPath.replace(/\/+$/, '') || '/';
    for (const route of routes) {
      if (route.method !== method) continue;
      const match = route.pattern.exec(path);
      if (match) return await route.handler({ event, user, params: match.slice(1).map(decodeURIComponent) });
    }
    throw new HttpError(404, `No route for ${method} ${path}`);
  } catch (err) {
    return errorResult(err);
  }
}
