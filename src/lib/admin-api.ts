/** Browser helpers for the admin. */
import { ApiFailure, call } from './api-client';

/** A write without a body still sends JSON: Astro refuses body-less writes when a proxy changes the address the server sees. */
export const send = <T>(url: string, method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', body: unknown = {}): Promise<T> => call<T>(url, { method, body });

/** Sends a file as the request body, so progress can be shown. */
export function sendFile<T>(url: string, file: Blob, onProgress?: (percent: number) => void): Promise<T> {
  return new Promise((ok, fail) => {
    const x = new XMLHttpRequest();
    x.open('POST', url);
    x.setRequestHeader('content-type', file.type || 'application/octet-stream');
    x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100)); };
    x.onerror = () => fail(new ApiFailure('The upload stopped. Check your internet and try again.', 0, 'network'));
    x.onload = () => {
      let data: { error?: { message?: string; code?: string } } | null = null;
      try { data = JSON.parse(x.responseText); } catch { /* not JSON: handled below */ }
      if (x.status >= 200 && x.status < 300 && data) ok(data as T);
      else fail(new ApiFailure(data?.error?.message ?? 'The upload did not work. Please try again.', x.status, data?.error?.code));
    };
    x.send(file);
  });
}
