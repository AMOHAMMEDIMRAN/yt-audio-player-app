import { authHeaders, checkAccess, fullUrl } from './access';

export interface Track {
  videoId: string;
  title: string;
  duration: number;
  thumbnail: string;
  streamUrl: string; // path on the server
}

export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(fullUrl(`/api/v1${path}`), {
      method,
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error('Cannot reach the server. Check your connection.');
  }

  const json = await res.json().catch(() => null);
  // The owner may have blocked this phone since the app was opened.
  if (res.status === 403) void checkAccess();
  if (!res.ok) throw new Error(json?.message ?? `Server error (${res.status})`);
  return json.data as T;
}

/** The fields the server stores for a song. */
export const songOf = ({ videoId, title, duration }: Track) => ({ videoId, title, duration });

export interface Resolved {
  title: string;
  startIndex: number;
  tracks: Track[];
}

export const resolveLink = (url: string) => api<Resolved>('/yt/url', 'POST', { url });
