import { Capacitor, CapacitorHttp } from '@capacitor/core';

/**
 * GET a JSON file from our CDN, always revalidated.
 *
 * On phones this uses native HTTP. The WebView's fetch is cross-origin from
 * https://localhost (Android) or capacitor://localhost (iOS), and CloudFront
 * leaves the CORS header off some replies (304 Not Modified, and requests sent
 * with Cache-Control: no-cache), so the WebView rejects them. Native requests
 * have no CORS. In a browser (npm run dev), and for files bundled in the app,
 * plain fetch is used.
 */
export async function getJson<T>(url: string, timeoutMs: number): Promise<T> {
  // Files bundled in the app (relative URLs) are same-origin: plain fetch.
  if (Capacitor.isNativePlatform() && url.startsWith('https://')) {
    const res = await CapacitorHttp.get({
      url,
      headers: { 'cache-control': 'no-cache' },
      connectTimeout: timeoutMs,
      readTimeout: timeoutMs,
      responseType: 'json',
    });
    if (res.status < 200 || res.status >= 300) throw new Error(`${res.status} ${url}`);
    return (typeof res.data === 'string' ? JSON.parse(res.data) : res.data) as T;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, cache: 'no-cache' });
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}
