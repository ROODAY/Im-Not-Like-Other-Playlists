import { apiGet, getAllPages } from './spotify';
import { STORE_META, STORE_PLAYLIST_TRACKS, idbClear, idbDelete, idbGet, idbKeys, idbPut } from './db';

// Bump when the cached shapes below change, to invalidate old caches.
const CACHE_VERSION = 1;

export interface Link {
  name: string;
  url?: string;
}

export interface ImageRef {
  url: string;
  width: number | null;
}

export interface PlaylistSummary {
  id: string;
  name: string;
  snapshotId: string;
  ownerId: string;
  ownerName: string;
  images: ImageRef[];
  url: string;
  total: number;
}

export interface TrackSummary {
  id: string | null;
  uri: string;
  name: string;
  url?: string;
  isrc?: string;
  isLocal: boolean;
  type: 'track' | 'episode';
  artists: Link[];
  album?: Link;
  images: ImageRef[];
}

export interface UserSummary {
  id: string;
  displayName: string;
  url: string;
  imageUrl?: string;
}

interface CachedTracks {
  version: number;
  snapshotId: string;
  tracks: TrackSummary[];
}

interface CachedPlaylists {
  version: number;
  userId: string;
  playlists: PlaylistSummary[];
}

// Raw API JSON; normalized immediately into the types above.
type Raw = any;

const toImages = (images: Raw): ImageRef[] =>
  Array.isArray(images)
    ? images.filter((i: Raw) => i?.url).map((i: Raw) => ({ url: i.url, width: i.width ?? null }))
    : [];

/** Pick the smallest image at least `minWidth` wide (falls back to the largest). */
export const pickImage = (images: ImageRef[], minWidth: number): string | undefined => {
  if (images.length === 0) return undefined;
  const sorted = [...images].sort((a, b) => (a.width ?? Infinity) - (b.width ?? Infinity));
  return (sorted.find(i => (i.width ?? Infinity) >= minWidth) ?? sorted[sorted.length - 1]).url;
};

const toPlaylist = (p: Raw): PlaylistSummary => ({
  id: p.id,
  name: p.name ?? '',
  snapshotId: p.snapshot_id ?? '',
  ownerId: p.owner?.id ?? '',
  ownerName: p.owner?.display_name ?? p.owner?.id ?? '',
  images: toImages(p.images),
  url: p.external_urls?.spotify ?? `https://open.spotify.com/playlist/${p.id}`,
  // Feb 2026 API renamed `tracks` to `items`; accept either.
  total: p.items?.total ?? p.tracks?.total ?? 0,
});

const toTrack = (entry: Raw): TrackSummary | null => {
  // Feb 2026 API renamed `track` to `item`; accept either.
  const t = entry?.item ?? entry?.track;
  if (!t) return null;
  const isEpisode = t.type === 'episode';
  const parent = isEpisode ? t.show : t.album;
  return {
    id: t.id ?? null,
    uri: t.uri ?? '',
    name: t.name ?? '',
    url: t.external_urls?.spotify,
    isrc: t.external_ids?.isrc,
    isLocal: Boolean(entry.is_local ?? t.is_local),
    type: isEpisode ? 'episode' : 'track',
    artists: isEpisode
      ? (t.show?.publisher ? [{ name: t.show.publisher }] : [])
      : (t.artists ?? []).map((a: Raw) => ({ name: a.name ?? '', url: a.external_urls?.spotify })),
    album: parent ? { name: parent.name ?? '', url: parent.external_urls?.spotify } : undefined,
    images: toImages(parent?.images ?? t.images),
  };
};

export const fetchCurrentUser = async (): Promise<UserSummary> => {
  const u = await apiGet<Raw>('me');
  return {
    id: u.id,
    displayName: u.display_name ?? u.id,
    url: u.external_urls?.spotify ?? `https://open.spotify.com/user/${u.id}`,
    imageUrl: pickImage(toImages(u.images), 40),
  };
};

const playlistsKey = (userId: string) => `playlists:${userId}`;

/** Instantly available playlist list from the last visit, if any. */
export const getCachedPlaylists = async (userId: string): Promise<PlaylistSummary[] | undefined> => {
  const cached = await idbGet<CachedPlaylists>(STORE_META, playlistsKey(userId));
  return cached?.version === CACHE_VERSION ? cached.playlists : undefined;
};

/** Fetch the user's playlists, then drop cached tracks for playlists that no longer exist. */
export const fetchPlaylists = async (userId: string): Promise<PlaylistSummary[]> => {
  const raw = await getAllPages<Raw>(offset => `me/playlists?limit=50&offset=${offset}`, 50);
  const seen = new Set<string>();
  const playlists = raw
    .filter(p => p?.id && !seen.has(p.id) && seen.add(p.id))
    .map(toPlaylist);

  await idbPut(STORE_META, playlistsKey(userId), { version: CACHE_VERSION, userId, playlists } satisfies CachedPlaylists);

  const live = new Set(playlists.map(p => p.id));
  for (const key of await idbKeys(STORE_PLAYLIST_TRACKS)) {
    if (!live.has(String(key))) await idbDelete(STORE_PLAYLIST_TRACKS, String(key));
  }
  return playlists;
};

// Only request the fields we use: much smaller responses for big playlists.
const ITEM_FIELDS = [
  'total',
  'offset',
  'items(is_local,' +
    'item(type,id,uri,name,is_local,external_ids(isrc),external_urls(spotify),' +
    'artists(name,external_urls(spotify)),album(name,external_urls(spotify),images),' +
    'show(name,publisher,external_urls(spotify),images)))',
].join(',');

export type TrackSource = 'cache' | 'network';

/**
 * Tracks of a playlist. Served from IndexedDB when the playlist's snapshot_id
 * hasn't changed since we last fetched it, so unchanged playlists cost zero requests.
 */
export const getPlaylistTracks = async (
  playlist: PlaylistSummary,
  onProgress?: (loaded: number, total: number) => void,
): Promise<{ tracks: TrackSummary[]; source: TrackSource }> => {
  const cached = await idbGet<CachedTracks>(STORE_PLAYLIST_TRACKS, playlist.id);
  if (cached && cached.version === CACHE_VERSION && cached.snapshotId === playlist.snapshotId) {
    return { tracks: cached.tracks, source: 'cache' };
  }

  const raw = await getAllPages<Raw>(
    offset => `playlists/${playlist.id}/items?limit=100&offset=${offset}` +
      `&additional_types=track,episode&fields=${encodeURIComponent(ITEM_FIELDS)}`,
    100,
    onProgress,
  );
  const tracks = raw.map(toTrack).filter((t): t is TrackSummary => t !== null);

  await idbPut(STORE_PLAYLIST_TRACKS, playlist.id, {
    version: CACHE_VERSION,
    snapshotId: playlist.snapshotId,
    tracks,
  } satisfies CachedTracks);
  return { tracks, source: 'network' };
};

export const clearCache = idbClear;
