import { fetchAuthSession } from 'aws-amplify/auth';
import { getConfig } from './config';

export class ApiError extends Error {
  status: number;
  details?: { path: string; message: string }[];
  constructor(status: number, message: string, details?: { path: string; message: string }[]) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

/** Calls the admin API with the signed-in user's ID token. */
export async function api<T>(method: 'GET' | 'PUT' | 'POST' | 'DELETE', path: string, body?: unknown): Promise<T> {
  const session = await fetchAuthSession();
  const token = session.tokens?.idToken?.toString();
  if (!token) throw new ApiError(401, 'You are signed out. Please sign in again.');

  const res = await fetch(`${getConfig().apiUrl}${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string; details?: ApiError['details'] };
  if (!res.ok) {
    throw new ApiError(res.status, data.error ?? `Request failed (${res.status})`, data.details);
  }
  return data as T;
}

/** Readable message, including which fields failed validation. */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    const fields = err.details?.map((d) => `${d.path || 'value'}: ${d.message}`).join('; ');
    return fields ? `${err.message} ${fields}` : err.message;
  }
  return err instanceof Error ? err.message : String(err);
}

/** Uploads an image to the content CDN and returns its public URL. */
export async function uploadImage(file: File): Promise<string> {
  const { url, fields, publicUrl } = await api<{ url: string; fields: Record<string, string>; publicUrl: string }>(
    'POST',
    '/media/upload-url',
    { fileName: file.name, contentType: file.type },
  );
  const form = new FormData();
  Object.entries(fields).forEach(([k, v]) => form.append(k, v));
  form.append('file', file);
  const res = await fetch(url, { method: 'POST', body: form });
  if (!res.ok) throw new Error('Upload failed. Images must be JPEG, PNG or WebP and under 5 MB.');
  return publicUrl;
}
