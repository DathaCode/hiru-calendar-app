import { createHash } from 'node:crypto';
import {
  CreatePlatformEndpointCommand,
  GetEndpointAttributesCommand,
  NotFoundException,
  PublishCommand,
  SetEndpointAttributesCommand,
  SetSubscriptionAttributesCommand,
  SNSClient,
  SubscribeCommand,
  UnsubscribeCommand,
} from '@aws-sdk/client-sns';
import { GetParameterCommand, ParameterNotFound, SSMClient } from '@aws-sdk/client-ssm';
import { CreateScheduleCommand, DeleteScheduleCommand, SchedulerClient } from '@aws-sdk/client-scheduler';
import { GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import type { Language, LocalizedText, PushTopic } from '../../../shared/content';
import { doc } from './db';
import { HttpError } from './http';

const sns = new SNSClient({});
const ssm = new SSMClient({});
const scheduler = new SchedulerClient({});

const DEVICES_TABLE = process.env.DEVICES_TABLE!;
const TOPIC_ARNS = JSON.parse(process.env.PUSH_TOPIC_ARNS ?? '{}') as Record<PushTopic, string>;
const CONFIG_PARAM = process.env.PUSH_CONFIG_PARAM!;
const SCHEDULER_ROLE_ARN = process.env.PUSH_SCHEDULER_ROLE_ARN!;
/** Devices that haven't opened the app for this long drop out of the table. */
const DEVICE_TTL_DAYS = 400;
const LANGS: Language[] = ['en', 'si', 'ta'];

export type DevicePlatform = 'android' | 'ios' | 'ios-sandbox';

/** SNS platform application ARNs, one per platform. Written by `npm run push-setup`. */
type PlatformConfig = Partial<Record<DevicePlatform, string>>;

let platformConfig: Promise<PlatformConfig> | null = null;

function loadPlatforms(): Promise<PlatformConfig> {
  platformConfig ??= ssm
    .send(new GetParameterCommand({ Name: CONFIG_PARAM }))
    .then((r) => JSON.parse(r.Parameter?.Value ?? '{}') as PlatformConfig)
    .catch((err) => {
      platformConfig = null; // try again on the next call
      if (err instanceof ParameterNotFound) return {};
      throw err;
    });
  return platformConfig;
}

interface DeviceRecord {
  id: string;
  platform: DevicePlatform;
  lang: Language;
  endpointArn: string;
  /** topic → subscription ARN */
  subscriptions: Partial<Record<PushTopic, string>>;
  updatedAt: string;
  expiresAt: number;
}

const filterPolicy = (lang: Language) => JSON.stringify({ lang: [lang] });

async function ensureEndpoint(appArn: string, token: string, existing?: string): Promise<string> {
  if (existing) {
    try {
      const { Attributes } = await sns.send(new GetEndpointAttributesCommand({ EndpointArn: existing }));
      if (Attributes?.Token !== token || Attributes?.Enabled !== 'true') {
        await sns.send(
          new SetEndpointAttributesCommand({ EndpointArn: existing, Attributes: { Token: token, Enabled: 'true' } }),
        );
      }
      return existing;
    } catch (err) {
      if (!(err instanceof NotFoundException)) throw err;
    }
  }
  // Idempotent: the same token on the same platform application returns the same endpoint.
  const { EndpointArn } = await sns.send(
    new CreatePlatformEndpointCommand({ PlatformApplicationArn: appArn, Token: token }),
  );
  return EndpointArn!;
}

/**
 * Registers (or updates) a phone: one SNS endpoint per token, subscribed to the chosen
 * topics with a filter for the phone's language.
 */
export async function registerDevice(input: {
  token: string;
  platform: DevicePlatform;
  lang: Language;
  topics: PushTopic[];
}): Promise<{ topics: PushTopic[] }> {
  const appArn = (await loadPlatforms())[input.platform];
  if (!appArn) throw new HttpError(503, 'Push notifications are not set up yet.');

  const id = createHash('sha256').update(`${input.platform}:${input.token}`).digest('hex');
  const prev = (await doc.send(new GetCommand({ TableName: DEVICES_TABLE, Key: { id } }))).Item as
    | DeviceRecord
    | undefined;

  const endpointArn = await ensureEndpoint(appArn, input.token, prev?.endpointArn);
  const subscriptions: DeviceRecord['subscriptions'] =
    prev?.endpointArn === endpointArn ? { ...prev.subscriptions } : {};

  for (const topic of Object.keys(subscriptions) as PushTopic[]) {
    const arn = subscriptions[topic]!;
    if (!input.topics.includes(topic)) {
      await sns.send(new UnsubscribeCommand({ SubscriptionArn: arn })).catch(() => {});
      delete subscriptions[topic];
    } else if (prev?.lang !== input.lang) {
      await sns.send(
        new SetSubscriptionAttributesCommand({
          SubscriptionArn: arn,
          AttributeName: 'FilterPolicy',
          AttributeValue: filterPolicy(input.lang),
        }),
      );
    }
  }
  for (const topic of input.topics) {
    if (subscriptions[topic]) continue;
    const { SubscriptionArn } = await sns.send(
      new SubscribeCommand({
        TopicArn: TOPIC_ARNS[topic],
        Protocol: 'application',
        Endpoint: endpointArn,
        Attributes: { FilterPolicy: filterPolicy(input.lang) },
        ReturnSubscriptionArn: true,
      }),
    );
    subscriptions[topic] = SubscriptionArn!;
  }

  const now = new Date();
  const record: DeviceRecord = {
    id,
    platform: input.platform,
    lang: input.lang,
    endpointArn,
    subscriptions,
    updatedAt: now.toISOString(),
    expiresAt: Math.floor(now.getTime() / 1000) + DEVICE_TTL_DAYS * 86400,
  };
  await doc.send(new PutCommand({ TableName: DEVICES_TABLE, Item: record }));
  return { topics: Object.keys(subscriptions) as PushTopic[] };
}

export interface PushMessage {
  topic: PushTopic;
  title: LocalizedText;
  body: LocalizedText;
  /** App path opened by tapping, e.g. "/events/abc". */
  route?: string;
}

/** The per-platform payload SNS sends for one language. */
export function snsMessage(title: string, body: string, route?: string): string {
  const data = route ? { route } : {};
  const fcm = {
    fcmV1Message: {
      message: {
        notification: { title, body },
        data,
        android: { priority: 'high', notification: { channel_id: 'news', sound: 'default' } },
      },
    },
  };
  const apns = JSON.stringify({ aps: { alert: { title, body }, sound: 'default' }, ...data });
  return JSON.stringify({
    default: `${title}: ${body}`,
    GCM: JSON.stringify(fcm),
    APNS: apns,
    APNS_SANDBOX: apns,
  });
}

/** Sends one push per language to the topic's subscribers in that language. */
export async function sendPush(msg: PushMessage): Promise<void> {
  const topicArn = TOPIC_ARNS[msg.topic];
  if (!topicArn) throw new HttpError(400, `Unknown topic ${msg.topic}`);
  await Promise.all(
    LANGS.map((lang) =>
      sns.send(
        new PublishCommand({
          TopicArn: topicArn,
          MessageStructure: 'json',
          Message: snsMessage(msg.title[lang] || msg.title.en, msg.body[lang] || msg.body.en, msg.route),
          MessageAttributes: { lang: { DataType: 'String', StringValue: lang } },
        }),
      ),
    ),
  );
}

/** Event shape that EventBridge Scheduler sends to this function for a scheduled push. */
export interface ScheduledPushEvent {
  source: 'hiru-push';
  pushId: string;
  push: PushMessage;
}

export function isScheduledPush(event: unknown): event is ScheduledPushEvent {
  return !!event && typeof event === 'object' && (event as { source?: string }).source === 'hiru-push';
}

/** Creates a one-time schedule that deletes itself after it runs. `at` is Sri Lanka time. */
export async function schedulePush(
  msg: PushMessage,
  at: string,
  functionArn: string,
  pushId: string,
): Promise<{ scheduleName: string }> {
  // Schedule names allow letters, numbers and - _ . only.
  const scheduleName = `hiru-push-${pushId.replace(/[^A-Za-z0-9_.-]/g, '-')}`.slice(0, 64);
  const input: ScheduledPushEvent = { source: 'hiru-push', pushId, push: msg };
  await scheduler.send(
    new CreateScheduleCommand({
      Name: scheduleName,
      ScheduleExpression: `at(${at}:00)`,
      ScheduleExpressionTimezone: 'Asia/Colombo',
      FlexibleTimeWindow: { Mode: 'OFF' },
      ActionAfterCompletion: 'DELETE',
      Target: { Arn: functionArn, RoleArn: SCHEDULER_ROLE_ARN, Input: JSON.stringify(input) },
    }),
  );
  return { scheduleName };
}

export async function cancelScheduledPush(scheduleName: string): Promise<void> {
  await scheduler.send(new DeleteScheduleCommand({ Name: scheduleName })).catch((err: Error) => {
    if (err.name !== 'ResourceNotFoundException') throw err;
  });
}
