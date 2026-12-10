import { SpotifyApi } from '@spotify/web-api-ts-sdk';

export const SCOPES = ['playlist-read-private', 'playlist-read-collaborative'];

const MAX_CONCURRENT_REQUESTS = 6;
const MAX_RATE_LIMIT_RETRIES = 4;
const MAX_WRONG_PAGE_RETRIES = 2;

const CLIENT_ID_KEY = 'inlop:clientId';
export const DEFAULT_CLIENT_ID = process.env.SPOTIFY_CLIENT_ID || '';
export const REDIRECT_URI = process.env.REDIRECT_TARGET || '';
export const CLIENT_ID_PATTERN = /^[0-9a-f]{32}$/i;

let sdk: SpotifyApi | null = null;

/**
 * Spotify's Personal tier caps each Client ID at 5 allowlisted users, so anyone
 * can register their own Spotify app and use its Client ID here instead.
 * PKCE needs no client secret, so storing the ID in localStorage is fine.
 */
export const getCustomClientId = (): string | null => {
  try {
    return localStorage.getItem(CLIENT_ID_KEY);
  } catch {
    return null;
  }
};

export const setCustomClientId = (clientId: string | null) => {
  // Tokens are bound to the Client ID that issued them, so drop the session.
  getSdk().logOut();
  sdk = null;
  if (clientId) localStorage.setItem(CLIENT_ID_KEY, clientId.trim());
  else localStorage.removeItem(CLIENT_ID_KEY);
};

/** Fetch wrapper that waits out short-term rate limits (429 without a quota reason). */
const fetchWithRetry = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  for (let attempt = 0; ; attempt++) {
    // Never reuse an HTTP-cached API response: pages must match the URL we asked for.
    const res = await fetch(input, { ...init, cache: 'no-store' });
    if (res.status !== 429 || attempt >= MAX_RATE_LIMIT_RETRIES) return res;

    // A 429 with reason QUOTA_EXCEEDED must not be retried automatically.
    const body = await res.clone().text().catch(() => '');
    if (body.includes('QUOTA_EXCEEDED')) return res;

    const retryAfterSeconds = Number(res.headers.get('Retry-After')) || 2 ** attempt;
    await new Promise(resolve => setTimeout(resolve, retryAfterSeconds * 1000));
  }
};

export const getSdk = (): SpotifyApi => {
  if (!sdk) {
    sdk = SpotifyApi.withUserAuthorization(
      getCustomClientId() || DEFAULT_CLIENT_ID,
      REDIRECT_URI,
      SCOPES,
      { fetch: fetchWithRetry },
    );
  }
  return sdk;
};

/** True when we are returning from the Spotify login redirect or already hold a token. */
export const hasSession = async (): Promise<boolean> => {
  if (new URLSearchParams(window.location.search).has('code')) return true;
  return (await getSdk().getAccessToken()) !== null;
};

/** Small semaphore so parallel page fetches don't hammer the API. */
let active = 0;
const queue: (() => void)[] = [];
const acquire = () => new Promise<void>(resolve => {
  if (active < MAX_CONCURRENT_REQUESTS) {
    active++;
    resolve();
  } else {
    queue.push(() => { active++; resolve(); });
  }
});
const release = () => {
  active--;
  queue.shift()?.();
};

/** GET a Web API path (relative to https://api.spotify.com/v1/). */
export const apiGet = async <T,>(path: string): Promise<T> => {
  await acquire();
  try {
    return await getSdk().makeRequest<T>('GET', path);
  } finally {
    release();
  }
};

export interface Page<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
  next: string | null;
}

/**
 * GET one page and check it really starts at the requested offset. A page served
 * for the wrong offset would silently drop or duplicate items, so retry it.
 */
const getPage = async <T,>(path: string, offset: number): Promise<Page<T>> => {
  for (let attempt = 0; ; attempt++) {
    const page = await apiGet<Page<T>>(path);
    if (typeof page.offset !== 'number' || page.offset === offset) return page;
    if (attempt >= MAX_WRONG_PAGE_RETRIES) {
      throw new Error(`Spotify returned the wrong page (asked for offset ${offset}, got ${page.offset}). Please try again.`);
    }
  }
};

/**
 * Fetch every page of a paginated endpoint. The first page tells us the total,
 * then the remaining pages are requested in parallel (bounded by the semaphore).
 */
export const getAllPages = async <T,>(
  buildPath: (offset: number) => string,
  pageSize: number,
  onProgress?: (loaded: number, total: number) => void,
): Promise<T[]> => {
  const first = await getPage<T>(buildPath(0), 0);
  const total = first.total;
  let loaded = first.items.length;
  onProgress?.(loaded, total);

  const offsets: number[] = [];
  for (let offset = pageSize; offset < total; offset += pageSize) offsets.push(offset);

  const rest = await Promise.all(offsets.map(async offset => {
    const page = await getPage<T>(buildPath(offset), offset);
    loaded += page.items.length;
    onProgress?.(loaded, total);
    return page.items;
  }));

  return [first.items, ...rest].flat();
};
