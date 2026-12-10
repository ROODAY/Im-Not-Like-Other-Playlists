import type { PlaylistSummary, TrackSummary } from './library';

/**
 * 'track': same Spotify track ID.
 * 'recording': same ISRC, which also catches the same song released on
 * different albums/singles/compilations (each has its own track ID).
 */
export type MatchMode = 'track' | 'recording';

export interface PlaylistWithTracks {
  playlist: PlaylistSummary;
  tracks: TrackSummary[];
}

export interface PlaylistMatch {
  playlist: PlaylistSummary;
  count: number;
}

export interface TrackResult {
  key: string;
  track: TrackSummary;
  /** How many times this song appears in the target playlist itself. */
  countInTarget: number;
  /** Other playlists containing this song. */
  matches: PlaylistMatch[];
  isDuplicate: boolean;
}

export const matchKey = (track: TrackSummary, mode: MatchMode): string => {
  if (track.isLocal || !track.id) return `local:${track.uri || track.name}`;
  if (mode === 'recording' && track.isrc) return `isrc:${track.isrc.toUpperCase()}`;
  return `id:${track.id}`;
};

export const findDuplicates = (
  target: PlaylistWithTracks,
  others: PlaylistWithTracks[],
  mode: MatchMode,
): TrackResult[] => {
  const results = new Map<string, TrackResult>();
  for (const track of target.tracks) {
    const key = matchKey(track, mode);
    const existing = results.get(key);
    if (existing) existing.countInTarget++;
    else results.set(key, { key, track, countInTarget: 1, matches: [], isDuplicate: false });
  }

  for (const other of others) {
    if (other.playlist.id === target.playlist.id) continue;
    const counts = new Map<string, number>();
    for (const track of other.tracks) {
      const key = matchKey(track, mode);
      if (results.has(key)) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    counts.forEach((count, key) => {
      results.get(key)!.matches.push({ playlist: other.playlist, count });
    });
  }

  const list = Array.from(results.values());
  for (const r of list) r.isDuplicate = r.countInTarget > 1 || r.matches.length > 0;
  return list;
};
