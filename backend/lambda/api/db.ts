import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  ScanCommand,
} from '@aws-sdk/lib-dynamodb';

/**
 * One table, keyed by pk (what kind of item) and sk (which one):
 *
 *   CHANNEL            <channelId>
 *   EVENT              <eventId>
 *   HOLIDAY#<year>     <id>
 *   NEKATH#<year>      <id>
 *   PROGRAM#<channel>  <YYYY-MM-DD>     one item holds a whole day's schedule
 *   LAGNA              <YYYY-MM-DD>     one day's Lagna predictions
 *   META               publish          versions and hashes of published files
 *   PUSH               <time>_<id>      push notifications sent or scheduled
 */
export const keys = {
  channel: 'CHANNEL',
  event: 'EVENT',
  holiday: (year: number | string) => `HOLIDAY#${year}`,
  nekath: (year: number | string) => `NEKATH#${year}`,
  program: (channel: string) => `PROGRAM#${channel}`,
  lagna: 'LAGNA',
  meta: 'META',
  push: 'PUSH',
};

export interface StoredItem<T = unknown> {
  pk: string;
  sk: string;
  data: T;
  updatedAt: string;
  updatedBy: string;
}

const TABLE = process.env.TABLE_NAME!;
export const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});

export async function listItems<T>(pk: string): Promise<StoredItem<T>[]> {
  const items: StoredItem<T>[] = [];
  let start: Record<string, unknown> | undefined;
  do {
    const res = await doc.send(
      new QueryCommand({
        TableName: TABLE,
        KeyConditionExpression: 'pk = :pk',
        ExpressionAttributeValues: { ':pk': pk },
        ExclusiveStartKey: start,
      }),
    );
    items.push(...((res.Items ?? []) as StoredItem<T>[]));
    start = res.LastEvaluatedKey;
  } while (start);
  return items;
}

export async function listRange<T>(pk: string, from: string, to: string): Promise<StoredItem<T>[]> {
  const res = await doc.send(
    new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: 'pk = :pk AND sk BETWEEN :from AND :to',
      ExpressionAttributeValues: { ':pk': pk, ':from': from, ':to': to },
    }),
  );
  return (res.Items ?? []) as StoredItem<T>[];
}

export async function getItem<T>(pk: string, sk: string): Promise<StoredItem<T> | undefined> {
  const res = await doc.send(new GetCommand({ TableName: TABLE, Key: { pk, sk } }));
  return res.Item as StoredItem<T> | undefined;
}

export async function putItem<T>(pk: string, sk: string, data: T, user: string): Promise<StoredItem<T>> {
  const item: StoredItem<T> = { pk, sk, data, updatedAt: new Date().toISOString(), updatedBy: user };
  await doc.send(new PutCommand({ TableName: TABLE, Item: item }));
  return item;
}

export async function deleteItem(pk: string, sk: string): Promise<void> {
  await doc.send(new DeleteCommand({ TableName: TABLE, Key: { pk, sk } }));
}

/** Every item in the table. Used by publish; the table holds at most a few thousand items. */
export async function scanAll(): Promise<StoredItem[]> {
  const items: StoredItem[] = [];
  let start: Record<string, unknown> | undefined;
  do {
    const res = await doc.send(new ScanCommand({ TableName: TABLE, ExclusiveStartKey: start }));
    items.push(...((res.Items ?? []) as StoredItem[]));
    start = res.LastEvaluatedKey;
  } while (start);
  return items;
}
