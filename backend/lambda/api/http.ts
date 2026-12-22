import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyStructuredResultV2,
} from 'aws-lambda';
import { ZodError, type ZodType } from 'zod';

export type ApiEvent = APIGatewayProxyEventV2WithJWTAuthorizer;
export type ApiResult = APIGatewayProxyStructuredResultV2;

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

export function json(status: number, body: unknown): ApiResult {
  return {
    statusCode: status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify(body),
  };
}

export function errorResult(err: unknown): ApiResult {
  if (err instanceof HttpError) {
    return json(err.status, { error: err.message, details: err.details });
  }
  if (err instanceof ZodError) {
    return json(400, {
      error: 'Some fields are missing or invalid.',
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }
  console.error('Unhandled error', err);
  return json(500, { error: 'Something went wrong on the server.' });
}

/** Parses and validates the JSON body. */
export function readBody<T>(event: ApiEvent, schema: ZodType<T>): T {
  if (!event.body) throw new HttpError(400, 'Request body is missing.');
  const raw = event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new HttpError(400, 'Request body is not valid JSON.');
  }
  return schema.parse(data);
}
